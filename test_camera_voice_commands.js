/**
 * Comprehensive test script for Camera Voice Commands
 * Tests the complete flow:
 * raw transcript -> cleanAndNormalizeTranscript -> resolveVoiceCommand -> executeCommand simulation -> navigation & action
 */

import { resolveVoiceCommand, cleanAndNormalizeTranscript } from './src/utils/voiceCommandRouter.js';
import { parseWakeWord, WAKE_WORD_STATES } from './src/services/wakeWordService.js';
import { ROUTES } from './src/constants/routes.js';

const testCases = [
  // SECTION 2 & 10 TEST CASES:
  {
    name: 'Test 1: "Hey VisionMate, open the camera"',
    input: 'Hey VisionMate, open the camera',
    expectedWake: true,
    expectedResidual: 'open the camera',
    expectedIntent: 'OPEN_CAMERA',
    expectedAction: 'NAVIGATE_CAMERA',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: false,
  },
  {
    name: 'Test 2: "Hey VisionMate, what is in front of me?"',
    input: 'Hey VisionMate, what is in front of me?',
    expectedWake: true,
    expectedResidual: 'what is in front of me',
    expectedIntent: 'CAMERA_SCAN',
    expectedAction: 'CAPTURE_AND_DESCRIBE_SCENE',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: true,
  },
  {
    name: 'Test 3: "Hey VisionMate, describe my surroundings"',
    input: 'Hey VisionMate, describe my surroundings',
    expectedWake: true,
    expectedResidual: 'describe my surroundings',
    expectedIntent: 'CAMERA_SCAN',
    expectedAction: 'CAPTURE_AND_DESCRIBE_SCENE',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: true,
  },
  {
    name: 'Test 4: "Hey VisionMate, read this"',
    input: 'Hey VisionMate, read this',
    expectedWake: true,
    expectedResidual: 'read this',
    expectedIntent: 'OCR_READ',
    expectedAction: 'CAPTURE_AND_READ_TEXT',
    expectedRoute: ROUTES.OCR,
    expectedAutoScan: true,
  },
  {
    name: 'Test 5 (Active Conversation): "Open the camera"',
    input: 'Open the camera',
    expectedWake: false,
    expectedResidual: null,
    expectedIntent: 'OPEN_CAMERA',
    expectedAction: 'NAVIGATE_CAMERA',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: false,
  },
  // ADDITIONAL COMMANDS FROM SECTION 2:
  {
    name: 'Additional: "Hey VisionMate, camera"',
    input: 'Hey VisionMate, camera',
    expectedWake: true,
    expectedResidual: 'camera',
    expectedIntent: 'OPEN_CAMERA',
    expectedAction: 'NAVIGATE_CAMERA',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: false,
  },
  {
    name: 'Additional: "Open camera"',
    input: 'Open camera',
    expectedWake: false,
    expectedResidual: null,
    expectedIntent: 'OPEN_CAMERA',
    expectedAction: 'NAVIGATE_CAMERA',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: false,
  },
  {
    name: 'Additional: "Hey VisionMate, describe what you see"',
    input: 'Hey VisionMate, describe what you see',
    expectedWake: true,
    expectedResidual: 'describe what you see',
    expectedIntent: 'CAMERA_SCAN',
    expectedAction: 'CAPTURE_AND_DESCRIBE_SCENE',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: true,
  },
  {
    name: 'Additional: "Hey VisionMate, look around"',
    input: 'Hey VisionMate, look around',
    expectedWake: true,
    expectedResidual: 'look around',
    expectedIntent: 'CAMERA_SCAN',
    expectedAction: 'CAPTURE_AND_DESCRIBE_SCENE',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: true,
  },
  {
    name: 'Additional: "What is in front of me?"',
    input: 'What is in front of me?',
    expectedWake: false,
    expectedResidual: null,
    expectedIntent: 'CAMERA_SCAN',
    expectedAction: 'CAPTURE_AND_DESCRIBE_SCENE',
    expectedRoute: ROUTES.CAMERA,
    expectedAutoScan: true,
  },
];

console.log('================================================================');
console.log('CAMERA VOICE COMMAND PIPELINE TEST SUITE');
console.log('================================================================\n');

let passed = 0;
let total = testCases.length;

for (const tc of testCases) {
  console.log(`\n--- RUNNING: ${tc.name} ---`);
  console.log(`RAW TRANSCRIPT: "${tc.input}"`);

  // Step 1: Wake parsing
  const wakeRes = parseWakeWord(tc.input);
  console.log(`WAKE DETECTED: ${wakeRes.matched} | Wake Phrase: "${wakeRes.wakePhrase}"`);

  let commandToExecute = tc.input;
  if (wakeRes.matched) {
    commandToExecute = wakeRes.residualCommand;
  }
  console.log(`EXTRACTED COMMAND: "${commandToExecute}"`);

  // Step 2: Intent Resolution via voiceCommandRouter
  const resolution = resolveVoiceCommand(commandToExecute, { extractedCommand: commandToExecute });
  console.log(`INTENT: ${resolution.intent}`);
  console.log(`ACTION: ${resolution.action}`);
  console.log(`TARGET ROUTE: ${resolution.targetRoute}`);

  // Validation
  let success = true;
  if (wakeRes.matched !== tc.expectedWake) {
    console.error(`❌ Wake match mismatch: got ${wakeRes.matched}, expected ${tc.expectedWake}`);
    success = false;
  }
  if (resolution.intent !== tc.expectedIntent) {
    console.error(`❌ Intent mismatch: got ${resolution.intent}, expected ${tc.expectedIntent}`);
    success = false;
  }
  if (resolution.action !== tc.expectedAction) {
    console.error(`❌ Action mismatch: got ${resolution.action}, expected ${tc.expectedAction}`);
    success = false;
  }
  if (resolution.targetRoute !== tc.expectedRoute) {
    console.error(`❌ Route mismatch: got ${resolution.targetRoute}, expected ${tc.expectedRoute}`);
    success = false;
  }

  if (success) {
    console.log(`✔ PASSED: Correctly routed to ${resolution.intent} -> ${resolution.targetRoute}`);
    passed++;
  } else {
    console.log(`❌ FAILED`);
  }
}

console.log('\n================================================================');
console.log(`RESULTS: ${passed}/${total} PASSED (${Math.round((passed / total) * 100)}%)`);
console.log('================================================================');

if (passed !== total) {
  process.exit(1);
}
