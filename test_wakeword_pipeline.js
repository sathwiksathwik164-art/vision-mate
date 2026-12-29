/**
 * Integrated VoiceCoordinator + WakeWord Pipeline Simulation Test
 * Simulates complete hands-free "Hey VisionMate" -> "Yes, how can I help?" -> command -> conversational loop -> Stop -> re-wake cycle.
 */
import { parseWakeWord, normalizeWakeText, WAKE_WORD_STATES } from './src/services/wakeWordService.js';

class MockVoiceCoordinatorPipeline {
  constructor() {
    this.voiceState = 'IDLE';
    this.wakeWordState = WAKE_WORD_STATES.OFF;
    this.isConversationActive = false;
    this.lastSpokenText = null;
    this.history = [];
    this.currentRoute = '/';
  }

  log(event, details) {
    this.history.push({ event, details, state: this.voiceState, wake: this.wakeWordState });
    console.log(`[PIPELINE] ${event}: ${details} (Voice: ${this.voiceState}, Wake: ${this.wakeWordState}, Conv: ${this.isConversationActive})`);
  }

  // 1. Initial activation: user grants mic permission / enables wake word
  initializeWakeWord() {
    this.wakeWordState = WAKE_WORD_STATES.INITIALIZING;
    this.log('INIT_WAKE', 'Microphone granted. Earcon playWakeReady().');
    this.speak('Wake word ready. Say, Hey VisionMate.', false, () => {
      this.wakeWordState = WAKE_WORD_STATES.LISTENING;
      this.voiceState = 'IDLE';
      this.log('WAKE_STANDBY', 'Ready and passively listening for "Hey VisionMate"');
    });
  }

  speak(text, resumeConversation = true, onEnd = null) {
    this.voiceState = 'SPEAKING';
    this.lastSpokenText = text;
    this.log('SPEAK', `"${text}"`);
    // Simulate speech playback completion
    setTimeout(() => {
      this.log('SPEECH_END', `Finished speaking "${text.substring(0, 30)}..."`);
      if (this.isConversationActive && resumeConversation) {
        this.voiceState = 'LISTENING';
        this.log('RESUME_LISTENING', 'Mic open for next command');
      } else {
        this.voiceState = 'IDLE';
        if (this.wakeWordState !== WAKE_WORD_STATES.OFF) {
          this.wakeWordState = WAKE_WORD_STATES.LISTENING;
          this.log('WAKE_STANDBY', 'Passive wake word listening resumed');
        }
      }
      if (onEnd) onEnd();
    }, 10);
  }

  stopAssistant() {
    this.isConversationActive = false;
    this.voiceState = 'IDLE';
    this.wakeWordState = WAKE_WORD_STATES.LISTENING;
    this.log('STOP', 'Active conversation halted. Standing by for "Hey VisionMate"');
  }

  // Incoming speech from Web Speech API
  onSpeechInput(rawTranscript) {
    this.log('INCOMING_TRANSCRIPT', `"${rawTranscript}"`);

    // Self-hearing / speaking protection
    if (this.voiceState === 'SPEAKING') {
      this.log('DISCARD_SELF_HEARING', 'Ignoring audio while assistant is speaking');
      return;
    }

    // Active conversation mode
    if (this.isConversationActive) {
      const parsed = parseWakeWord(rawTranscript);
      const cmd = parsed.matched && parsed.residualCommand ? parsed.residualCommand : normalizeWakeText(rawTranscript);
      this.executeCommand(cmd);
      return;
    }

    // Passive wake word standby mode
    if (this.wakeWordState === WAKE_WORD_STATES.LISTENING) {
      const wakeCheck = parseWakeWord(rawTranscript);
      if (!wakeCheck.matched) {
        this.log('IGNORED_FALSE_ACTIVATION', `Ignored unrelated ambient speech: "${rawTranscript}"`);
        return;
      }

      // "Hey VisionMate" detected!
      this.wakeWordState = WAKE_WORD_STATES.DETECTED;
      this.log('WAKE_DETECTED', `Wake phrase: "${wakeCheck.wakePhrase}"`);

      if (wakeCheck.residualCommand) {
        this.isConversationActive = true;
        this.executeCommand(wakeCheck.residualCommand);
      } else {
        // Wake greeting
        this.speak('Yes, how can I help?', true, () => {
          this.isConversationActive = true;
          this.voiceState = 'LISTENING';
          this.log('AWAITING_COMMAND', 'Listening for user command');
        });
      }
    }
  }

  executeCommand(cleanCmd) {
    this.voiceState = 'PROCESSING';
    this.log('EXECUTE_COMMAND', `Processing "${cleanCmd}"`);

    if (cleanCmd === 'stop' || cleanCmd.includes('stop')) {
      this.stopAssistant();
      return;
    }

    if (cleanCmd.includes('what is in front of me') || cleanCmd.includes('describe surroundings')) {
      this.currentRoute = '/camera';
      this.speak('Opening camera to describe what is in front of you.', true);
      return;
    }

    if (cleanCmd.includes('read this') || cleanCmd.includes('read document')) {
      this.currentRoute = '/ocr';
      this.speak('Opening Document OCR Reader.', true);
      return;
    }

    if (cleanCmd.includes('find my') || cleanCmd.includes('where is my')) {
      this.currentRoute = '/memory';
      this.speak('Checking Smart Memory for your item.', true);
      return;
    }

    if (cleanCmd === 'help') {
      this.speak('I am VisionMate. You can ask me to describe what is in front of you, read printed text, find lost items, or trigger emergency assistance.', true);
      return;
    }

    if (cleanCmd.includes('emergency') || cleanCmd === 'sos') {
      this.currentRoute = '/emergency';
      this.speak('Emergency assistance opened.', false);
      return;
    }

    // Fallback
    this.speak("I didn't understand that. Please try again.", true);
  }
}

async function runPipelineTest() {
  console.log('=== VISIONMATE PHASE 3 WAKE-WORD PIPELINE INTEGRATION TEST ===\n');
  const app = new MockVoiceCoordinatorPipeline();

  // Step 1: User initializes wake word
  app.initializeWakeWord();
  await new Promise((r) => setTimeout(r, 50));

  // Step 2: False activations (MUST BE SILENTLY IGNORED)
  console.log('\n--- TESTING FALSE ACTIVATIONS ---');
  app.onSpeechInput('VisionMate is a good project.');
  app.onSpeechInput('Can you help me?');
  app.onSpeechInput('I am talking to my friend.');
  if (app.voiceState !== 'IDLE' || app.wakeWordState !== WAKE_WORD_STATES.LISTENING) {
    throw new Error('FAILED: False activation triggered assistant!');
  }
  console.log('[SUCCESS] All 3 false activations safely rejected with 0 interruptions.');

  // Step 3: User says "Hey VisionMate"
  console.log('\n--- TESTING WAKE ACTIVATION ---');
  app.onSpeechInput('Hey VisionMate');
  await new Promise((r) => setTimeout(r, 50));
  if (app.lastSpokenText !== 'Yes, how can I help?' || app.voiceState !== 'LISTENING') {
    throw new Error(`FAILED: Expected "Yes, how can I help?" and LISTENING state, got ${app.lastSpokenText}, ${app.voiceState}`);
  }
  console.log('[SUCCESS] "Hey VisionMate" triggered "Yes, how can I help?" and entered LISTENING state.');

  // Step 4: User says command "What is in front of me?"
  console.log('\n--- TESTING COMMAND EXECUTION ---');
  app.onSpeechInput('What is in front of me?');
  await new Promise((r) => setTimeout(r, 50));
  if (app.currentRoute !== '/camera' || !app.lastSpokenText.includes('Opening camera')) {
    throw new Error('FAILED: Camera command failed');
  }
  console.log('[SUCCESS] "What is in front of me?" routed to Camera Scanner.');

  // Step 5: Continuous conversation - user says "Read this"
  console.log('\n--- TESTING CONTINUOUS CONVERSATION ---');
  app.onSpeechInput('Read this');
  await new Promise((r) => setTimeout(r, 50));
  if (app.currentRoute !== '/ocr' || !app.lastSpokenText.includes('OCR')) {
    throw new Error('FAILED: OCR command failed');
  }
  console.log('[SUCCESS] Continuous conversation: "Read this" routed to OCR reader.');

  // Step 6: User says "Stop"
  console.log('\n--- TESTING STOP & RETURN TO WAKE STANDBY ---');
  app.onSpeechInput('Stop');
  await new Promise((r) => setTimeout(r, 50));
  if (app.isConversationActive !== false || app.wakeWordState !== WAKE_WORD_STATES.LISTENING) {
    throw new Error('FAILED: Stop command did not return to wake standby');
  }
  console.log('[SUCCESS] "Stop" halted conversation and returned to hands-free wake standby.');

  // Step 7: Hands-free re-activation after "Stop" without touching button
  console.log('\n--- TESTING RE-WAKE AFTER STOP (HANDS-FREE) ---');
  app.onSpeechInput('Hey VisionMate find my phone');
  await new Promise((r) => setTimeout(r, 50));
  if (app.currentRoute !== '/memory' || !app.lastSpokenText.includes('Memory')) {
    throw new Error('FAILED: Compound re-wake failed');
  }
  console.log('[SUCCESS] Hands-free compound re-wake ("Hey VisionMate find my phone") succeeded.');

  console.log('\n======================================================');
  console.log('ALL PHASE 3 WAKE-WORD INTEGRATION TESTS PASSED 100%!');
  console.log('======================================================');
}

runPipelineTest().catch((e) => {
  console.error(e);
  process.exit(1);
});
