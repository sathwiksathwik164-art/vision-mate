import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiCamera, FiRefreshCw, FiVolume2, FiEye, FiZap, FiGrid, FiSun, FiCrosshair, FiPlay, FiPause, FiSquare, FiRotateCcw, FiBookmark, FiAlertTriangle, FiCheck, FiSend, FiMessageSquare, FiImage, FiUploadCloud, FiTrash2, FiFileText, FiKey, FiInfo, FiSliders, FiTarget, FiCpu, FiActivity } from 'react-icons/fi';
import PageContainer from '../layout/PageContainer';
import PageTitle from '../components/ui/PageTitle';
import PrimaryButton from '../components/ui/PrimaryButton';
import SecondaryButton from '../components/ui/SecondaryButton';
import IconButton from '../components/ui/IconButton';
import SectionCard from '../components/ui/SectionCard';
import ReusableInput from '../components/ui/ReusableInput';
import AiThinkingStage from '../components/feedback/AiThinkingStage';
import useCamera from '../hooks/useCamera';
import useSpeech from '../hooks/useSpeech';
import useGemini from '../hooks/useGemini';
import { useConversationContext } from '../context/ConversationContext';
import { useVoiceCoordinator } from '../context/VoiceCoordinatorContext';
import { memoryStorage } from '../services/memoryStorage';
import { SYSTEM_PROMPTS } from '../utils/promptTemplates';
import { useToast } from '../hooks/useToast';
import { checkCameraFrameQuality } from '../utils/imageQualityChecker';
import { cleanOcrText } from '../utils/ocrTextCleaner';
import { objectDetectionService } from '../services/objectDetectionService';
import { combineVisionResults } from '../utils/visionCombiner';

export const Camera = () => {
  const location = useLocation();
  const { addToast } = useToast();
  const { speak, pause, resume, stop, repeat, isPlaying, isPaused } = useSpeech();
  const voiceCoordinator = useVoiceCoordinator();
  const { loading: aiLoading, error: aiError, apiKeyMissing, parsedResponse, processAIRequest, clearResponse } = useGemini();
  const { sessionContext, updateSessionContext, setOcrDocument } = useConversationContext();
  const galleryInputRef = useRef(null);
  const autoScanTriggeredRef = useRef(false);
  // Tracks whether the last 'open camera' was triggered by voice to prevent duplicate auto-analyses
  const voiceOpenAnalysisRunRef = useRef(false);

  const {
    videoRef,
    canvasRef,
    cameraState,
    stream,
    facingMode,
    errorMessage,
    isTorchSupported,
    flashOn,
    shutterFlashing,
    capturedImage,
    capturedBlob,
    enableCamera,
    stopCamera,
    switchCamera,
    toggleTorch,
    captureFrame,
    handleGalleryFile,
    retake,
    deleteImage,
  } = useCamera('environment');

  // Auto-enable camera on mount and cleanup hardware on unmount
  useEffect(() => {
    console.log('[Camera] CAMERA PAGE MOUNTED');
    enableCamera();
    return () => {
      console.log('[Camera] CAMERA PAGE UNMOUNTED - stopping camera');
      stopCamera();
    };
  }, []);

  // 4 Vision AI Modes: 'auto', 'scene', 'object', 'ocr'
  const [selectedMode, setSelectedMode] = useState(location.state?.mode || 'scene');
  const [currentStage, setCurrentStage] = useState(1);
  const [followUpText, setFollowUpText] = useState('');

  // Phase 5: YOLO Real-Time Object Detection State
  const [yoloDetections, setYoloDetections] = useState([]);
  const [isYoloSearching, setIsYoloSearching] = useState(false);
  const [yoloSearchTarget, setYoloSearchTarget] = useState(null);
  const [yoloLoading, setYoloLoading] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(true);
  const [yoloDiagnostics, setYoloDiagnostics] = useState(objectDetectionService.getDiagnostics());

  const announceSpeech = useCallback((text, priority = 'assertive') => {
    if (voiceCoordinator?.speakAndResume) {
      voiceCoordinator.speakAndResume(text, priority, true);
    } else {
      speak(text, priority);
    }
  }, [voiceCoordinator, speak]);

  // Phase 5: Handle YOLO Object Scan ("Scan objects", "What objects are around me?")
  const handleYoloScan = useCallback(async () => {
    console.log('[YOLO-TEST] SCAN OBJECTS COMMAND RECEIVED');
    console.log('[YOLO-TEST] capturing current camera frame');

    const video = videoRef.current;
    const width = video?.videoWidth || 1280;
    const height = video?.videoHeight || 720;
    console.log(`[YOLO-TEST] frame width: ${width}`);
    console.log(`[YOLO-TEST] frame height: ${height}`);

    const frameBase64 = objectDetectionService.captureVideoFrame(video || canvasRef.current, 1280) || captureFrame();
    if (!frameBase64) {
      announceSpeech('Camera is not ready yet. Please wait a moment and try again.');
      return;
    }

    console.log('[YOLO-TEST] sending frame to backend');
    setYoloLoading(true);
    speak('Scanning objects...', 'assertive');

    try {
      const result = await objectDetectionService.detectObjectsInFrame(frameBase64, {
        confidence: 0.30, // Section 4 debug threshold
      });
      setYoloLoading(false);
      setYoloDiagnostics(objectDetectionService.getDiagnostics());

      console.log('[YOLO-TEST] backend response received');
      console.log(`[YOLO-TEST] detections at 0.30: ${result.detections_at_030 ?? (result.confidence_threshold <= 0.30 ? result.count : 0)}`);
      console.log(`[YOLO-TEST] detections at 0.40: ${result.detections_at_040 ?? 0}`);
      console.log(`[YOLO-TEST] detection count: ${result.count || 0}`);
      console.log('[YOLO-TEST] detections:');
      if (result.objects && result.objects.length > 0) {
        console.log('RAW YOLO RESULT:\n[\n' + result.objects.map((o) => `  ${o.label} ${o.confidence} ${o.position}`).join(',\n') + '\n]');
        for (const obj of result.objects) {
          console.log(`[YOLO] ${obj.label} confidence=${obj.confidence}`);
        }
      } else {
        console.log('RAW YOLO RESULT: []');
      }

      if (result.success && result.objects && result.objects.length > 0) {
        setYoloDetections(result.objects);
        announceSpeech(result.spoken_summary, 'assertive');
        addToast(result.spoken_summary, 'info');

        updateSessionContext({
          analysis: result.spoken_summary,
          type: 'yolo_objects',
          objects: result.objects.map((o) => `${o.label} (${o.position})`),
        });
      } else {
        setYoloDetections([]);
        const notFoundText = "I couldn't detect any supported objects in the current view.";
        announceSpeech(notFoundText, 'polite');
        addToast(notFoundText, 'warning');
      }
    } catch (err) {
      setYoloLoading(false);
      announceSpeech('Object detection is temporarily unavailable.', 'polite');
    }
  }, [captureFrame, videoRef, canvasRef, speak, announceSpeech, addToast, updateSessionContext]);

  // Phase 5: Handle YOLO Targeted Object Search ("Find my bottle", "Where is the chair?")
  const handleYoloSearch = useCallback((target) => {
    if (!target) return;
    setYoloSearchTarget(target);
    setIsYoloSearching(true);
    setYoloDetections([]);
    announceSpeech(`Searching for a ${target}.`, 'assertive');

    const source = videoRef.current || canvasRef.current;
    objectDetectionService.startTargetSearch(source, target, {
      onFound: (det, summary) => {
        setIsYoloSearching(false);
        setYoloDetections([det]);
        setYoloDiagnostics(objectDetectionService.getDiagnostics());
        announceSpeech(summary, 'assertive');
        addToast(summary, 'success');
      },
      onUpdate: (det) => {
        setYoloDetections([det]);
        setYoloDiagnostics(objectDetectionService.getDiagnostics());
      },
      onTimeout: (timeoutMsg) => {
        setIsYoloSearching(false);
        setYoloDiagnostics(objectDetectionService.getDiagnostics());
        announceSpeech(timeoutMsg, 'assertive');
        addToast(timeoutMsg, 'warning');
      },
      timeoutMs: 8000,
    });
  }, [videoRef, canvasRef, announceSpeech, addToast]);

  // Phase 5: Stop YOLO detection or search
  const handleYoloStop = useCallback(() => {
    objectDetectionService.stopDetection();
    setIsYoloSearching(false);
    setYoloSearchTarget(null);
    setYoloDiagnostics(objectDetectionService.getDiagnostics());
  }, []);

  // Cancellation tracker for Stop command
  const isCancelledRef = useRef(false);

  const waitForCameraReady = useCallback((timeoutMs = 12000, stabilizationMs = 300) => {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      const check = () => {
        const video = videoRef.current;
        const currentStream = stream || video?.srcObject;
        const isStreamActive =
          currentStream &&
          currentStream.active !== false &&
          (typeof currentStream.getVideoTracks === 'function' ? currentStream.getVideoTracks().some((t) => t.readyState === 'live') : true);

        if (video && (video.videoWidth > 0 || video.readyState >= 2) && isStreamActive) {
          // Camera frame has arrived and stream is live
          // Allow short stabilization for exposure and focus
          setTimeout(() => {
            resolve(true);
          }, stabilizationMs);
          return;
        }

        if (cameraState === 'permission_denied') {
          reject(new Error('PERMISSION_DENIED'));
          return;
        }

        if (cameraState === 'unsupported' || cameraState === 'error') {
          reject(new Error('CAMERA_ERROR'));
          return;
        }

        if (Date.now() - startTime > timeoutMs) {
          reject(new Error('CAMERA_TIMEOUT'));
          return;
        }

        requestAnimationFrame(check);
      };

      check();
    });
  }, [stream, cameraState]);

  /**
   * Voice-First Combined Analysis
   * Triggered automatically when user opens camera via voice command.
   * Runs Gemini scene analysis AND YOLO object detection in parallel,
   * combines spatial results, and speaks a concise accessibility description.
   * Never triggers on manual /camera navigation.
   */
  const handleCombinedVoiceOpenAnalysis = useCallback(async () => {
    if (voiceOpenAnalysisRunRef.current) {
      console.log('[Camera] Voice-open combined analysis: already running, skip duplicate');
      return;
    }
    voiceOpenAnalysisRunRef.current = true;
    isCancelledRef.current = false;

    console.log('[Camera] Voice-open combined analysis: starting');
    setCurrentStage(1);

    // Step 1: Wait for camera hardware to be fully ready
    try {
      await waitForCameraReady(14000, 500);
    } catch (err) {
      voiceOpenAnalysisRunRef.current = false;
      console.warn('[Camera] Voice-open: camera not ready:', err.message);
      const permMsg = err.message === 'PERMISSION_DENIED'
        ? "I can't access the camera. Please check camera permission."
        : "Camera isn't ready yet. Please try again.";
      announceSpeech(permMsg, 'assertive');
      return;
    }

    if (isCancelledRef.current) {
      voiceOpenAnalysisRunRef.current = false;
      return;
    }

    // Step 2: Capture one frame
    const imageBase64 = captureFrame();
    if (!imageBase64) {
      voiceOpenAnalysisRunRef.current = false;
      announceSpeech("Camera frame isn't ready yet. Please try again.", 'assertive');
      return;
    }

    const rawBytes = Math.round((imageBase64.length * 3) / 4);
    if (rawBytes < 1000) {
      voiceOpenAnalysisRunRef.current = false;
      announceSpeech("Camera captured an empty frame. Please try again.", 'assertive');
      return;
    }

    console.log('[Camera] Voice-open: frame captured, running Gemini + YOLO in parallel');
    setCurrentStage(3);

    // Step 3: Run Gemini and YOLO in parallel — each independently fault-tolerant
    const [geminiResult, yoloResult] = await Promise.allSettled([
      processAIRequest({
        type: 'CAMERA',
        image: imageBase64,
        context: sessionContext,
        metadata: { component: 'Camera.jsx', mode: 'voice_open_combined', bypassCache: true },
      }),
      objectDetectionService.detectObjectsInFrame(
        objectDetectionService.captureVideoFrame(videoRef.current || canvasRef.current, 1280) || imageBase64,
        { confidence: 0.35 }
      ),
    ]);

    if (isCancelledRef.current) {
      voiceOpenAnalysisRunRef.current = false;
      return;
    }

    setCurrentStage(7);

    const gemini = geminiResult.status === 'fulfilled' ? geminiResult.value : null;
    const yolo = yoloResult.status === 'fulfilled' ? yoloResult.value : null;

    // Step 4: Update YOLO state for UI
    if (yolo?.objects?.length > 0) {
      setYoloDetections(yolo.objects);
      setYoloDiagnostics(objectDetectionService.getDiagnostics());
    }

    // Step 5: Combine results using the visionCombiner
    const combined = combineVisionResults(gemini, yolo);
    console.log('[Camera] Voice-open combined result:', combined.source, combined.spokenResponse);

    // Step 6: Speak the combined accessibility description
    if (combined.success) {
      announceSpeech(combined.spokenResponse, 'assertive');
      addToast(combined.spokenResponse, 'success');

      // Update session context for follow-up queries ("what's on my left?")
      updateSessionContext({
        image: imageBase64,
        analysis: combined.spokenResponse,
        type: 'voice_open_combined',
        objects: combined.objects || [],
      });
    } else {
      announceSpeech(combined.spokenResponse, 'assertive');
      addToast(combined.spokenResponse, 'warning');
    }

    voiceOpenAnalysisRunRef.current = false;
  }, [waitForCameraReady, captureFrame, processAIRequest, sessionContext, announceSpeech, addToast, updateSessionContext, videoRef, canvasRef]);

  const handleCaptureAndAnalyze = useCallback(async (modeOverride = null) => {
    const activeMode = modeOverride || selectedMode;
    isCancelledRef.current = false;
    setCurrentStage(1);

    console.log('[VISION-DEBUG] analysis started');
    console.log('[VISION-DEBUG] capture started');

    // 1. Wait for camera readiness & stabilization (Requirement 5)
    try {
      if (cameraState === 'idle') {
        enableCamera();
      }
      await waitForCameraReady(12000, 300);
    } catch (err) {
      console.warn('[Camera] Readiness check failed:', err);
      console.error('[VISION-ERROR] exact error: Camera hardware not ready');
      console.error('[VISION-ERROR] HTTP status: N/A');
      console.error('[VISION-ERROR] response body: N/A');
      console.error('[VISION-ERROR] stack/context: Camera.jsx waitForCameraReady');

      const permMsg = err.message === 'PERMISSION_DENIED'
        ? "I can't access the camera. Please check camera permission."
        : "I couldn't access the camera. Please check camera permission and try again.";
      addToast(permMsg, 'danger');
      announceSpeech(permMsg, 'assertive');
      return;
    }

    if (isCancelledRef.current) return;

    // 2. Capture snapshot to canvas (Section 2 & 3)
    const imageBase64 = captureFrame();

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const width = video?.videoWidth || canvas?.width || 1280;
    const height = video?.videoHeight || canvas?.height || 720;
    const mime = imageBase64?.match(/data:(image\/[a-zA-Z]+);/)?.[1] || 'image/jpeg';
    const rawBytes = imageBase64 ? Math.round((imageBase64.length * 3) / 4) : 0;

    console.log(`[VISION-DEBUG] frame dimensions: ${width}x${height}`);
    console.log(`[VISION-DEBUG] image MIME: ${mime}`);
    console.log(`[VISION-DEBUG] image byte/base64 size: ${rawBytes} bytes (${Math.round(rawBytes / 1024)} KB)`);

    if (!imageBase64 || rawBytes === 0) {
      console.error('[VISION-ERROR] exact error: Canvas captured 0 bytes or null snapshot');
      console.error('[VISION-ERROR] HTTP status: N/A');
      console.error('[VISION-ERROR] response body: N/A');
      console.error('[VISION-ERROR] stack/context: Camera.jsx captureFrame');

      const permMsg = "I couldn't access the camera. Please check camera permission and try again.";
      addToast(permMsg, 'danger');
      announceSpeech(permMsg, 'assertive');
      return;
    }

    // 3. Comprehensive Image Quality Check (Requirement 6 & Section 4)
    console.log('[VISION-DEBUG] quality check: evaluating frame brightness, contrast, and blur');
    const quality = checkCameraFrameQuality(canvasRef.current, videoRef.current);
    console.log(`[VISION-DEBUG] quality result: ${quality.isValid ? 'PASS' : 'FAIL'} (${quality.reason})`, quality.metrics);

    if (!quality.isValid) {
      console.warn('[Camera Quality Check Failed]:', quality.reason, quality.metrics);
      console.error(`[VISION-ERROR] exact error: Quality check rejected frame (${quality.reason})`);
      console.error('[VISION-ERROR] HTTP status: N/A');
      console.error('[VISION-ERROR] response body:', JSON.stringify(quality.metrics));
      console.error('[VISION-ERROR] stack/context: imageQualityChecker.js');

      const unclearMsg = "The image is unclear. Please point the camera toward the scene and try again.";
      addToast(unclearMsg, 'warning');
      announceSpeech(unclearMsg, 'assertive');
      return;
    }

    // Visual thinking stage progression
    setTimeout(() => { if (!isCancelledRef.current) setCurrentStage(2); }, 200);
    setTimeout(() => { if (!isCancelledRef.current) setCurrentStage(3); }, 400);
    setTimeout(() => { if (!isCancelledRef.current) setCurrentStage(4); }, 600);
    setTimeout(() => { if (!isCancelledRef.current) setCurrentStage(5); }, 800);
    setTimeout(() => { if (!isCancelledRef.current) setCurrentStage(6); }, 1000);

    // 4. Send valid image to Vision AI / Gemini service (Section 9 fresh frame bypassCache)
    try {
      const aiResult = await processAIRequest({
        type: activeMode === 'ocr' ? 'OCR' : 'CAMERA',
        image: imageBase64,
        context: sessionContext,
        metadata: { component: 'Camera.jsx', mode: activeMode, bypassCache: true },
      });

      if (isCancelledRef.current) return;

      setCurrentStage(7);

      if (!aiResult || !aiResult.success || (!aiResult.spokenResponse && !aiResult.text && !aiResult.objects?.length)) {
        const specificError = aiResult?.error || "I couldn't analyze the camera image right now.";
        console.error(`[VISION-ERROR] exact error: ${aiResult?.rawError || specificError}`);
        console.error(`[VISION-ERROR] HTTP status: ${aiResult?.httpStatus || 'N/A'}`);
        console.error(`[VISION-ERROR] response body: ${aiResult?.errorBody || 'N/A'}`);
        console.error(`[VISION-ERROR] stack/context: Camera.jsx handleCaptureAndAnalyze`);

        addToast(specificError, 'danger');
        announceSpeech(specificError, 'assertive');
        return;
      }

      announceModeResult(aiResult, activeMode);

      updateSessionContext({
        image: imageBase64,
        analysis: aiResult.spokenResponse,
        type: aiResult.intent || activeMode,
        objects: aiResult.objects || [],
      });

      addToast('Vision analysis complete', 'success');
    } catch (err) {
      console.error('[Camera] AI analysis error:', err);
      console.error(`[VISION-ERROR] exact error: ${err.message}`);
      console.error('[VISION-ERROR] HTTP status: 500');
      console.error('[VISION-ERROR] response body:', JSON.stringify({ message: err.message }));
      console.error('[VISION-ERROR] stack/context:', err.stack);

      if (!isCancelledRef.current) {
        const failMsg = "Vision analysis is temporarily unavailable.";
        addToast(failMsg, 'danger');
        announceSpeech(failMsg, 'assertive');
      }
    }
  }, [selectedMode, waitForCameraReady, captureFrame, processAIRequest, sessionContext, announceSpeech, addToast, updateSessionContext]);

  // Handle automated voice scan trigger on navigation or direct event
  useEffect(() => {
    if (location.state?.autoScan && autoScanTriggeredRef.current !== location.state.timestamp) {
      autoScanTriggeredRef.current = location.state.timestamp || true;
      const targetMode = location.state.mode || 'scene';

      // Voice-triggered camera open: run combined Gemini + YOLO analysis automatically
      if (targetMode === 'voice_open_combined' && location.state?.voiceTriggered) {
        voiceOpenAnalysisRunRef.current = false; // reset so the handler can run
        const timer = setTimeout(() => handleCombinedVoiceOpenAnalysis(), 800);
        return () => clearTimeout(timer);
      } else if (targetMode === 'yolo_objects' || targetMode === 'object') {
        setSelectedMode('object');
        const timer = setTimeout(() => handleYoloScan(), 600);
        return () => clearTimeout(timer);
      } else if (targetMode === 'yolo_search') {
        const timer = setTimeout(() => handleYoloSearch(location.state?.target), 600);
        return () => clearTimeout(timer);
      } else {
        if (targetMode !== selectedMode) {
          setSelectedMode(targetMode);
        }
        handleCaptureAndAnalyze(targetMode);
      }
    }
  }, [location.state, selectedMode, handleCaptureAndAnalyze, handleYoloScan, handleYoloSearch, handleCombinedVoiceOpenAnalysis]);

  // Window event listeners for continuous hands-free voice commands while already on page
  useEffect(() => {
    const handleVoiceScanEvent = (e) => {
      const mode = e.detail?.mode || selectedMode;
      if (mode === 'object' || mode === 'yolo_objects') {
        setSelectedMode('object');
        handleYoloScan();
        return;
      }
      if (mode && mode !== selectedMode) {
        setSelectedMode(mode);
      }
      handleCaptureAndAnalyze(mode);
    };

    const handleYoloScanEvent = () => handleYoloScan();
    const handleYoloSearchEvent = (e) => handleYoloSearch(e.detail?.target);
    const handleYoloStopEvent = () => handleYoloStop();

    const handleStopEvent = () => {
      isCancelledRef.current = true;
      voiceOpenAnalysisRunRef.current = false;
      handleYoloStop();
    };

    // Voice-triggered camera open event (fired when already on /camera page)
    const handleCameraVoiceOpenEvent = () => {
      voiceOpenAnalysisRunRef.current = false; // reset guard so analysis can run
      handleCombinedVoiceOpenAnalysis();
    };

    window.addEventListener('visionmate:camera-scan', handleVoiceScanEvent);
    window.addEventListener('visionmate:yolo-scan', handleYoloScanEvent);
    window.addEventListener('visionmate:yolo-search', handleYoloSearchEvent);
    window.addEventListener('visionmate:yolo-stop', handleYoloStopEvent);
    window.addEventListener('visionmate:stop', handleStopEvent);
    window.addEventListener('visionmate:camera-voice-open', handleCameraVoiceOpenEvent);

    return () => {
      window.removeEventListener('visionmate:camera-scan', handleVoiceScanEvent);
      window.removeEventListener('visionmate:yolo-scan', handleYoloScanEvent);
      window.removeEventListener('visionmate:yolo-search', handleYoloSearchEvent);
      window.removeEventListener('visionmate:yolo-stop', handleYoloStopEvent);
      window.removeEventListener('visionmate:stop', handleStopEvent);
      window.removeEventListener('visionmate:camera-voice-open', handleCameraVoiceOpenEvent);
      objectDetectionService.stopDetection();
    };
  }, [selectedMode, handleCaptureAndAnalyze, handleYoloScan, handleYoloSearch, handleYoloStop, handleCombinedVoiceOpenAnalysis]);

  /**
   * Mode Switching without re-upload/re-capture.
   */
  const handleModeSwitch = (newMode) => {
    setSelectedMode(newMode);
    announceSpeech(`Vision mode set to ${newMode.toUpperCase()}`);

    if (newMode === 'object') {
      handleYoloScan();
      return;
    }

    if (parsedResponse) {
      announceModeResult(parsedResponse, newMode);
    }
  };

  const announceModeResult = (result, mode) => {
    if (result.hazards && result.hazards.length > 0) {
      const hazardText = `Warning: ${result.hazards.join('. ')}. ${result.spokenResponse || ''}`;
      announceSpeech(hazardText, 'assertive');
      return;
    }

    if (mode === 'ocr') {
      const cleaned = cleanOcrText(result.text || result.spokenResponse);
      if (cleaned.isLegible && cleaned.sections.length > 0) {
        setOcrDocument({
          text: cleaned.cleanedText,
          sections: cleaned.sections,
          isMedication: cleaned.isMedication,
        });
        announceSpeech(cleaned.spokenSummary, 'assertive');
      } else {
        announceSpeech("No readable text found in this view.", 'polite');
      }
    } else if (mode === 'object') {
      if (result.objects && result.objects.length > 0) {
        announceSpeech(`I see ${result.objects.join(', ')}.`, 'polite');
      } else {
        announceSpeech(result.spokenResponse || 'No specific objects identified.', 'polite');
      }
    } else if (mode === 'scene') {
      announceSpeech(result.spokenResponse || result.summary || 'Scene overview.', 'polite');
    } else {
      announceSpeech(result.spokenResponse || 'Analysis complete.', 'polite');
    }
  };

  const handleGalleryFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const success = handleGalleryFile(file);
    if (!success) {
      addToast('Unsupported file format. Select JPEG, PNG, WEBP, or GIF.', 'danger');
      return;
    }

    speak('Analyzing gallery image with VisionMate AI...', 'assertive');
    setCurrentStage(1);
    setTimeout(() => setCurrentStage(3), 400);
    setTimeout(() => setCurrentStage(5), 800);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target.result;
      const aiResult = await processAIRequest({
        type: 'CAMERA',
        image: dataUrl,
        context: sessionContext,
        metadata: { component: 'Camera.jsx', mode: selectedMode },
      });
      setCurrentStage(7);

      if (aiResult) {
        announceModeResult(aiResult, selectedMode);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFollowUpSubmit = async (e) => {
    e.preventDefault();
    if (!followUpText.trim()) return;

    const query = followUpText.trim();
    setFollowUpText('');
    speak(`Thinking about "${query}"...`);

    const aiResult = await processAIRequest({
      type: 'VOICE',
      transcript: query,
      context: sessionContext,
      metadata: { component: 'Camera.jsx' },
    });

    if (aiResult && aiResult.spokenResponse) {
      speak(aiResult.spokenResponse, 'assertive');
    }
  };

  return (
    <PageContainer ariaLabel="Camera Live Viewfinder & AI Scanner Page">
      <PageTitle
        title="Live Vision Camera"
        subtitle="Point camera at surroundings to identify scenes, read text, spot objects, and detect hazards"
      />

      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg, image/png, image/webp, image/gif"
        onChange={handleGalleryFileSelect}
        className="hidden"
        aria-label="Upload image from gallery"
      />

      {/* Hidden canvas for taking snapshot frames */}
      <canvas ref={canvasRef} className="hidden" />

      {/* API Key Missing Banner */}
      {apiKeyMissing && (
        <div className="mb-6 p-4 rounded-2xl bg-danger-500/10 border border-danger-500/30 text-danger-500 text-xs sm:text-sm font-bold flex items-center gap-3">
          <FiAlertTriangle className="text-xl flex-shrink-0" />
          <div>
            <p className="font-extrabold">Gemini API Key Required</p>
            <p className="font-normal mt-0.5">Please add VITE_GEMINI_API_KEY to your .env file to enable live AI vision capabilities.</p>
          </div>
        </div>
      )}

      {/* 1. MAIN CAMERA VIEWFINDER FRAME (PRIMARY FOCUS OF SCREEN) */}
      <div className="relative rounded-3xl overflow-hidden glass-panel mb-6 border border-gray-200 dark:border-gray-800 bg-black min-h-[380px] flex items-center justify-center shadow-glass">
        
        {/* Shutter Animation Effect */}
        {shutterFlashing && (
          <div className="absolute inset-0 bg-white z-50 animate-ping pointer-events-none" />
        )}

        {/* Camera Loading Skeleton */}
        {cameraState === 'loading' && !capturedImage && (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-bold text-gray-300">Initializing Live Camera Stream...</p>
          </div>
        )}

        {/* Camera Not Started State */}
        {cameraState === 'idle' && !capturedImage && (
          <div className="p-8 text-center space-y-4 max-w-sm">
            <div className="w-20 h-20 rounded-full bg-primary-500/10 text-primary-500 flex items-center justify-center mx-auto text-3xl font-bold border border-primary-500/20">
              <FiCamera />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-white">Enable Camera</h3>
              <p className="text-xs text-gray-400 mt-1">
                Grant camera permission to capture live surroundings and read objects or text.
              </p>
            </div>
            <PrimaryButton onClick={enableCamera} icon={FiCamera} className="w-full">
              Enable Camera
            </PrimaryButton>
          </div>
        )}

        {/* Camera Permission Denied / Error State */}
        {(cameraState === 'permission_denied' || cameraState === 'error') && !capturedImage && (
          <div className="p-8 text-center space-y-4 max-w-sm">
            <div className="w-16 h-16 rounded-full bg-danger-500/20 text-danger-400 flex items-center justify-center mx-auto text-2xl font-bold">
              <FiAlertTriangle />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">Camera Access Error</h3>
              <p className="text-xs text-danger-300 mt-1">{errorMessage || 'Camera access error occurred.'}</p>
            </div>
            <PrimaryButton onClick={enableCamera} icon={FiRefreshCw}>
              Retry Permission
            </PrimaryButton>
          </div>
        )}

        {/* LIVE VIDEO FEED STREAM */}
        {stream && (
          <div className="relative w-full h-full min-h-[380px] flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover min-h-[380px] rounded-3xl"
            />
            {/* Viewfinder Target Reticle Overlay */}
            <div className="absolute inset-0 border-2 border-primary-500/30 rounded-3xl pointer-events-none flex items-center justify-center">
              <div className="w-48 h-48 border border-white/40 rounded-2xl flex items-center justify-center">
                <FiCrosshair className="text-white/60 text-4xl animate-pulse" />
              </div>
            </div>

            {/* Live YOLO HUD Overlay (Section 12) */}
            <div className="absolute top-4 left-4 z-20 pointer-events-none flex flex-col gap-1 p-2.5 rounded-2xl bg-black/80 backdrop-blur-md border border-cyan-500/40 text-[11px] font-mono text-cyan-200 shadow-lg">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${yoloDiagnostics.backendOnline ? 'bg-emerald-400 animate-pulse' : 'bg-red-500'}`} />
                <span className="font-bold text-white">YOLO: {yoloDiagnostics.backendOnline ? 'READY' : 'ERROR'}</span>
                <span className="text-gray-400 font-semibold">({yoloDiagnostics.model || 'yolov8n'})</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-gray-300">
                <span>Inference: <strong className="text-cyan-300">{yoloDiagnostics.inferenceTimeMs || 0} ms</strong></span>
                <span>•</span>
                <span>FPS: <strong className="text-cyan-300">{yoloDiagnostics.fps || 0}</strong></span>
                <span>•</span>
                <span>Detections: <strong className="text-amber-300">{yoloDetections.length}</strong></span>
                <span>•</span>
                <span>Conf: <strong className="text-emerald-300">{yoloDiagnostics.confidenceThreshold || 0.40}</strong></span>
              </div>
            </div>

            {/* YOLO Bounding Box Overlays (Phase 5) */}
            {yoloDetections && yoloDetections.length > 0 && (
              <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden rounded-3xl">
                {yoloDetections.map((item, idx) => {
                  const xMin = Math.max(0, Math.min(0.95, item.x_center - item.width / 2));
                  const yMin = Math.max(0, Math.min(0.95, item.y_center - item.height / 2));
                  const boxWidth = Math.min(item.width, 1.0 - xMin);
                  const boxHeight = Math.min(item.height, 1.0 - yMin);
                  const isTarget = yoloSearchTarget && item.label.toLowerCase().includes(yoloSearchTarget.toLowerCase());
                  return (
                    <div
                      key={idx}
                      className={`absolute rounded-xl border-2 transition-all ${
                        isTarget
                          ? 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_20px_rgba(52,211,153,0.6)]'
                          : 'border-cyan-400 bg-cyan-500/15 shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                      }`}
                      style={{
                        left: `${(xMin * 100).toFixed(1)}%`,
                        top: `${(yMin * 100).toFixed(1)}%`,
                        width: `${Math.max(6, (boxWidth * 100)).toFixed(1)}%`,
                        height: `${Math.max(6, (boxHeight * 100)).toFixed(1)}%`,
                      }}
                    >
                      <div className="absolute -top-7 left-0 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-black/85 backdrop-blur-sm text-[11px] font-bold text-white border border-white/20 whitespace-nowrap shadow-md">
                        <span className="capitalize text-white font-black">{item.label === 'dining table' ? 'Table' : item.label === 'cell phone' ? 'Phone' : item.label}</span>
                        <span className="text-cyan-300 font-semibold">{Math.round((item.confidence || 0) * 100)}%</span>
                        <span className="text-amber-300 text-[10px] font-extrabold uppercase">[{item.position}]</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Target Searching Banner */}
            {isYoloSearching && (
              <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between p-3 rounded-2xl bg-black/85 backdrop-blur-md border border-amber-500/40 text-white text-xs font-bold animate-pulse">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-amber-400 animate-ping" />
                  <span>Searching for: <strong className="text-amber-300 capitalize">{yoloSearchTarget}</strong></span>
                </div>
                <button
                  onClick={handleYoloStop}
                  className="px-2.5 py-1 rounded-xl bg-danger-500 text-white font-extrabold text-[11px] hover:bg-danger-600 transition-all pointer-events-auto"
                >
                  Stop Search
                </button>
              </div>
            )}
          </div>
        )}

        {/* Uploaded Gallery Image Preview (when camera is not actively streaming) */}
        {!stream && capturedImage && (
          <div className="relative w-full h-full min-h-[380px]">
            <img
              src={capturedImage}
              alt="Captured camera snapshot preview"
              className="w-full h-full object-cover min-h-[380px] rounded-3xl"
            />
            {/* YOLO Bounding Box Overlays on Captured Image */}
            {yoloDetections && yoloDetections.length > 0 && (
              <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden rounded-3xl">
                {yoloDetections.map((item, idx) => {
                  const box = item.box || {
                    x_min: Math.max(0, item.x_center - item.width / 2),
                    y_min: Math.max(0, item.y_center - item.height / 2),
                    width: item.width,
                    height: item.height,
                  };
                  return (
                    <div
                      key={idx}
                      className="absolute rounded-xl border-2 border-cyan-400 bg-cyan-500/15"
                      style={{
                        left: `${Math.max(2, Math.min(90, box.x_min * 100))}%`,
                        top: `${Math.max(2, Math.min(90, box.y_min * 100))}%`,
                        width: `${Math.max(8, Math.min(96, box.width * 100))}%`,
                        height: `${Math.max(8, Math.min(96, box.height * 100))}%`,
                      }}
                    >
                      <div className="absolute -top-7 left-0 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-black/85 backdrop-blur-sm text-[11px] font-bold text-white border border-white/20 whitespace-nowrap">
                        <span className="capitalize">{item.label}</span>
                        <span className="text-cyan-300 font-semibold">{Math.round((item.confidence || 0) * 100)}%</span>
                        <span className="text-amber-300 text-[10px]">[{item.position}]</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Hardware Action Bar Overlay */}
        {(stream || cameraState === 'ready') && !capturedImage && (
          <div className="absolute bottom-4 inset-x-4 flex items-center justify-between gap-2 z-20">
            {isTorchSupported && (
              <button
                onClick={toggleTorch}
                aria-label={flashOn ? 'Turn off torch' : 'Turn on torch'}
                className={`p-3.5 rounded-2xl glass-card backdrop-blur-md text-white font-bold transition-all ${
                  flashOn ? 'bg-amber-500 text-black shadow-glow' : 'bg-black/60 hover:bg-black/80'
                }`}
              >
                <FiSun className="text-xl" />
              </button>
            )}

            <button
              onClick={switchCamera}
              aria-label="Switch front or rear camera"
              className="p-3.5 rounded-2xl glass-card bg-black/60 hover:bg-black/80 text-white font-bold backdrop-blur-md"
            >
              <FiRefreshCw className="text-xl" />
            </button>

            <button
              onClick={() => galleryInputRef.current?.click()}
              aria-label="Upload photo from gallery"
              className="p-3.5 rounded-2xl glass-card bg-black/60 hover:bg-black/80 text-white font-bold backdrop-blur-md"
            >
              <FiUploadCloud className="text-xl" />
            </button>
          </div>
        )}
      </div>

      {/* 2. MAIN CAPTURE TRIGGER ACTION BAR */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-6">
        {capturedImage ? (
          <>
            <SecondaryButton onClick={retake} icon={FiRotateCcw} className="w-full sm:w-auto">
              Retake Photo
            </SecondaryButton>
            <PrimaryButton
              onClick={handleCaptureAndAnalyze}
              icon={FiZap}
              className="w-full sm:w-auto min-h-[52px]"
              disabled={aiLoading}
            >
              Analyze Snapshot
            </PrimaryButton>
            <SecondaryButton
              onClick={handleYoloScan}
              icon={FiTarget}
              className="w-full sm:w-auto min-h-[52px]"
              disabled={yoloLoading}
            >
              {yoloLoading ? 'Scanning YOLO...' : 'Detect Objects (YOLO)'}
            </SecondaryButton>
          </>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 w-full gap-3">
            <PrimaryButton
              onClick={selectedMode === 'object' ? handleYoloScan : handleCaptureAndAnalyze}
              icon={selectedMode === 'object' ? FiTarget : FiCamera}
              className="w-full text-base py-3.5 shadow-glow min-h-[56px] text-lg font-black"
              disabled={!stream || (selectedMode === 'object' ? yoloLoading : aiLoading)}
            >
              {selectedMode === 'object'
                ? (yoloLoading ? 'Scanning YOLO...' : '🔍 Scan Objects (YOLO)')
                : (aiLoading ? 'Analyzing Surrounding Scene...' : `Capture & Scan Scene (${selectedMode.toUpperCase()})`)}
            </PrimaryButton>
            <SecondaryButton
              onClick={handleYoloScan}
              icon={FiTarget}
              className="w-full text-base py-3.5 min-h-[56px] font-black border-primary-500/30 text-primary-500 hover:bg-primary-500/10"
              disabled={!stream || yoloLoading}
            >
              {yoloLoading ? 'Scanning YOLO...' : '🔍 Scan Objects (YOLO)'}
            </SecondaryButton>
          </div>
        )}
      </div>

      {/* 3. AI VISION SCANNER MODE UI (PROMINENT, LARGE TOUCH TARGETS BELOW CAMERA) */}
      <div className="mb-6 glass-panel p-5 rounded-3xl border border-primary-500/30 shadow-glass">
        <label className="block text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider mb-3">
          AI Vision Scanner Mode:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { id: 'auto', title: '⚡ AUTO (Smart)', desc: 'Full holistic analysis (Scene, Objects, Text & Hazards)' },
            { id: 'scene', title: '🏞️ SCENE (Layout)', desc: 'Emphasizes environment, room layout & surroundings' },
            { id: 'object', title: '🔍 OBJECTS (YOLO)', desc: 'Identifies individual visual items & spatial locations via YOLO' },
            { id: 'ocr', title: '📄 OCR (Text)', desc: 'Extracts and reads printed labels, signs & documents' },
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => handleModeSwitch(mode.id)}
              className={`p-4 rounded-2xl text-left transition-all border flex flex-col justify-between min-h-[64px] ${
                selectedMode === mode.id
                  ? 'bg-primary-500 text-white border-primary-500 shadow-glow scale-[1.01]'
                  : 'glass-card text-gray-800 dark:text-gray-100 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              <span className="text-base font-extrabold flex items-center gap-2">
                {mode.title}
              </span>
              <span className={`text-xs mt-1 ${selectedMode === mode.id ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'}`}>
                {mode.desc}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. YOLO DEVELOPMENT DIAGNOSTICS HUD */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => setShowDiagnostics((prev) => !prev)}
          className="text-xs font-bold flex items-center gap-2 text-gray-500 hover:text-primary-500 transition-colors"
        >
          <FiCpu className="text-sm" />
          <span>{showDiagnostics ? 'Hide Diagnostics HUD' : 'Show YOLO Diagnostics HUD'}</span>
        </button>
        {yoloDetections.length > 0 && (
          <button
            onClick={() => setYoloDetections([])}
            className="text-xs font-bold text-gray-400 hover:text-danger-400 transition-colors"
          >
            Clear Overlays ({yoloDetections.length})
          </button>
        )}
      </div>

      {showDiagnostics && (
        <div className="mb-6 p-4 rounded-2xl glass-card border border-primary-500/30 text-xs font-mono space-y-2">
          <div className="flex items-center justify-between font-bold text-primary-400">
            <span className="flex items-center gap-1.5"><FiActivity /> YOLOv8n Diagnostic Telemetry</span>
            <span className={yoloDiagnostics.backendOnline ? 'text-emerald-400' : 'text-danger-400'}>
              {yoloDiagnostics.backendOnline ? '● Backend 8000 Online' : '○ Backend Offline'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-700/40 text-gray-300">
            <div><span className="text-gray-500">Inference:</span> {yoloDiagnostics.inferenceTimeMs || 0} ms</div>
            <div><span className="text-gray-500">FPS Est:</span> {yoloDiagnostics.fps || 0} fps</div>
            <div><span className="text-gray-500">Detections:</span> {yoloDetections.length}</div>
            <div><span className="text-gray-500">Target:</span> {yoloSearchTarget || 'None'}</div>
          </div>
          {yoloDetections.length > 0 && (
            <div className="pt-2 border-t border-gray-700/40 text-[11px] text-gray-300">
              <span className="text-gray-500">Objects: </span>
              {yoloDetections.map((d, i) => `${d.label} [${d.position}]`).join(' • ')}
            </div>
          )}
        </div>
      )}

      {/* Multi-Stage AI Thinking Loader Indicator */}
      {aiLoading && (
        <div className="mb-6">
          <AiThinkingStage stage={currentStage} isVisible={aiLoading} />
        </div>
      )}

      {/* PARSED CLEAN AI RESULTS CARDS */}
      {parsedResponse && !aiLoading && (
        <div className="space-y-4 mb-6">
          
          {/* Red Safety Hazard Warning Priority Card (ALWAYS FIRST) */}
          {parsedResponse.hazards && parsedResponse.hazards.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-5 rounded-3xl bg-danger-500/15 border-2 border-danger-500 shadow-[0_0_30px_rgba(239,68,68,0.3)] text-gray-900 dark:text-white"
            >
              <div className="flex items-center gap-3 mb-2">
                <FiAlertTriangle className="text-2xl text-danger-500 animate-bounce" />
                <h3 className="text-lg font-extrabold text-danger-500 uppercase tracking-wider">
                  Safety Hazard Warning
                </h3>
              </div>
              <ul className="list-disc list-inside space-y-1 text-sm font-extrabold text-danger-600 dark:text-danger-400">
                {parsedResponse.hazards.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </motion.div>
          )}

          {/* Scene Overview Card */}
          {(selectedMode === 'auto' || selectedMode === 'scene') && parsedResponse.spokenResponse && (
            <SectionCard title="Scene & Environment Description" subtitle="Natural AI Spoken Overview">
              <p className="text-base font-bold text-gray-900 dark:text-white leading-relaxed">
                {parsedResponse.spokenResponse}
              </p>
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-200 dark:border-gray-800">
                <PrimaryButton onClick={() => speak(parsedResponse.spokenResponse)} icon={FiVolume2} size="sm">
                  Read Aloud
                </PrimaryButton>
                <SecondaryButton onClick={repeat} icon={FiPlay} size="sm">
                  Repeat
                </SecondaryButton>
              </div>
            </SectionCard>
          )}

          {/* Detected Objects List (Clean Natural Language) */}
          {(selectedMode === 'auto' || selectedMode === 'object') && parsedResponse.objects && parsedResponse.objects.length > 0 && (
            <SectionCard title="Identified Objects" subtitle={`${parsedResponse.objects.length} items recognized`}>
              <div className="flex flex-wrap gap-2">
                {parsedResponse.objects.map((obj, idx) => (
                  <span
                    key={idx}
                    className="px-4 py-2 rounded-2xl bg-primary-500/10 text-primary-500 border border-primary-500/20 text-xs font-extrabold capitalize"
                  >
                    {obj}
                  </span>
                ))}
              </div>
            </SectionCard>
          )}

          {/* Recognized Text / OCR Readout (No Hallucinated Text) */}
          {(selectedMode === 'auto' || selectedMode === 'ocr') && (
            <SectionCard title="Recognized Printed Text" subtitle="Extracted OCR Text">
              {parsedResponse.text && parsedResponse.text.trim() && !parsedResponse.text.toLowerCase().includes('no text') ? (
                <div className="p-4 rounded-2xl bg-gray-100 dark:bg-gray-800/80 font-mono text-sm leading-relaxed text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                  {parsedResponse.text}
                </div>
              ) : (
                <p className="text-sm font-bold text-amber-500 italic p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  No readable text found in this image.
                </p>
              )}
            </SectionCard>
          )}
        </div>
      )}

      {/* Follow-up Contextual Question Input Bar */}
      {parsedResponse && (
        <form onSubmit={handleFollowUpSubmit} className="glass-card p-4 sm:p-5 rounded-3xl flex items-center gap-2 mb-6">
          <ReusableInput
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
            placeholder="Ask follow-up question: 'What color is it?', 'Is it open?'..."
            className="mb-0"
          />
          <IconButton
            type="submit"
            icon={FiSend}
            variant="primary"
            ariaLabel="Send follow up question"
            disabled={aiLoading}
          />
        </form>
      )}
    </PageContainer>
  );
};

export default Camera;
