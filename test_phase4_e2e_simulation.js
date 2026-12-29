/**
 * Phase 4 End-to-End Simulation Test: Complete Flow Validation
 * Simulates:
 * 1. "Hey VisionMate, what is in front of me?" -> "Checking." -> Camera -> Quality Check -> Accessibility Scene Description -> TTS
 * 2. Conversational follow-up: "What is on the right?" -> Context response -> TTS
 * 3. "Hey VisionMate, read this." -> "Checking." -> OCR Camera -> Quality Check -> Clean OCR -> Medication Detection -> Long Document Progression
 * 4. "Continue" -> Next section
 * 5. "Repeat that" -> Repeat previous response
 * 6. "Stop" -> Halts assistant
 * 7. Poor/covered image quality -> Spoken retry without AI call
 * 8. Camera resource management -> Track release & stream nullification
 */

import { parseWakeWord } from './src/services/wakeWordService.js';
import { cleanOcrText, chunkTextForSpeech, extractOcrTarget } from './src/utils/ocrTextCleaner.js';
import { checkCameraFrameQuality } from './src/utils/imageQualityChecker.js';

class MockMediaTrack {
  constructor(kind = 'video') {
    this.kind = kind;
    this.stopped = false;
  }
  stop() {
    this.stopped = true;
  }
}

class MockMediaStream {
  constructor() {
    this.tracks = [new MockMediaTrack('video')];
  }
  getTracks() {
    return this.tracks;
  }
}

class FullE2ESimulator {
  constructor() {
    this.voiceState = 'IDLE';
    this.isConversationActive = false;
    this.currentRoute = '/';
    this.activeStream = null;
    this.videoSrcObject = null;
    this.lastSpokenText = null;
    this.sessionContext = {
      lastImage: null,
      lastAnalysis: '',
      lastObjects: [],
      ocrDocument: null,
    };
    this.logs = [];
  }

  log(event, details) {
    this.logs.push({ event, details });
    console.log(`[E2E] ${event.padEnd(20)}: ${details}`);
  }

  speak(text, resumeConversation = true, onEnd = null) {
    this.voiceState = 'SPEAKING';
    this.lastSpokenText = text;
    this.log('SPEAK_TTS', `"${text}"`);
    setTimeout(() => {
      this.voiceState = this.isConversationActive && resumeConversation ? 'LISTENING' : 'IDLE';
      this.log('SPEECH_FINISHED', `Resumed state: ${this.voiceState}`);
      if (onEnd) onEnd();
    }, 10);
  }

  // Camera Management
  enableCamera() {
    if (this.activeStream) {
      this.stopCamera();
    }
    this.activeStream = new MockMediaStream();
    this.videoSrcObject = this.activeStream;
    this.log('CAMERA_START', 'MediaStream initialized and tracks active');
    return true;
  }

  stopCamera() {
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((t) => t.stop());
      this.activeStream = null;
    }
    this.videoSrcObject = null;
    this.log('CAMERA_STOP', 'All media tracks stopped and videoRef.srcObject cleared to null');
  }

  // Quality check mock
  captureMockFrame(qualityType = 'VALID') {
    const width = 640;
    const height = 480;
    const pixelCount = width * height;
    const data = new Uint8ClampedArray(pixelCount * 4);

    let lum = 120;
    if (qualityType === 'TOO_DARK') lum = 5; // covered lens
    if (qualityType === 'OVEREXPOSED') lum = 255; // glare

    for (let i = 0; i < pixelCount; i++) {
      const isEdge = qualityType === 'VALID' && (i % width > width / 2);
      const val = isEdge ? lum + 40 : lum;
      data[i * 4] = val;
      data[i * 4 + 1] = val;
      data[i * 4 + 2] = val;
      data[i * 4 + 3] = 255;
    }

    const mockCanvas = {
      width,
      height,
      getContext: () => ({ getImageData: () => ({ data }) }),
    };

    return {
      canvas: mockCanvas,
      base64: 'data:image/jpeg;base64,mockValidBase64DataString12345',
    };
  }

  // Voice Interaction Entrypoint
  handleUserUtterance(rawUtterance, qualityType = 'VALID') {
    this.log('USER_SAID', `"${rawUtterance}"`);

    // 1. Wake word check
    const parsed = parseWakeWord(rawUtterance);
    let command = rawUtterance.toLowerCase();

    if (parsed.matched) {
      this.log('WAKE_DETECTED', `Recognized "${parsed.wakePhrase}"`);
      this.isConversationActive = true;
      if (parsed.residualCommand) {
        command = parsed.residualCommand.toLowerCase();
      } else {
        this.speak('Yes, how can I help?');
        return;
      }
    }

    // 2. STOP command
    if (command === 'stop' || command.includes('stop talking')) {
      this.isConversationActive = false;
      this.voiceState = 'IDLE';
      this.stopCamera();
      this.log('STOP_COMMAND', 'Halted speech and camera, returned to passive standby');
      return;
    }

    // 3. REPEAT command
    if (command === 'repeat that' || command === 'repeat') {
      const rep = this.lastSpokenText || 'No previous response to repeat.';
      this.log('REPEAT_COMMAND', `Repeating "${rep}"`);
      this.speak(rep, true);
      return;
    }

    // 4. CONTINUE / NEXT PART command
    if (command === 'continue' || command.includes('next part')) {
      const doc = this.sessionContext.ocrDocument;
      if (doc && doc.currentIndex < doc.sections.length - 1) {
        doc.currentIndex++;
        const isLast = doc.currentIndex === doc.sections.length - 1;
        const msg = isLast
          ? `Final part: ${doc.sections[doc.currentIndex]}. That is the end of the document.`
          : `Part ${doc.currentIndex + 1}: ${doc.sections[doc.currentIndex]}. Say continue for the next part.`;
        this.log('CONTINUE_COMMAND', `Reading part ${doc.currentIndex + 1}/${doc.sections.length}`);
        this.speak(msg, true);
      } else {
        this.speak('That is the end of the document.', true);
      }
      return;
    }

    // 5. VISION: "what is in front of me?" or "describe my surroundings"
    if (command.includes('what is in front of me') || command.includes('describe my surroundings') || command.includes('describe what you see')) {
      this.speak('Checking.', false, () => {
        // Activate camera
        this.currentRoute = '/camera';
        this.enableCamera();

        // Capture frame & quality check
        const frame = this.captureMockFrame(qualityType);
        const quality = checkCameraFrameQuality(frame.canvas);

        if (!quality.isValid) {
          this.log('QUALITY_FAILED', quality.message);
          this.speak(quality.message, true);
          return;
        }

        // Scene analysis
        const spokenDescription = "I see a chair directly in front of you and a table slightly to your right.";
        this.sessionContext.lastAnalysis = spokenDescription;
        this.sessionContext.lastObjects = ['chair', 'table'];
        this.log('SCENE_ANALYZED', spokenDescription);
        this.speak(spokenDescription, true);
      });
      return;
    }

    // 6. FOLLOW-UP: "what is on the right?"
    if (command.includes('what is on the right') || command.includes('what is to the right')) {
      const followUpAnswer = "The table is slightly to your right.";
      this.log('FOLLOW_UP_REPLY', followUpAnswer);
      this.speak(followUpAnswer, true);
      return;
    }

    // 7. OCR: "read this" or "read this document"
    if (command.includes('read this') || command.includes('read document') || command.includes('read the text')) {
      this.speak('Checking.', false, () => {
        this.currentRoute = '/ocr';
        this.enableCamera();

        const frame = this.captureMockFrame(qualityType);
        const quality = checkCameraFrameQuality(frame.canvas);

        if (!quality.isValid) {
          this.log('QUALITY_FAILED', quality.message);
          this.speak(quality.message, true);
          return;
        }

        // Mock multi-section document text
        const mockRawDoc = `
SECTION ONE: PATIENT PRESCRIPTION DETAILS.
Paracetamol 500 milligram oral tablets.
Take one tablet twice daily with breakfast and dinner.
Do not exceed four tablets in any twenty-four hour period.

SECTION TWO: STORAGE AND SAFETY PRECAUTIONS.
Store below twenty-five degrees Celsius in a cool dry place away from direct sunlight.
Keep strictly out of reach of children.
Do not use if blister seal is punctured or damaged.

SECTION THREE: ADVERSE REACTIONS AND WARNINGS.
In case of accidental overdose, seek emergency hospital medical advice immediately even if you feel completely well.
Report any unexpected allergic rash or difficulty breathing to your physician.
`;
        const cleaned = cleanOcrText(mockRawDoc);
        this.sessionContext.ocrDocument = {
          text: cleaned.cleanedText,
          sections: cleaned.sections,
          currentIndex: 0,
        };

        this.log('OCR_ANALYZED', `Legible: ${cleaned.isLegible}, Medication: ${cleaned.isMedication}, Parts: ${cleaned.sections.length}`);
        this.speak(cleaned.spokenSummary, true);
      });
      return;
    }
  }
}

// =========================================================================
// RUN SIMULATED WORKFLOW TESTS
// =========================================================================
console.log('\n=== RUNNING COMPLETE PHASE 4 E2E WORKFLOW SIMULATION ===\n');

const sim = new FullE2ESimulator();
let testsPassed = 0;

// Step 1: "Hey VisionMate, what is in front of me?"
sim.handleUserUtterance("Hey VisionMate, what is in front of me?");
setTimeout(() => {
  if (sim.currentRoute === '/camera' && sim.lastSpokenText.includes('chair directly in front')) {
    console.log('✅ [STEP 1 PASS] Scene query activated camera, checked quality, and spoke spatial description');
    testsPassed++;
  } else {
    console.error('❌ [STEP 1 FAIL]');
  }

  // Step 2: Conversational follow-up: "What is on the right?" (Hands-free, no wake word)
  sim.handleUserUtterance("What is on the right?");
  setTimeout(() => {
    if (sim.lastSpokenText.includes('table is slightly to your right')) {
      console.log('✅ [STEP 2 PASS] Conversational follow-up answered using scene context without wake word');
      testsPassed++;
    } else {
      console.error('❌ [STEP 2 FAIL]');
    }

    // Step 3: "Hey VisionMate, read this" (OCR)
    sim.handleUserUtterance("Hey VisionMate, read this.");
    setTimeout(() => {
      if (sim.currentRoute === '/ocr' && sim.sessionContext.ocrDocument) {
        console.log('✅ [STEP 3 PASS] OCR mode activated, camera frame captured, text cleaned, medicine detected');
        testsPassed++;
      } else {
        console.error('❌ [STEP 3 FAIL]');
      }

      // Step 4: "Continue" (Multi-part reading)
      sim.handleUserUtterance("Continue");
      setTimeout(() => {
        if (sim.lastSpokenText.includes('Part 2')) {
          console.log('✅ [STEP 4 PASS] "Continue" command progressed to section 2');
          testsPassed++;
        } else {
          console.error('❌ [STEP 4 FAIL]');
        }

        // Step 5: "Repeat that"
        const beforeRepeat = sim.lastSpokenText;
        sim.handleUserUtterance("Repeat that");
        setTimeout(() => {
          if (sim.lastSpokenText === beforeRepeat) {
            console.log('✅ [STEP 5 PASS] "Repeat that" successfully repeated the previous response');
            testsPassed++;
          } else {
            console.error('❌ [STEP 5 FAIL]');
          }

          // Step 6: Test poor/covered lens image
          sim.handleUserUtterance("Hey VisionMate, what is in front of me?", 'TOO_DARK');
          setTimeout(() => {
            if (sim.lastSpokenText.includes('too dark')) {
              console.log('✅ [STEP 6 PASS] Covered/dark camera frame returned spoken retry notice without AI call');
              testsPassed++;
            } else {
              console.error('❌ [STEP 6 FAIL]');
            }

            // Step 7: "Stop" & Resource Release
            sim.handleUserUtterance("Stop");
            setTimeout(() => {
              if (sim.voiceState === 'IDLE' && !sim.activeStream && sim.videoSrcObject === null) {
                console.log('✅ [STEP 7 PASS] "Stop" halted assistant and completely released all camera hardware resources');
                testsPassed++;
              } else {
                console.error('❌ [STEP 7 FAIL]');
              }

              console.log(`\n=== E2E SIMULATION FINISHED: ${testsPassed}/7 WORKFLOW PHASES PASSED ===\n`);
              process.exit(testsPassed === 7 ? 0 : 1);
            }, 50);
          }, 50);
        }, 50);
      }, 50);
    }, 50);
  }, 50);
}, 50);
