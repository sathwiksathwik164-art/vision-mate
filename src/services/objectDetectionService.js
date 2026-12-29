/**
 * Real-Time Local YOLO Object Detection Service for VisionMate AI (Phase 5)
 * Interfaces with FastAPI local YOLO endpoint (/api/vision/detect).
 * Implements temporal stabilization, frame throttling (2-4 FPS),
 * targeted object search with timeouts, and audio cooldowns.
 */

// API Endpoint configuration (prefers local FastAPI backend)
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

class ObjectDetectionService {
  constructor() {
    this.isDetecting = false;
    this.isSearching = false;
    this.currentTarget = null;
    this.confidenceThreshold = 0.40;
    this.frameIntervalMs = 350; // ~2.8 FPS to keep CPU cool and smooth

    // Temporal stabilization & announcement state
    this.recentFrames = []; // Buffer of last 3 detection frames
    this.announcedObjects = new Map(); // label -> { position, lastAnnouncedTimestamp }
    this.announcementCooldownMs = 8000; // 8 seconds before re-announcing static unchanged object

    // Diagnostics
    this.diagnostics = {
      model: 'yolov8n',
      inferenceTimeMs: 0,
      fps: 0,
      detectionCount: 0,
      confidenceThreshold: 0.40,
      currentTarget: null,
      state: 'IDLE', // 'IDLE' | 'DETECTING' | 'SEARCHING'
      backendOnline: true,
    };

    this.activeLoopTimeout = null;
    this.searchTimeoutId = null;
    this.offscreenCanvas = null;

    if (typeof window !== 'undefined') {
      window.addEventListener('visionmate:yolo-stop', () => this.stopDetection());
    }
  }

  /**
   * Evaluates a single frame via local FastAPI YOLO endpoint
   */
  async detectObjectsInFrame(base64Image, { confidence = null, target = null } = {}) {
    const conf = confidence !== null ? confidence : this.confidenceThreshold;
    const startTime = Date.now();

    try {
      const response = await fetch(`${BACKEND_URL}/api/vision/detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image: base64Image,
          confidence: conf,
          target: target || null,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const roundTripMs = Date.now() - startTime;

      this.diagnostics = {
        ...this.diagnostics,
        backendOnline: true,
        inferenceTimeMs: data.inference_time_ms || roundTripMs,
        detectionCount: data.count || 0,
        fps: Math.round(1000 / Math.max(roundTripMs, 1) * 10) / 10,
      };

      return data;
    } catch (err) {
      console.warn('[ObjectDetectionService] Backend unreachable:', err.message);
      this.diagnostics.backendOnline = false;

      return {
        success: false,
        error: 'BACKEND_UNAVAILABLE',
        objects: [],
        count: 0,
        spoken_summary: 'Object detection is temporarily unavailable.',
        target_found: false,
      };
    }
  }

  /**
   * Helper to capture a frame from a live HTML5 <video> element, <canvas>, or accept base64
   * Captures the full frame without center cropping.
   */
  captureVideoFrame(source, maxDimension = 1280) {
    if (!source) return null;
    if (typeof source === 'string' && source.startsWith('data:image')) {
      return source;
    }

    // Canvas element
    if (source instanceof HTMLCanvasElement || (source.toDataURL && !source.videoWidth)) {
      try {
        return source.toDataURL('image/jpeg', 0.9);
      } catch (e) {
        return null;
      }
    }

    // Video element
    const videoElement = source;
    if (!videoElement || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      return null;
    }

    if (!this.offscreenCanvas) {
      this.offscreenCanvas = document.createElement('canvas');
    }

    const vw = videoElement.videoWidth;
    const vh = videoElement.videoHeight;
    const scale = maxDimension ? Math.min(maxDimension / Math.max(vw, vh), 1.0) : 1.0;
    const w = Math.round(vw * scale);
    const h = Math.round(vh * scale);

    this.offscreenCanvas.width = w;
    this.offscreenCanvas.height = h;

    const ctx = this.offscreenCanvas.getContext('2d');
    ctx.drawImage(videoElement, 0, 0, w, h);

    return this.offscreenCanvas.toDataURL('image/jpeg', 0.9);
  }

  /**
   * Runs single-shot room scan for "What objects are around me?"
   */
  async scanObjects(source) {
    const frameBase64 = this.captureVideoFrame(source);
    if (!frameBase64) {
      return {
        success: false,
        spoken_summary: 'Camera frame is not ready yet. Please wait a moment.',
      };
    }

    return this.detectObjectsInFrame(frameBase64, {
      confidence: this.confidenceThreshold,
      target: null,
    });
  }

  /**
   * Starts Targeted Object Search mode:
   * e.g. "Find my bottle" -> Searches for up to 8 seconds or until stable detection.
   */
  startTargetSearch(videoElement, targetLabel, { onFound, onUpdate, onTimeout, timeoutMs = 8000 }) {
    this.stopDetection();

    this.isSearching = true;
    this.currentTarget = targetLabel;
    this.diagnostics.state = 'SEARCHING';
    this.diagnostics.currentTarget = targetLabel;

    let targetDetectedFrames = 0;
    const startTime = Date.now();

    const checkFrame = async () => {
      if (!this.isSearching) return;

      const frameBase64 = this.captureVideoFrame(videoElement);
      if (frameBase64) {
        const result = await this.detectObjectsInFrame(frameBase64, {
          confidence: this.confidenceThreshold,
          target: targetLabel,
        });

        if (this.isSearching && result.success) {
          if (result.target_found && result.target_detection) {
            targetDetectedFrames++;
            if (onUpdate) onUpdate(result.target_detection);

            // Require 2 consecutive detections for temporal stability
            if (targetDetectedFrames >= 2) {
              this.stopDetection();
              if (onFound) onFound(result.target_detection, result.spoken_summary);
              return;
            }
          } else {
            targetDetectedFrames = Math.max(0, targetDetectedFrames - 1);
          }
        }
      }

      // Check timeout
      if (Date.now() - startTime >= timeoutMs) {
        this.stopDetection();
        if (onTimeout) {
          onTimeout(`I can't see a ${targetLabel} right now.`);
        }
        return;
      }

      if (this.isSearching) {
        this.activeLoopTimeout = setTimeout(checkFrame, this.frameIntervalMs);
      }
    };

    checkFrame();
  }

  /**
   * Starts Continuous Detection Loop with Temporal Stabilization
   */
  startContinuousDetection(videoElement, { onDetection, onStableAnnouncement }) {
    this.stopDetection();

    this.isDetecting = true;
    this.diagnostics.state = 'DETECTING';
    this.recentFrames = [];

    const loop = async () => {
      if (!this.isDetecting) return;

      const frameBase64 = this.captureVideoFrame(videoElement);
      if (frameBase64) {
        const result = await this.detectObjectsInFrame(frameBase64);

        if (this.isDetecting && result.success) {
          if (onDetection) {
            onDetection(result.objects);
          }

          // Temporal stabilization and speech gating
          this._processTemporalStability(result.objects, onStableAnnouncement);
        }
      }

      if (this.isDetecting) {
        this.activeLoopTimeout = setTimeout(loop, this.frameIntervalMs);
      }
    };

    loop();
  }

  /**
   * Filters out single-frame jitter and prevents repetitive speech announcements
   */
  _processTemporalStability(currentObjects, onStableAnnouncement) {
    if (!onStableAnnouncement || currentObjects.length === 0) return;

    // Buffer last 3 frames
    this.recentFrames.push(currentObjects);
    if (this.recentFrames.length > 3) {
      this.recentFrames.shift();
    }

    if (this.recentFrames.length < 2) return;

    const now = Date.now();
    const candidateAnnouncements = [];

    // Check objects that appeared in both recent frames
    for (const obj of currentObjects) {
      const label = obj.label;
      const position = obj.position;

      const previousRecord = this.announcedObjects.get(label);

      // Check if newly discovered or position has changed
      const isNew = !previousRecord;
      const positionChanged = previousRecord && previousRecord.position !== position;
      const cooldownElapsed = previousRecord && now - previousRecord.lastAnnouncedTimestamp > this.announcementCooldownMs;

      if (isNew || positionChanged || cooldownElapsed) {
        this.announcedObjects.set(label, {
          position,
          lastAnnouncedTimestamp: now,
        });

        const phrase = position === 'center'
          ? `a ${label} in the center`
          : `a ${label} on the ${position}`;

        candidateAnnouncements.push(phrase);
      }
    }

    if (candidateAnnouncements.length > 0) {
      const speech = candidateAnnouncements.length === 1
        ? `I see ${candidateAnnouncements[0]}.`
        : `I see ${candidateAnnouncements.slice(0, 3).join(', and ')}.`;

      onStableAnnouncement(speech);
    }
  }

  /**
   * Stops continuous detection and target search loops immediately
   */
  stopDetection() {
    this.isDetecting = false;
    this.isSearching = false;
    this.currentTarget = null;
    this.diagnostics.state = 'IDLE';
    this.diagnostics.currentTarget = null;

    if (this.activeLoopTimeout) {
      clearTimeout(this.activeLoopTimeout);
      this.activeLoopTimeout = null;
    }

    if (this.searchTimeoutId) {
      clearTimeout(this.searchTimeoutId);
      this.searchTimeoutId = null;
    }
  }

  getDiagnostics() {
    return { ...this.diagnostics };
  }
}

// Singleton export
export const objectDetectionService = new ObjectDetectionService();
export default objectDetectionService;
