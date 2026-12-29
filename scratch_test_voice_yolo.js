import { resolveVoiceCommand } from './src/utils/voiceCommandRouter.js';

const testCases = [
  { input: "scan objects", expectedIntent: "YOLO_SCAN", expectedAction: "SCAN_OBJECTS_YOLO" },
  { input: "what objects are around me", expectedIntent: "YOLO_SCAN", expectedAction: "SCAN_OBJECTS_YOLO" },
  { input: "detect objects", expectedIntent: "YOLO_SCAN", expectedAction: "SCAN_OBJECTS_YOLO" },
  { input: "object detection", expectedIntent: "YOLO_SCAN", expectedAction: "SCAN_OBJECTS_YOLO" },
  { input: "find my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "where is the bottle", expectedIntent: "OBJECT_SEARCH", expectedTarget: "bottle" },
  { input: "where is my phone", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "is there a chair", expectedIntent: "OBJECT_SEARCH", expectedTarget: "chair" },
  { input: "find a person", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },
  { input: "what do you see", expectedIntent: "CAMERA_SCAN", expectedAction: "CAPTURE_AND_DESCRIBE_SCENE" },
];

let passed = 0;
for (const tc of testCases) {
  const res = resolveVoiceCommand(tc.input);
  const intentMatch = res.intent === tc.expectedIntent;
  const targetMatch = tc.expectedTarget ? res.target === tc.expectedTarget : true;
  const actionMatch = tc.expectedAction ? res.action === tc.expectedAction : true;

  if (intentMatch && targetMatch && actionMatch) {
    console.log(`[PASS] "${tc.input}" -> intent: ${res.intent}, target: ${res.target || 'none'}, action: ${res.action}`);
    passed++;
  } else {
    console.error(`[FAIL] "${tc.input}" -> got intent: ${res.intent}, target: ${res.target}, action: ${res.action}`);
  }
}

console.log(`\nResult: ${passed}/${testCases.length} tests passed.`);
if (passed !== testCases.length) {
  process.exit(1);
}
