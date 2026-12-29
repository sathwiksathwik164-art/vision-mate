/**
 * Unit tests for WakeWordService
 */
import { parseWakeWord, normalizeWakeText } from './src/services/wakeWordService.js';

const testCases = [
  // TRUE POSITIVES (MUST ACTIVATE)
  { input: 'Hey VisionMate', expectMatch: true, expectCommand: '' },
  { input: 'hey visionmate', expectMatch: true, expectCommand: '' },
  { input: 'Hey Vision Mate', expectMatch: true, expectCommand: '' },
  { input: 'Hi VisionMate', expectMatch: true, expectCommand: '' },
  { input: 'hi vision mate', expectMatch: true, expectCommand: '' },
  { input: 'Hey VisionMate what is in front of me?', expectMatch: true, expectCommand: 'what is in front of me' },
  { input: 'Hey VisionMate read this', expectMatch: true, expectCommand: 'read this' },
  { input: 'Hi VisionMate find my phone', expectMatch: true, expectCommand: 'find my phone' },
  { input: 'Um hey visionmate help', expectMatch: true, expectCommand: 'help' },
  { input: 'Hay VisionMate describe surroundings', expectMatch: true, expectCommand: 'describe surroundings' },
  { input: 'Hey Vision Made', expectMatch: true, expectCommand: '' },

  // FALSE POSITIVES (MUST NOT ACTIVATE)
  { input: 'VisionMate is a good project.', expectMatch: false },
  { input: 'Can you help me?', expectMatch: false },
  { input: 'I am talking to my friend.', expectMatch: false },
  { input: 'VisionMate', expectMatch: false },
  { input: 'I love VisionMate', expectMatch: false },
  { input: 'Tell VisionMate to stop', expectMatch: false },
  { input: 'Where is the vision mate app?', expectMatch: false },
  { input: 'Hello there friend', expectMatch: false },
  { input: 'What is in front of me', expectMatch: false },
];

console.log('Running WakeWordService Unit Tests...\n');
let passed = 0;
for (const tc of testCases) {
  const res = parseWakeWord(tc.input);
  const matchPass = res.matched === tc.expectMatch;
  const cmdPass = tc.expectCommand !== undefined ? res.residualCommand === tc.expectCommand : true;

  if (matchPass && cmdPass) {
    console.log(`[PASS] "${tc.input}" -> matched=${res.matched}, command="${res.residualCommand || ''}"`);
    passed++;
  } else {
    console.error(`[FAIL] "${tc.input}" -> expected matched=${tc.expectMatch}, got=${res.matched}, command="${res.residualCommand}"`);
  }
}

console.log(`\nTests finished: ${passed}/${testCases.length} passed.`);
if (passed === testCases.length) {
  console.log('ALL WAKE WORD MATCHER TESTS PASSED!');
} else {
  process.exit(1);
}
