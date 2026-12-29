/**
 * Phase 4 Advanced Vision & OCR Pipeline Validation Test
 * Tests:
 * 1. Image Quality Checker (Dark frame, blurred frame, valid frame)
 * 2. OCR Text Cleaner (Artifact cleaning, line wraps, medication safety detection)
 * 3. Long Document Chunking & Multi-part section navigation
 * 4. OCR Special Modes (Heading, Number, Price, Warning)
 * 5. Camera Quality Checks
 */

import { cleanOcrText, chunkTextForSpeech, extractOcrTarget } from './src/utils/ocrTextCleaner.js';
import { checkCameraFrameQuality } from './src/utils/imageQualityChecker.js';

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`❌ [FAIL] ${testName}`);
    process.exitCode = 1;
  }
}

console.log('\n=== RUNNING PHASE 4 ADVANCED VISION + OCR PIPELINE TESTS ===\n');

// -------------------------------------------------------------
// TEST 1: OCR Text Cleaning & Noise Removal
// -------------------------------------------------------------
const noisyOcr = `
| | |  PRESCRIP-
TION DETAILS:   |||
Patient: John Doe
Date: 10/08/2026
Medication: Paracetamol 500mg tablets
Take 1 tablet twice daily with water.
Price: $12.50
Warning: Keep out of reach of children.
___ ___ ___
`;

const cleanedResult = cleanOcrText(noisyOcr);
assert(cleanedResult.isLegible, 'OCR text is marked as legible');
assert(cleanedResult.isMedication, 'Detects medication label keywords');
assert(cleanedResult.cleanedText.toLowerCase().includes('prescription details'), 'Fixes broken hyphenated line wraps (prescrip- tion -> prescription)');
assert(!cleanedResult.cleanedText.includes('___'), 'Removes repeated underscore noise artifacts');
assert(cleanedResult.cleanedText.includes('$12.50'), 'Preserves prices accurately');
assert(cleanedResult.cleanedText.includes('500mg'), 'Preserves medicine dosages and units');
assert(cleanedResult.cleanedText.includes('10/08/2026'), 'Preserves dates');
assert(cleanedResult.hasWarnings, 'Detects safety warnings');
assert(cleanedResult.spokenSummary.includes('Medication label detected'), 'Appends medicine safety notice without giving medical advice');

// -------------------------------------------------------------
// TEST 2: OCR Unclear / Blurry Fallback
// -------------------------------------------------------------
const illegibleOcr = `~ | _ ?`;
const illegibleResult = cleanOcrText(illegibleOcr);
assert(!illegibleResult.isLegible, 'Identifies illegible/unclear OCR symbols');
assert(illegibleResult.spokenSummary.includes('I may not have read that clearly'), 'Provides spoken guidance to move camera closer');

// -------------------------------------------------------------
// TEST 3: Long Document Chunking
// -------------------------------------------------------------
const longDoc = `
This is the introductory section of a formal document describing accessible navigation techniques for blind travelers in unfamiliar urban environments.

The second section focuses on landmark identification using acoustic and spatial orientation markers including ambient echoes and texture transitions underfoot.

The third section details crossing busy intersections by listening to parallel traffic flow and waiting for vehicular cycle changes before stepping off the curb.

Finally, the concluding section reviews emergency protocols when disoriented, recommending finding a stationary wall or seeking assistance from station personnel.
`;

const chunks = chunkTextForSpeech(longDoc, 30);
assert(chunks.length >= 3, `Long document chunked into multiple digestible parts (got ${chunks.length} parts)`);

const longDocCleaned = cleanOcrText(longDoc);
assert(longDocCleaned.sections.length > 1, 'Cleaned long document produces multiple sections');
assert(longDocCleaned.spokenSummary.includes('This is a long document with'), 'Announces long document with part count and instructions to say continue');

// -------------------------------------------------------------
// TEST 4: Special OCR Query Modes (Requirement 17)
// -------------------------------------------------------------
const headingExtracted = extractOcrTarget(cleanedResult.cleanedText, 'HEADING');
assert(headingExtracted.toLowerCase().includes('heading reads: prescription details'), `Extracts heading correctly: "${headingExtracted}"`);

const priceExtracted = extractOcrTarget(cleanedResult.cleanedText, 'PRICE');
assert(priceExtracted.includes('$12.50'), `Extracts price correctly: "${priceExtracted}"`);

const numExtracted = extractOcrTarget(cleanedResult.cleanedText, 'NUMBER');
assert(numExtracted.includes('500mg') || numExtracted.includes('10/08/2026'), `Extracts numbers/units: "${numExtracted}"`);

const warningExtracted = extractOcrTarget(cleanedResult.cleanedText, 'WARNING');
assert(warningExtracted.toLowerCase().includes('warning notice: warning: keep out of reach of children'), `Extracts warning notice: "${warningExtracted}"`);

// -------------------------------------------------------------
// TEST 5: Camera Quality Checker - Dark / Covered / Invalid Frames
// -------------------------------------------------------------
// Mock Canvas with pitch-black pixels (luminance = 2)
function createMockCanvas(width, height, fillLuminance, addEdge = false) {
  const pixelCount = width * height;
  const data = new Uint8ClampedArray(pixelCount * 4);
  for (let i = 0; i < pixelCount; i++) {
    const isEdge = addEdge && (i % width > width / 2);
    const lum = isEdge ? Math.min(255, fillLuminance + 80) : fillLuminance;
    data[i * 4] = lum;
    data[i * 4 + 1] = lum;
    data[i * 4 + 2] = lum;
    data[i * 4 + 3] = 255;
  }
  return {
    width,
    height,
    getContext: () => ({
      getImageData: () => ({ data }),
    }),
  };
}

const darkCanvas = createMockCanvas(320, 240, 5); // Pitch black
const darkCheck = checkCameraFrameQuality(darkCanvas);
assert(!darkCheck.isValid, 'Dark/covered frame is flagged as invalid');
assert(darkCheck.reason === 'TOO_DARK', `Dark frame reason is TOO_DARK (got ${darkCheck.reason})`);
assert(darkCheck.message.includes('too dark'), 'Provides spoken message for too dark/covered lens');

const overexposedCanvas = createMockCanvas(320, 240, 255); // Completely white
const overexposedCheck = checkCameraFrameQuality(overexposedCanvas);
assert(!overexposedCheck.isValid, 'Overexposed frame is flagged as invalid');
assert(overexposedCheck.reason === 'OVEREXPOSED', `Overexposed reason is OVEREXPOSED`);

const validCanvas = createMockCanvas(320, 240, 120, true); // Normal room with edges
const validCheck = checkCameraFrameQuality(validCanvas);
assert(validCheck.isValid, `Valid frame passes quality check: ${validCheck.message}`);

const invalidDimensionsCanvas = { width: 50, height: 50 };
const dimCheck = checkCameraFrameQuality(invalidDimensionsCanvas);
assert(!dimCheck.isValid, 'Sub-minimum dimensions fail check');

console.log(`\n=== RESULTS: ${passedTests}/${totalTests} TESTS PASSED ===\n`);
