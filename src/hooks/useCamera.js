import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Production HTML5 Camera Hook
 * Manages explicit camera states: idle, permission_request, loading, ready, captured, permission_denied, unsupported, error.
 * Uses reactive stream binding to guarantee videoRef.current is attached as soon as the DOM element mounts.
 */
export const useCamera = (initialFacingMode = 'environment') => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [cameraState, setCameraState] = useState('idle'); // 'idle' | 'permission_request' | 'loading' | 'ready' | 'captured' | 'permission_denied' | 'unsupported' | 'error'
  const [stream, setStream] = useState(null);
  const [facingMode, setFacingMode] = useState(initialFacingMode); // 'environment' | 'user'
  const [errorMessage, setErrorMessage] = useState('');
  const [isTorchSupported, setIsTorchSupported] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [shutterFlashing, setShutterFlashing] = useState(false);

  const [capturedImage, setCapturedImage] = useState(null);
  const [capturedBlob, setCapturedBlob] = useState(null);

  const streamRef = useRef(null);

  /**
   * REACTIVE STREAM BINDING:
   * Guarantees videoRef.current.srcObject = stream is assigned whenever video element or stream updates
   */
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().then(() => {
        console.log('[useCamera] VIDEO READY: Video element attached and playing stream.');
      }).catch((e) => {
        console.warn('[Camera Play Warning]:', e);
      });
    }
  }, [stream, cameraState]);

  /**
   * Stop camera media stream and reset tracks
   */
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try { track.stop(); } catch (e) {}
      });
      streamRef.current = null;
    }
    setStream(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setFlashOn(false);
    setIsTorchSupported(false);
    setCameraState('idle');
  }, []);

  /**
   * Enable & Request camera media stream
   */
  const enableCamera = useCallback(async () => {
    console.log('[useCamera] CAMERA INITIALIZATION STARTED');
    if (!('mediaDevices' in navigator) || !('getUserMedia' in navigator.mediaDevices)) {
      console.warn('[useCamera] CAMERA INITIALIZATION ERROR: mediaDevices unsupported');
      setCameraState('unsupported');
      setErrorMessage('Your device or browser does not support camera media stream APIs.');
      return;
    }

    setCameraState('permission_request');
    setErrorMessage('');
    console.log('[useCamera] CAMERA PERMISSION: Requesting getUserMedia with facingMode:', facingMode);

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          try { track.stop(); } catch (e) {}
        });
        streamRef.current = null;
      }

      setCameraState('loading');

      let mediaStream;
      try {
        const constraints = {
          video: {
            facingMode: facingMode ? { ideal: facingMode } : undefined,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        };
        mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (firstErr) {
        console.warn('[useCamera] Ideal constraints failed, falling back to default video:', firstErr.name);
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      console.log('[useCamera] CAMERA STREAM CREATED:', mediaStream.id, 'Active tracks:', mediaStream.getVideoTracks().length);
      streamRef.current = mediaStream;
      setStream(mediaStream);

      // Check hardware torch flash capability
      const videoTrack = mediaStream.getVideoTracks()[0];
      if (videoTrack && 'getCapabilities' in videoTrack) {
        try {
          const capabilities = videoTrack.getCapabilities();
          setIsTorchSupported(!!capabilities.torch);
        } catch (e) {
          setIsTorchSupported(false);
        }
      } else {
        setIsTorchSupported(false);
      }

      setCameraState('ready');

      // Bind to videoRef if mounted
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play().then(() => {
          console.log('[useCamera] VIDEO READY: immediate binding succeeded');
        }).catch(() => {});
      }
    } catch (err) {
      console.error('[useCamera] CAMERA INITIALIZATION ERROR:', err.name, err.message);

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraState('permission_denied');
        setErrorMessage('Camera access was denied. Please allow camera permissions in browser settings.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraState('unsupported');
        setErrorMessage('No camera hardware was detected on your device.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setCameraState('error');
        setErrorMessage('Camera hardware is currently in use by another application.');
      } else {
        setCameraState('error');
        setErrorMessage(err.message || 'Failed to initialize camera stream.');
      }
    }
  }, [facingMode, stream]);

  /**
   * Flip facing mode between rear ('environment') and front ('user')
   */
  const switchCamera = useCallback(() => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    setTimeout(() => {
      enableCamera();
    }, 50);
  }, [facingMode, enableCamera]);

  /**
   * Toggle hardware flash torch if supported by browser/device
   */
  const toggleTorch = useCallback(async () => {
    if (!stream || !isTorchSupported) return;
    const track = stream.getVideoTracks()[0];
    if (track && 'applyConstraints' in track) {
      try {
        const nextFlash = !flashOn;
        await track.applyConstraints({
          advanced: [{ torch: nextFlash }],
        });
        setFlashOn(nextFlash);
      } catch (e) {
        console.warn('Torch flash failed to apply:', e);
      }
    }
  }, [stream, isTorchSupported, flashOn]);

  /**
   * Capture still frame snapshot from live video element to Base64 and Blob
   */
  const captureFrame = useCallback(() => {
    if (!videoRef.current) return null;

    setShutterFlashing(true);
    setTimeout(() => setShutterFlashing(false), 250);

    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const base64DataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(base64DataUrl);
    // Keep camera active and ready for continuous accessibility use

    canvas.toBlob(
      (blob) => {
        setCapturedBlob(blob);
      },
      'image/jpeg',
      0.9
    );

    return base64DataUrl;
  }, []);

  /**
   * Handle uploading image file from gallery
   */
  const handleGalleryFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return false;

    const reader = new FileReader();
    reader.onload = (event) => {
      setCapturedImage(event.target.result);
      setCapturedBlob(file);
      setCameraState('captured');
    };
    reader.readAsDataURL(file);
    return true;
  }, []);

  /**
   * Retake photo and restart live preview
   */
  const retake = useCallback(() => {
    setCapturedImage(null);
    setCapturedBlob(null);
    if (stream) {
      setCameraState('ready');
    } else {
      enableCamera();
    }
  }, [stream, enableCamera]);

  /**
   * Delete captured image
   */
  const deleteImage = useCallback(() => {
    setCapturedImage(null);
    setCapturedBlob(null);
    if (stream) {
      setCameraState('ready');
    } else {
      setCameraState('idle');
    }
  }, [stream]);

  return {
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
  };
};

export default useCamera;
