// Comprehensive Voice Intent & Pipeline Test
import {
  cleanAndNormalizeTranscript,
  normalizeVoiceText,
  stripWakePhrase,
  stripFillerWords,
  extractSearchTarget,
  resolveVoiceCommand,
} from './src/utils/voiceCommandRouter.js';

console.log('======================================================================');
console.log('TEST SUITE: VISIONMATE VOICE COMMAND UNDERSTANDING & ROUTING');
console.log('======================================================================\n');

const testCases = [
  // 1. CAMERA_SCAN (Section 3)
  { input: "What’s in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "What's in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "What is in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "what is ahead of me", expectedIntent: "CAMERA_SCAN" },
  { input: "what can you see", expectedIntent: "CAMERA_SCAN" },
  { input: "what do you see", expectedIntent: "CAMERA_SCAN" },
  { input: "tell me what you see", expectedIntent: "CAMERA_SCAN" },
  { input: "describe what you see", expectedIntent: "CAMERA_SCAN" },
  { input: "describe this", expectedIntent: "CAMERA_SCAN" },
  { input: "describe what's around me", expectedIntent: "CAMERA_SCAN" },
  { input: "describe what is around me", expectedIntent: "CAMERA_SCAN" },
  { input: "what is around me", expectedIntent: "CAMERA_SCAN" },
  { input: "what is in front", expectedIntent: "CAMERA_SCAN" },
  { input: "look around", expectedIntent: "CAMERA_SCAN" },
  { input: "look at this", expectedIntent: "CAMERA_SCAN" },
  { input: "scan the room", expectedIntent: "CAMERA_SCAN" },
  { input: "tell me what is there", expectedIntent: "CAMERA_SCAN" },
  { input: "can you tell me what is in front of me", expectedIntent: "CAMERA_SCAN" },
  { input: "please tell me what you see", expectedIntent: "CAMERA_SCAN" },
  { input: "can you describe my surroundings", expectedIntent: "CAMERA_SCAN" },

  // 2. TARGET SEARCH (Section 4)
  { input: "find my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "where is my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "can you find my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "look for my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "search for my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "find the bottle", expectedIntent: "OBJECT_SEARCH", expectedTarget: "bottle" },
  { input: "where is the bottle", expectedIntent: "OBJECT_SEARCH", expectedTarget: "bottle" },
  { input: "look for a chair", expectedIntent: "OBJECT_SEARCH", expectedTarget: "chair" },
  { input: "find a person", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },
  { input: "is there a person", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },
  { input: "can you see a person", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },
  { input: "Can you please find my phone?", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },

  // 3. OCR / READ (Section 5)
  { input: "read this", expectedIntent: "OCR_READ" },
  { input: "read that", expectedIntent: "OCR_READ" },
  { input: "read the text", expectedIntent: "OCR_READ" },
  { input: "what does this say", expectedIntent: "OCR_READ" },
  { input: "what is written here", expectedIntent: "OCR_READ" },
  { input: "read this document", expectedIntent: "OCR_READ" },
  { input: "read the document", expectedIntent: "OCR_READ" },
  { input: "read this paper", expectedIntent: "OCR_READ" },
  { input: "read this medicine", expectedIntent: "OCR_READ" },
  { input: "read the label", expectedIntent: "OCR_READ" },
  { input: "read this prescription", expectedIntent: "OCR_READ" },
  { input: "tell me what this says", expectedIntent: "OCR_READ" },
  { input: "can you read this for me", expectedIntent: "OCR_READ" },

  // 4. STOP (Section 6)
  { input: "stop", expectedIntent: "STOP" },
  { input: "stop talking", expectedIntent: "STOP" },
  { input: "stop speaking", expectedIntent: "STOP" },
  { input: "be quiet", expectedIntent: "STOP" },
  { input: "silence", expectedIntent: "STOP" },
  { input: "quiet", expectedIntent: "STOP" },
  { input: "cancel", expectedIntent: "STOP" },
  { input: "never mind", expectedIntent: "STOP" },
  { input: "that's enough", expectedIntent: "STOP" },
  { input: "shut up", expectedIntent: "STOP" },

  // 5. REPEAT (Section 7)
  { input: "repeat", expectedIntent: "REPEAT" },
  { input: "say that again", expectedIntent: "REPEAT" },
  { input: "repeat that", expectedIntent: "REPEAT" },
  { input: "what did you say", expectedIntent: "REPEAT" },
  { input: "tell me again", expectedIntent: "REPEAT" },
  { input: "can you repeat that", expectedIntent: "REPEAT" },

  // 6. CAMERA OPEN (Section 8)
  { input: "open camera", expectedIntent: "OPEN_CAMERA" },
  { input: "turn on camera", expectedIntent: "OPEN_CAMERA" },
  { input: "start camera", expectedIntent: "OPEN_CAMERA" },
  { input: "camera", expectedIntent: "OPEN_CAMERA" },
  { input: "show camera", expectedIntent: "OPEN_CAMERA" },
  { input: "let me use the camera", expectedIntent: "OPEN_CAMERA" },
  { input: "I want to use the camera", expectedIntent: "OPEN_CAMERA" },
  { input: "activate camera", expectedIntent: "OPEN_CAMERA" },

  // 7. WAKE + COMMAND (Section 9)
  { input: "Hey VisionMate, what is in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "Hey Vision Mate, what do you see?", expectedIntent: "CAMERA_SCAN" },
  { input: "Hi VisionMate, find my phone.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "VisionMate, read this.", expectedIntent: "OCR_READ" },

  // 8. SCENE FOLLOW-UP (Section 12)
  { input: "What's on the left?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What is on the left?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What's on the right?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What is on the right?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What did you see?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "Tell me about the chair.", expectedIntent: "SCENE_FOLLOW_UP", expectedTarget: "chair" },
  { input: "Is there anything in front of me?", expectedIntent: "SCENE_FOLLOW_UP" },
];

let passCount = 0;
let failCount = 0;

for (const tc of testCases) {
  const res = resolveVoiceCommand(tc.input);
  const intentMatch = res.intent === tc.expectedIntent;
  const targetMatch = tc.expectedTarget ? res.target === tc.expectedTarget : true;

  if (intentMatch && targetMatch) {
    passCount++;
    console.log(`[PASS] "${tc.input}" -> ${res.intent}${res.target ? ` (target: ${res.target})` : ''}`);
  } else {
    failCount++;
    console.error(`[FAIL] "${tc.input}"`);
    console.error(`       Expected: intent=${tc.expectedIntent}, target=${tc.expectedTarget}`);
    console.error(`       Got:      intent=${res.intent}, target=${res.target}, normalized="${res.normalized}", command="${res.command}"`);
  }
}

console.log(`\nFinal Test Results: ${passCount} passed, ${failCount} failed out of ${testCases.length} test cases.`);
if (failCount > 0) process.exit(1);
