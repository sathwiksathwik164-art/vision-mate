import { combineVisionResults, buildSpatialSummaryFromDetections, cleanDisplayLabel, getSpatialPositionText } from './src/utils/visionCombiner.js';

console.log('========================================================================');
console.log('TEST SUITE: VOICE-FIRST CAMERA OPEN & VISION COMBINER');
console.log('========================================================================\n');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`[PASS] ${message}`);
    passed++;
  } else {
    console.error(`[FAIL] ${message}`);
    failed++;
  }
}

// --------------------------------------------------------------------------
// TEST 1: Spatial Positioning Function
// --------------------------------------------------------------------------
console.log('--- Test Group 1: Spatial Direction Computation ---');
assert(getSpatialPositionText({ x_center: 0.15 }) === 'on your left', 'x=0.15 is on your left');
assert(getSpatialPositionText({ x_center: 0.35 }) === 'slightly to your left', 'x=0.35 is slightly to your left');
assert(getSpatialPositionText({ x_center: 0.50 }) === 'in front of you', 'x=0.50 is in front of you');
assert(getSpatialPositionText({ x_center: 0.65 }) === 'slightly to your right', 'x=0.65 is slightly to your right');
assert(getSpatialPositionText({ x_center: 0.85 }) === 'on your right', 'x=0.85 is on your right');

// --------------------------------------------------------------------------
// TEST 2: Label Normalization
// --------------------------------------------------------------------------
console.log('\n--- Test Group 2: Label Normalization ---');
assert(cleanDisplayLabel('dining table') === 'table', 'dining table -> table');
assert(cleanDisplayLabel('cell phone') === 'phone', 'cell phone -> phone');
assert(cleanDisplayLabel('couch') === 'couch', 'couch -> couch');
assert(cleanDisplayLabel('sofa') === 'couch', 'sofa -> couch');
assert(cleanDisplayLabel('person') === 'person', 'person -> person');

// --------------------------------------------------------------------------
// TEST 3: Multi-object Spatial Summary Generation
// --------------------------------------------------------------------------
console.log('\n--- Test Group 3: Spatial Summary Generation ---');
const sampleYoloObjects = [
  { label: 'person', confidence: 0.88, x_center: 0.35 },
  { label: 'chair', confidence: 0.82, x_center: 0.50 },
  { label: 'dining table', confidence: 0.79, x_center: 0.85 },
];

const summary = buildSpatialSummaryFromDetections(sampleYoloObjects);
console.log('Generated summary:', summary);
assert(
  summary === 'I can see a person slightly to your left, a chair in front of you, and a table on your right.',
  'Exact user-requested phrasing generated correctly'
);

// --------------------------------------------------------------------------
// TEST 4: Both Gemini and YOLO Succeed
// --------------------------------------------------------------------------
console.log('\n--- Test Group 4: Both Engines Succeed ---');
const geminiSuccess = {
  success: true,
  spokenResponse: 'You are in an office room.',
  objects: ['chair', 'desk', 'person', 'laptop'],
  hazards: [],
  scene: 'An office space with seating.',
};

const yoloSuccess = {
  success: true,
  objects: sampleYoloObjects,
};

const combinedResultBoth = combineVisionResults(geminiSuccess, yoloSuccess);
assert(combinedResultBoth.success === true, 'Success is true');
assert(combinedResultBoth.source === 'Gemini+YOLO', 'Source is Gemini+YOLO');
assert(
  combinedResultBoth.spokenResponse === 'I can see a person slightly to your left, a chair in front of you, and a table on your right.',
  'Spatial summary preferred for navigation/orientation'
);
assert(combinedResultBoth.objects.includes('person') && combinedResultBoth.objects.includes('table'), 'All detected objects merged');

// --------------------------------------------------------------------------
// TEST 5: Safety Hazards Prepending
// --------------------------------------------------------------------------
console.log('\n--- Test Group 5: Safety Hazards Handling ---');
const geminiWithHazard = {
  success: true,
  spokenResponse: 'A hallway with obstacles.',
  objects: ['box'],
  hazards: ['Wet floor obstacle 1 meter ahead'],
};

const combinedWithHazard = combineVisionResults(geminiWithHazard, yoloSuccess);
console.log('Hazard spoken response:', combinedWithHazard.spokenResponse);
assert(
  combinedWithHazard.spokenResponse.startsWith('Warning: Wet floor obstacle 1 meter ahead.'),
  'Hazard warning prepended to spoken response'
);

// --------------------------------------------------------------------------
// TEST 6: Gemini Fails, YOLO Succeeds (Fault Tolerance)
// --------------------------------------------------------------------------
console.log('\n--- Test Group 6: Gemini Fails, YOLO Succeeds ---');
const geminiFailed = { success: false, error: '503 Service Unavailable' };
const combinedYoloFallback = combineVisionResults(geminiFailed, yoloSuccess);
assert(combinedYoloFallback.success === true, 'Fallback succeeded');
assert(combinedYoloFallback.source === 'YOLO', 'Source marked as YOLO');
assert(
  combinedYoloFallback.spokenResponse === 'I can see a person slightly to your left, a chair in front of you, and a table on your right.',
  'YOLO spatial summary spoken when Gemini fails'
);

// --------------------------------------------------------------------------
// TEST 7: YOLO Fails, Gemini Succeeds (Fault Tolerance)
// --------------------------------------------------------------------------
console.log('\n--- Test Group 7: YOLO Fails, Gemini Succeeds ---');
const yoloFailed = { success: false, objects: [] };
const combinedGeminiFallback = combineVisionResults(geminiSuccess, yoloFailed);
assert(combinedGeminiFallback.success === true, 'Fallback succeeded');
assert(combinedGeminiFallback.source === 'Gemini', 'Source marked as Gemini');
assert(
  combinedGeminiFallback.spokenResponse === 'You are in an office room.',
  'Gemini response spoken when YOLO finds nothing'
);

// --------------------------------------------------------------------------
// TEST 8: Both Fail (Graceful Error)
// --------------------------------------------------------------------------
console.log('\n--- Test Group 8: Both Fail ---');
const combinedBothFailed = combineVisionResults(geminiFailed, yoloFailed);
assert(combinedBothFailed.success === false, 'Result marked as failed');
assert(
  combinedBothFailed.spokenResponse === "I couldn't analyze the view right now. Please try again.",
  'Spoke clear graceful error message'
);

// --------------------------------------------------------------------------
// SUMMARY
// --------------------------------------------------------------------------
console.log('\n========================================================================');
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('========================================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
