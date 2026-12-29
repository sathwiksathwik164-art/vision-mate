import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { FiGrid, FiFileText, FiCamera, FiVolume2, FiCopy, FiCheck, FiBookmark, FiRefreshCw, FiGlobe, FiRotateCcw, FiSquare, FiPlay, FiUploadCloud, FiDownload, FiTrash2, FiMaximize2, FiAlertTriangle, FiArrowRight } from 'react-icons/fi';
import PageContainer from '../layout/PageContainer';
import PageTitle from '../components/ui/PageTitle';
import PrimaryButton from '../components/ui/PrimaryButton';
import SecondaryButton from '../components/ui/SecondaryButton';
import SectionCard from '../components/ui/SectionCard';
import useSpeech from '../hooks/useSpeech';
import useCamera from '../hooks/useCamera';
import useGemini from '../hooks/useGemini';
import { useConversationContext } from '../context/ConversationContext';
import { useVoiceCoordinator } from '../context/VoiceCoordinatorContext';
import { memoryStorage } from '../services/memoryStorage';
import { useToast } from '../hooks/useToast';
import { checkCameraFrameQuality } from '../utils/imageQualityChecker';
import { cleanOcrText } from '../utils/ocrTextCleaner';

export const OCR = () => {
  const location = useLocation();
  const { speak, pause, resume, stop, repeat, isPlaying } = useSpeech();
  const voiceCoordinator = useVoiceCoordinator();
  const { addToast } = useToast();
  const { loading: aiLoading, error: aiError, processAIRequest } = useGemini();
  const { sessionContext, setOcrDocument, getNextOcrSection, getCurrentOcrSection } = useConversationContext();
  const galleryInputRef = useRef(null);
  const autoScanTriggeredRef = useRef(false);

  // Camera integration for live document scanning
  const {
    videoRef,
    canvasRef,
    cameraState,
    stream,
    facingMode,
    errorMessage,
    enableCamera,
    stopCamera,
    captureFrame,
  } = useCamera('environment');

  const [copied, setCopied] = useState(false);
  const [extractedText, setExtractedText] = useState('');
  const [ocrObjects, setOcrObjects] = useState([]);
  const [spokenReadout, setSpokenReadout] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [fileSizeStr, setFileSizeStr] = useState('');
  const [scannedImage, setScannedImage] = useState(null);
  const [showLightbox, setShowLightbox] = useState(false);
  const [noTextFound, setNoTextFound] = useState(false);
  const [isLiveCameraActive, setIsLiveCameraActive] = useState(false);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [totalSections, setTotalSections] = useState(1);
  const [documentSections, setDocumentSections] = useState([]);

  // Auto-enable camera if triggered by voice command or if user requested live scan
  useEffect(() => {
    if (location.state?.autoScan) {
      setIsLiveCameraActive(true);
      enableCamera();
    }
    return () => {
      stopCamera();
    };
  }, [location.state, enableCamera, stopCamera]);

  const announceSpeech = useCallback((text, priority = 'assertive') => {
    if (voiceCoordinator?.speakAndResume) {
      voiceCoordinator.speakAndResume(text, priority, true);
    } else {
      speak(text, priority);
    }
  }, [voiceCoordinator, speak]);

  const processOcrImage = useCallback(async (dataUrl, fileName = 'Document Scan', sizeText = '') => {
    setScannedImage(dataUrl);
    setDocumentTitle(fileName);
    setNoTextFound(false);
    if (sizeText) setFileSizeStr(sizeText);

    speak(`Analyzing document text with VisionMate AI...`, 'assertive');

    const result = await processAIRequest({
      type: 'OCR',
      image: dataUrl,
      metadata: { language: 'English', component: 'OCR.jsx' },
    });

    if (result) {
      const rawText = result.text || result.spokenResponse || '';
      const cleaned = cleanOcrText(rawText);

      if (!cleaned.isLegible || cleaned.sections.length === 0) {
        setNoTextFound(true);
        setExtractedText('No readable text found in this image.');
        setSpokenReadout("I couldn't find any readable text. Please move the camera closer and try again.");
        announceSpeech("I may not have read that clearly. Please move the camera closer and try again.", 'polite');
      } else {
        setNoTextFound(false);
        setExtractedText(cleaned.cleanedText);
        setSpokenReadout(cleaned.spokenSummary);
        setOcrObjects(result.objects || ['Document', 'Printed Text']);
        setDocumentSections(cleaned.sections);
        setActiveSectionIndex(0);
        setTotalSections(cleaned.sections.length);

        // Update conversation context for multi-part reading
        setOcrDocument({
          text: cleaned.cleanedText,
          sections: cleaned.sections,
          isMedication: cleaned.isMedication,
        });

        announceSpeech(cleaned.spokenSummary, 'assertive');

        // Save to Smart Memory
        memoryStorage.saveMemory({
          name: `${fileName} (English)`,
          location: 'OCR Document Reader',
          text: cleaned.cleanedText,
          summary: cleaned.spokenSummary,
          userQuestion: 'Read document text',
          type: 'Document',
          detectedObjects: result.objects || ['Document', 'Printed Text'],
          thumbnail: dataUrl,
          language: 'English',
        });

        addToast('Extracted document text saved to Smart Memory', 'success');
      }
    } else {
      const failMsg = "I couldn't analyze the document right now. Please try again.";
      addToast(failMsg, 'danger');
      announceSpeech(failMsg, 'assertive');
    }
  }, [processAIRequest, announceSpeech, setOcrDocument, addToast, speak]);

  /**
   * Captures a live frame from camera, validates quality, and triggers OCR
   */
  const handleCaptureLiveDocument = useCallback(async () => {
    if (!videoRef.current) {
      if (!isLiveCameraActive) {
        setIsLiveCameraActive(true);
        await enableCamera();
      }
      return;
    }

    const frameBase64 = captureFrame();
    if (!frameBase64) {
      addToast('Camera frame not available. Please try again.', 'warning');
      return;
    }

    // Image quality check (Requirement 3)
    const quality = checkCameraFrameQuality(canvasRef.current, videoRef.current);
    if (!quality.isValid) {
      console.warn('[OCR Frame Quality Warning]:', quality.reason, quality.metrics);
      addToast(quality.message, 'warning');
      announceSpeech(quality.message, 'assertive');
      return;
    }

    await processOcrImage(frameBase64, 'Camera Live Document');
  }, [videoRef, isLiveCameraActive, enableCamera, captureFrame, canvasRef, addToast, announceSpeech, processOcrImage]);

  // Automated voice scan handler on navigation
  useEffect(() => {
    if (cameraState === 'ready' && location.state?.autoScan && !autoScanTriggeredRef.current) {
      autoScanTriggeredRef.current = true;
      const timer = setTimeout(() => {
        handleCaptureLiveDocument();
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [cameraState, location.state, handleCaptureLiveDocument]);

  // Window event listener for "visionmate:ocr-scan"
  useEffect(() => {
    const handleVoiceOcrEvent = () => {
      if (!isLiveCameraActive) {
        setIsLiveCameraActive(true);
        enableCamera();
        setTimeout(() => handleCaptureLiveDocument(), 800);
      } else {
        handleCaptureLiveDocument();
      }
    };

    window.addEventListener('visionmate:ocr-scan', handleVoiceOcrEvent);
    return () => window.removeEventListener('visionmate:ocr-scan', handleVoiceOcrEvent);
  }, [isLiveCameraActive, enableCamera, handleCaptureLiveDocument]);

  // Read next section of long document
  const handleReadNextSection = () => {
    const nextResult = getNextOcrSection();
    if (nextResult && nextResult.section) {
      setActiveSectionIndex(nextResult.index);
      announceSpeech(nextResult.message, 'assertive');
    } else {
      announceSpeech("That is the end of the document.", 'polite');
    }
  };

  const handleGalleryUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sizeInKb = (file.size / 1024).toFixed(1) + ' KB';
    const reader = new FileReader();
    reader.onload = (event) => {
      processOcrImage(event.target.result, file.name, sizeInKb);
    };
    reader.readAsDataURL(file);
  };

  const handleToggleCamera = async () => {
    if (isLiveCameraActive) {
      stopCamera();
      setIsLiveCameraActive(false);
      announceSpeech('Camera turned off');
    } else {
      setIsLiveCameraActive(true);
      await enableCamera();
      announceSpeech('Camera turned on. Point camera at document and capture.');
    }
  };

  const handleRemoveImage = () => {
    setScannedImage(null);
    setExtractedText('');
    setSpokenReadout('');
    setOcrObjects([]);
    setDocumentTitle('');
    setFileSizeStr('');
    setNoTextFound(false);
    setDocumentSections([]);
    setActiveSectionIndex(0);
    setTotalSections(1);
    announceSpeech('Document image cleared');
    addToast('Document image cleared', 'info');
  };

  const handleCopyText = () => {
    if (!extractedText || noTextFound) return;
    navigator.clipboard.writeText(extractedText);
    setCopied(true);
    announceSpeech('Extracted document text copied to clipboard');
    addToast('Copied text to clipboard', 'info');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!extractedText || noTextFound) return;
    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${documentTitle || 'Extracted_Document'}.txt`;
    link.click();
    URL.revokeObjectURL(url);

    announceSpeech('Downloaded document text file');
    addToast('Downloaded .txt file', 'success');
  };

  return (
    <PageContainer ariaLabel="OCR Text Reader Scanner Page">
      <PageTitle
        title="OCR Text Reader"
        subtitle="Extract and read printed labels, documents, medicine packaging, and signs aloud"
      />

      {/* Screen Reader Aria-Live Status Announcement Region */}
      <div role="status" aria-live="assertive" className="sr-only">
        {aiLoading ? 'Reading and analyzing document text...' : spokenReadout || ''}
      </div>

      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg, image/png, image/webp, image/gif"
        onChange={handleGalleryUpload}
        className="hidden"
        aria-label="Upload document image from gallery"
      />

      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Primary Action Buttons (Voice & Tactile Accessible) */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <PrimaryButton
          onClick={isLiveCameraActive ? handleCaptureLiveDocument : handleToggleCamera}
          icon={FiCamera}
          className="w-full sm:w-auto text-base font-bold py-3.5 px-6 shadow-lg"
          ariaLabel={isLiveCameraActive ? "Capture and read document" : "Open live camera reader"}
        >
          {isLiveCameraActive ? 'Capture & Read Document' : 'Open Live Camera Reader'}
        </PrimaryButton>

        <SecondaryButton
          onClick={() => galleryInputRef.current?.click()}
          icon={FiUploadCloud}
          className="w-full sm:w-auto"
          ariaLabel="Upload document image from gallery"
        >
          {scannedImage ? 'Replace Image' : 'Upload Document'}
        </SecondaryButton>

        {isLiveCameraActive && (
          <SecondaryButton
            onClick={handleToggleCamera}
            icon={FiSquare}
            className="w-full sm:w-auto text-danger-500 hover:bg-danger-500/10 border-danger-500/30"
            ariaLabel="Close camera"
          >
            Close Camera
          </SecondaryButton>
        )}

        {totalSections > 1 && (
          <SecondaryButton
            onClick={handleReadNextSection}
            icon={FiArrowRight}
            className="w-full sm:w-auto text-primary-500 border-primary-500/30 bg-primary-500/10 font-bold"
            ariaLabel={`Read next section, part ${activeSectionIndex + 2} of ${totalSections}`}
          >
            Next Section ({activeSectionIndex + 1}/{totalSections})
          </SecondaryButton>
        )}
      </div>

      {/* LIVE CAMERA VIEWFINDER */}
      {isLiveCameraActive && (
        <div className="glass-panel p-4 rounded-3xl mb-6 border-2 border-primary-500 shadow-glass">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-primary-500 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" /> Live Document Camera
            </span>
            <span className="text-xs font-mono text-gray-400">
              {cameraState === 'ready' ? 'Ready for capture' : cameraState}
            </span>
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-96 flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              aria-label="Live camera viewfinder for document reading"
            />
          </div>

          <div className="mt-3 flex justify-center">
            <PrimaryButton
              onClick={handleCaptureLiveDocument}
              icon={FiCamera}
              className="w-full sm:w-auto py-3 px-8 text-base font-extrabold"
              disabled={cameraState !== 'ready'}
            >
              Capture & Read Text
            </PrimaryButton>
          </div>
        </div>
      )}

      {/* SELECTED IMAGE PREVIEW CARD */}
      {scannedImage && (
        <div className="glass-panel p-5 rounded-3xl mb-6 border border-primary-500/30 shadow-glass">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-primary-500">
                Captured Document Preview
              </span>
              {fileSizeStr && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                  {fileSizeStr}
                </span>
              )}
            </div>
            <button
              onClick={() => setShowLightbox(true)}
              aria-label="Expand image preview"
              className="text-xs font-bold text-gray-400 hover:text-primary-500 flex items-center gap-1"
            >
              <FiMaximize2 /> Zoom Preview
            </button>
          </div>

          <div className="relative rounded-2xl overflow-hidden max-h-80 bg-black flex items-center justify-center border border-gray-200 dark:border-gray-800 shadow-md">
            <img
              src={scannedImage}
              alt={documentTitle || 'Scanned Document Preview'}
              className="w-full h-full object-contain max-h-80 rounded-2xl"
            />
          </div>

          <div className="flex items-center justify-between mt-3">
            <p className="text-xs font-mono text-gray-500 dark:text-gray-400 truncate">
              {documentTitle || 'Document_Capture.jpg'}
            </p>
            <SecondaryButton
              onClick={handleRemoveImage}
              icon={FiTrash2}
              size="sm"
              className="text-danger-500 hover:bg-danger-500/10 border-danger-500/30"
            >
              Clear
            </SecondaryButton>
          </div>
        </div>
      )}

      {/* OCR PROCESSING INDICATOR */}
      {aiLoading && (
        <div className="glass-panel p-6 rounded-3xl mb-6 text-center space-y-3 border border-accent-500/40 bg-accent-500/5">
          <div className="w-10 h-10 border-4 border-accent-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-extrabold text-gray-900 dark:text-white">
            Reading and extracting document text with VisionMate AI...
          </p>
        </div>
      )}

      {/* AI ERROR BANNER */}
      {aiError && !aiLoading && (
        <div className="mb-6 p-4 rounded-2xl bg-danger-500/10 border border-danger-500/30 text-danger-500 text-xs sm:text-sm font-bold flex items-center gap-3">
          <FiAlertTriangle className="text-xl flex-shrink-0" />
          <div>
            <p className="font-extrabold">Notice</p>
            <p className="font-normal mt-0.5">{aiError}</p>
          </div>
        </div>
      )}

      {/* EXTRACTED TEXT & ANALYSIS RESULTS */}
      <SectionCard title="Extracted Document Text" subtitle={documentTitle || 'Ready for document'}>
        {noTextFound ? (
          <div className="p-8 text-center space-y-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
            <FiFileText className="text-4xl text-amber-500 mx-auto" />
            <h4 className="text-base font-extrabold text-amber-500">No Readable Text Found</h4>
            <p className="text-sm text-gray-700 dark:text-gray-300 font-medium max-w-md mx-auto">
              Please ensure the document is flat, well-lit, and positioned directly in front of the camera.
            </p>
          </div>
        ) : extractedText ? (
          <div className="space-y-5">
            {/* Spoken Readout Banner */}
            {spokenReadout && (
              <div className="p-4 rounded-2xl glass-card bg-primary-500/5 border border-primary-500/20">
                <span className="text-xs font-bold text-accent-500 uppercase tracking-wider block mb-1">
                  Spoken Overview:
                </span>
                <p className="text-sm font-bold text-gray-900 dark:text-white">
                  "{spokenReadout}"
                </p>
              </div>
            )}

            {/* Extracted Text Box */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-primary-500 uppercase tracking-wider">
                  Extracted Document Content:
                </span>
                {totalSections > 1 && (
                  <span className="text-xs font-mono font-bold text-gray-500">
                    Section {activeSectionIndex + 1} of {totalSections}
                  </span>
                )}
              </div>
              <div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 font-mono text-sm leading-relaxed text-gray-900 dark:text-gray-100 whitespace-pre-wrap shadow-inner">
                {documentSections.length > 0 ? documentSections[activeSectionIndex] : extractedText}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
              <PrimaryButton
                onClick={() => announceSpeech(documentSections[activeSectionIndex] || spokenReadout || extractedText)}
                icon={FiVolume2}
                size="sm"
              >
                Read Aloud
              </PrimaryButton>

              {totalSections > 1 && activeSectionIndex < totalSections - 1 && (
                <SecondaryButton onClick={handleReadNextSection} icon={FiArrowRight} size="sm">
                  Next Section
                </SecondaryButton>
              )}

              <SecondaryButton onClick={handleCopyText} icon={copied ? FiCheck : FiCopy} size="sm">
                {copied ? 'Copied' : 'Copy Text'}
              </SecondaryButton>

              <SecondaryButton onClick={handleDownloadTxt} icon={FiDownload} size="sm">
                Download .TXT
              </SecondaryButton>
            </div>
          </div>
        ) : !scannedImage && !aiLoading && !isLiveCameraActive ? (
          <div className="p-12 text-center text-gray-400 dark:text-gray-500 space-y-3">
            <FiFileText className="text-4xl mx-auto opacity-50" />
            <p className="text-sm font-medium">Say "Hey VisionMate, read this" or tap "Open Live Camera Reader" to begin.</p>
          </div>
        ) : null}
      </SectionCard>

      {/* Lightbox Modal */}
      {showLightbox && scannedImage && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setShowLightbox(false)}
              className="absolute -top-10 right-0 text-white font-bold text-sm bg-gray-800/80 px-3 py-1 rounded-full"
            >
              Close ✕
            </button>
            <img src={scannedImage} alt="Expanded preview" className="max-h-[85vh] object-contain rounded-2xl" />
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default OCR;
