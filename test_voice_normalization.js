// Comprehensive Intent Matching & Normalization Engine

export function normalizeVoiceText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = rawText.toLowerCase().trim();

  // 1. Normalize all unicode quotes, apostrophes, and accents
  text = text.replace(/[\u2018\u2019\u201B\u2032\u0060\u00B4]/g, "'");
  text = text.replace(/[\u201C\u201D\u201F\u2033]/g, '"');

  // 2. Expand contractions
  text = text.replace(/\bwhat'?s\b/gi, 'what is');
  text = text.replace(/\bwhere'?s\b/gi, 'where is');
  text = text.replace(/\bthere'?s\b/gi, 'there is');
  text = text.replace(/\bthat'?s\b/gi, 'that is');
  text = text.replace(/\bit'?s\b/gi, 'it is');
  text = text.replace(/\bhow'?s\b/gi, 'how is');
  text = text.replace(/\bwho'?s\b/gi, 'who is');
  text = text.replace(/\bcan'?t\b/gi, 'cannot');
  text = text.replace(/\bi'?m\b/gi, 'i am');
  text = text.replace(/\blet'?s\b/gi, 'let us');
  text = text.replace(/\byou'?re\b/gi, 'you are');
  text = text.replace(/\bwe'?re\b/gi, 'we are');
  text = text.replace(/\bthey'?re\b/gi, 'they are');
  text = text.replace(/\bdidn'?t\b/gi, 'did not');
  text = text.replace(/\bdon'?t\b/gi, 'do not');
  text = text.replace(/\bdoesn'?t\b/gi, 'does not');
  text = text.replace(/\bcouldn'?t\b/gi, 'could not');
  text = text.replace(/\bwouldn'?t\b/gi, 'would not');
  text = text.replace(/\bshouldn'?t\b/gi, 'should not');

  // 3. Remove punctuation (ellipses, commas, ?, !, etc.)
  text = text.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, ' ');

  // 4. Phonetic & Speech Recognition Corrections
  text = text.replace(/\bvision\s*(made|met|maid|mate|m8|meat|meet)\b/gi, 'visionmate');
  text = text.replace(/\bvisual\s*(made|met|maid|mate|m8)\b/gi, 'visionmate');
  text = text.replace(/\bhigh\s*visionmate\b/gi, 'hi visionmate');
  text = text.replace(/\bhay\s*visionmate\b/gi, 'hey visionmate');
  text = text.replace(/\bgunasekar\b/gi, 'gunashekhar');
  text = text.replace(/\bguna\b/gi, 'gunashekhar');

  // 5. Remove accidental consecutive duplicate words (e.g. "read read this")
  text = text.replace(/\b(\w+)\s+\1\b/gi, '$1');

  // 6. Normalize duplicate spaces and trim
  text = text.replace(/\s+/g, ' ').trim();

  return text;
}

export function stripWakePhrase(text) {
  if (!text) return '';
  return text
    .replace(/^(?:(?:um|uh|so)\s+)?(?:hey|hi|hello|ok|okay)?\s*(?:visionmate|vision\s+mate)\s*,?\s*/i, '')
    .trim();
}

export function stripFillerWords(text) {
  if (!text) return '';
  let cleaned = text;

  const leadingFillers = [
    /^(?:can\s+you\s+please\s+tell\s+me)\s+/i,
    /^(?:could\s+you\s+please\s+tell\s+me)\s+/i,
    /^(?:would\s+you\s+please\s+tell\s+me)\s+/i,
    /^(?:can\s+you\s+tell\s+me)\s+/i,
    /^(?:could\s+you\s+tell\s+me)\s+/i,
    /^(?:would\s+you\s+tell\s+me)\s+/i,
    /^(?:please\s+tell\s+me)\s+/i,
    /^(?:can\s+you\s+please)\s+/i,
    /^(?:could\s+you\s+please)\s+/i,
    /^(?:would\s+you\s+please)\s+/i,
    /^(?:i\s+want\s+to\s+know)\s+/i,
    /^(?:i\s+would\s+like\s+to\s+know)\s+/i,
    /^(?:i\s+want\s+you\s+to)\s+/i,
    /^(?:i\s+need\s+you\s+to)\s+/i,
    /^(?:i\s+need\s+to\s+know)\s+/i,
    /^(?:let\s+me\s+know)\s+/i,
    /^(?:do\s+you\s+know)\s+/i,
    /^(?:can\s+you)\s+/i,
    /^(?:could\s+you)\s+/i,
    /^(?:would\s+you)\s+/i,
    /^(?:tell\s+me)\s+/i,
    /^(?:please)\s+/i,
    /^(?:just)\s+/i,
  ];

  let changed = true;
  while (changed) {
    changed = false;
    for (const regex of leadingFillers) {
      if (regex.test(cleaned)) {
        cleaned = cleaned.replace(regex, '').trim();
        changed = true;
      }
    }
  }

  // Trailing politeness
  cleaned = cleaned.replace(/\s+(?:please|for\s+me)$/i, '').trim();

  return cleaned;
}

/**
 * Extracts target object from query for OBJECT_SEARCH
 */
export function extractSearchTarget(text) {
  if (!text) return null;
  let t = text;

  // Remove leading action verbs
  t = t.replace(/^(?:find|where\s+is|where\s+are|look\s+for|search\s+for|is\s+there|can\s+you\s+see|do\s+you\s+see|see)\s+/i, '');
  // Remove articles & possessives
  t = t.replace(/^(?:my|the|a|an|any)\s+/i, '');

  // Remove trailing location filler words, e.g. "in front of me", "around here", "here"
  t = t.replace(/\s+(?:in\s+front\s+of\s+me|in\s+front|around\s+here|around\s+me|around|near\s+me|in\s+the\s+room|here|visible|anywhere)$/i, '');

  t = t.trim();
  return t.length > 1 ? t : null;
}

/**
 * Authoritative Voice Command Intent Classifier
 */
export function classifyVoiceIntent(rawText, options = {}) {
  const raw = rawText || '';
  const normalized = normalizeVoiceText(raw);
  const withoutWake = stripWakePhrase(normalized);
  const command = stripFillerWords(withoutWake);

  let intent = 'UNKNOWN';
  let target = null;
  let details = {};

  // 1. WAKE ONLY (if user said only the wake word)
  if (
    normalized === 'visionmate' ||
    normalized === 'hey visionmate' ||
    normalized === 'hi visionmate' ||
    normalized === 'hello visionmate' ||
    normalized === 'ok visionmate' ||
    normalized === 'okay visionmate'
  ) {
    return { raw, normalized, command: '', intent: 'WAKE_GREETING' };
  }

  // 2. STOP COMMAND (Immediate Halt)
  const stopKeywords = [
    'stop', 'stop talking', 'stop speaking', 'be quiet',
    'silence', 'quiet', 'cancel', 'never mind', "that is enough",
    "thats enough", "that's enough", 'shut up', 'halt'
  ];
  if (
    stopKeywords.includes(command) ||
    command === 'stop' ||
    command.startsWith('stop ') ||
    command === 'be quiet' ||
    command === 'quiet' ||
    command === 'cancel' ||
    command === 'never mind' ||
    command === 'shut up' ||
    command.includes('that is enough')
  ) {
    return { raw, normalized, command, intent: 'STOP' };
  }

  // 3. REPEAT COMMAND
  const repeatKeywords = [
    'repeat', 'say that again', 'repeat that', 'what did you say',
    'tell me again', 'can you repeat that', 'say again', 'say it again',
    'repeat your previous answer', 'once more', 'again'
  ];
  if (
    repeatKeywords.includes(command) ||
    command === 'repeat' ||
    command === 'repeat that' ||
    command === 'again' ||
    command.includes('say that again') ||
    command.includes('repeat that') ||
    command.includes('tell me again') ||
    command.includes('what did you say')
  ) {
    return { raw, normalized, command, intent: 'REPEAT' };
  }

  // 4. CAMERA OPEN INTENT (User wants to open / launch camera, without immediate scan)
  const openCameraPhrases = [
    'open camera', 'open the camera', 'turn on camera', 'turn on the camera',
    'turn the camera on', 'start camera', 'start the camera', 'camera',
    'show camera', 'show the camera', 'let me use the camera',
    'i want to use the camera', 'activate camera', 'launch camera',
    'launch the camera', 'take me to camera', 'go to camera', 'open live camera'
  ];
  if (
    openCameraPhrases.includes(command) ||
    command === 'camera' ||
    command === 'open camera' ||
    command === 'open the camera' ||
    command.startsWith('open the camera') ||
    command.startsWith('open camera') ||
    command.startsWith('turn on camera') ||
    command.startsWith('turn on the camera') ||
    command.startsWith('start camera') ||
    command.startsWith('start the camera') ||
    command.startsWith('launch camera') ||
    command.startsWith('activate camera') ||
    command.includes('let me use the camera') ||
    command.includes('want to use the camera')
  ) {
    return { raw, normalized, command, intent: 'OPEN_CAMERA' };
  }

  // 5. SCENE FOLLOW-UP INTENT (Follow up questions on previous camera scan)
  // Check positions: left, right, front, behind
  if (
    command === 'what is on the left' ||
    command === 'what is to the left' ||
    command === 'what is on my left' ||
    command === 'on the left' ||
    command === 'to the left' ||
    command === 'on my left' ||
    command.includes('on the left') ||
    command.includes('to the left') ||
    command.includes('on my left')
  ) {
    return { raw, normalized, command, intent: 'SCENE_FOLLOW_UP', details: { position: 'left' } };
  }
  if (
    command === 'what is on the right' ||
    command === 'what is to the right' ||
    command === 'what is on my right' ||
    command === 'on the right' ||
    command === 'to the right' ||
    command === 'on my right' ||
    command.includes('on the right') ||
    command.includes('to the right') ||
    command.includes('on my right')
  ) {
    return { raw, normalized, command, intent: 'SCENE_FOLLOW_UP', details: { position: 'right' } };
  }
  if (
    command.startsWith('tell me about the ') ||
    command.startsWith('tell me about a ') ||
    command.startsWith('tell me about ') ||
    command.startsWith('about the ') ||
    command.startsWith('about a ') ||
    command.startsWith('about ')
  ) {
    const item = command.replace(/^(?:tell\s+me\s+)?about\s+(?:the|a|an)?\s*/i, '').trim();
    return { raw, normalized, command, intent: 'SCENE_FOLLOW_UP', target: item, details: { queryType: 'about_object' } };
  }
  if (
    command === 'is there anything in front of me' ||
    command === 'what is directly in front' ||
    command === 'what is in front of me now'
  ) {
    return { raw, normalized, command, intent: 'SCENE_FOLLOW_UP', details: { position: 'front' } };
  }
  if (
    command === 'what did you see' ||
    command === 'what did you just see' ||
    command === 'what was that' ||
    command === 'what did you find'
  ) {
    return { raw, normalized, command, intent: 'SCENE_FOLLOW_UP', details: { queryType: 'summary' } };
  }

  // 6. CAMERA_SCAN INTENT
  // User explicitly asks VisionMate to scan/describe the scene in front of them
  const scanExactPhrases = [
    'what is in front of me',
    'what is ahead of me',
    'what is ahead',
    'what is in front',
    'what can you see',
    'what do you see',
    'what you see',
    'tell me what you see',
    'describe what you see',
    'describe this',
    'describe what is around me',
    'describe what is around',
    'what is around me',
    'what is around',
    'look around',
    'look at this',
    'look ahead',
    'scan the room',
    'scan room',
    'tell me what is there',
    'what is there',
    'describe my surroundings',
    'describe surroundings',
    'describe scene',
    'describe the scene',
    'scan the scene'
  ];

  const isCameraScan =
    scanExactPhrases.includes(command) ||
    command.includes('what is in front of me') ||
    command.includes('what is ahead of me') ||
    command.includes('what do you see') ||
    command.includes('what can you see') ||
    command.includes('tell me what you see') ||
    command.includes('describe what you see') ||
    command.includes('describe this') ||
    command.includes('describe my surroundings') ||
    command.includes('describe surroundings') ||
    command.includes('describe what is around me') ||
    command.includes('what is around me') ||
    command.includes('look around') ||
    command.includes('look at this') ||
    command.includes('scan the room') ||
    command.includes('scan room') ||
    command.includes('tell me what is there') ||
    // Semantic pattern combinations:
    ((command.includes('what is') || command.includes('what do you') || command.includes('what can you')) &&
      (command.includes('in front') || command.includes('ahead') || command.includes('around me') || command.includes('around') || command.includes('see')));

  if (isCameraScan) {
    return { raw, normalized, command, intent: 'CAMERA_SCAN', details: { mode: 'scene' } };
  }

  // 7. OBJECT SEARCH & TARGET EXTRACTION
  // e.g. "Find my phone", "Where is my phone?", "Can you find my phone?", "Look for the bottle", "Is there a person?"
  const isSearchQuery =
    command.startsWith('find ') ||
    command.startsWith('where is ') ||
    command.startsWith('where are ') ||
    command.startsWith('look for ') ||
    command.startsWith('search for ') ||
    command.startsWith('is there ') ||
    command.startsWith('can you see ') ||
    command.startsWith('do you see ') ||
    command.startsWith('see a ') ||
    command.startsWith('see the ');

  if (isSearchQuery) {
    const extractedTarget = extractSearchTarget(command);
    if (extractedTarget) {
      return {
        raw,
        normalized,
        command,
        intent: 'OBJECT_SEARCH',
        target: extractedTarget,
        details: { searchType: command.startsWith('is there') ? 'existence' : 'location' }
      };
    }
  }

  // 8. OCR / DOCUMENT READING INTENT
  const ocrExactPhrases = [
    'read this', 'read that', 'read the text', 'what does this say',
    'what this says', 'what does it say', 'what it says',
    'what is written here', 'what is written', 'what is written on this',
    'read this document', 'read the document',
    'read this paper', 'read this medicine', 'read the label',
    'read this prescription', 'tell me what this says', 'read this for me',
    'read text', 'read document', 'read paper', 'read medicine', 'read prescription',
    'read the letter', 'read letter'
  ];
  if (
    ocrExactPhrases.includes(command) ||
    command === 'read this' ||
    command === 'read that' ||
    command === 'read the text' ||
    command === 'what does this say' ||
    command === 'what this says' ||
    command === 'what is written here' ||
    command.includes('what does this say') ||
    command.includes('what this says') ||
    command.includes('what is written here') ||
    command.includes('read this document') ||
    command.includes('read the document') ||
    command.includes('read the text') ||
    command.includes('read this paper') ||
    command.includes('read this medicine') ||
    command.includes('read the label') ||
    command.includes('read this prescription') ||
    command.includes('tell me what this says') ||
    command.includes('read this for me') ||
    command.startsWith('read this') ||
    command.startsWith('read the ')
  ) {
    return { raw, normalized, command, intent: 'OCR_READ', details: { mode: 'ocr' } };
  }

  // 9. OCR CONTINUATION
  if (
    command === 'continue' ||
    command === 'next' ||
    command === 'read next part' ||
    command === 'read the next part' ||
    command === 'next part' ||
    command === 'next section' ||
    command === 'keep reading'
  ) {
    return { raw, normalized, command, intent: 'OCR_CONTINUE' };
  }

  // 10. DIRECT NAVIGATION
  if (command.includes('open ocr') || command.includes('document reader') || command.includes('go to ocr')) {
    return { raw, normalized, command, intent: 'OPEN_OCR', targetRoute: '/ocr' };
  }
  if (command.includes('open memory') || command.includes('open smart memory') || command.includes('show my memories') || command.includes('go to memory')) {
    return { raw, normalized, command, intent: 'OPEN_MEMORY', targetRoute: '/memory' };
  }
  if (command.includes('emergency') || command.includes('sos') || command.includes('call caregiver') || command.includes('alert caregiver') || command.includes('help me')) {
    return { raw, normalized, command, intent: 'EMERGENCY_SOS', targetRoute: '/emergency' };
  }
  if (command.includes('open settings') || command.includes('settings')) {
    return { raw, normalized, command, intent: 'OPEN_SETTINGS', targetRoute: '/settings' };
  }
  if (command.includes('go home') || command.includes('open dashboard') || command.includes('take me home')) {
    return { raw, normalized, command, intent: 'OPEN_HOME', targetRoute: '/home' };
  }
  if (command === 'help' || command.includes('what can you do') || command.includes('how to use') || command.includes('what commands')) {
    return { raw, normalized, command, intent: 'HELP' };
  }

  return { raw, normalized, command, intent: 'UNKNOWN' };
}

// ============================================================================
// RUN VERIFICATION TESTS
// ============================================================================

const testCases = [
  // 1. CAMERA_SCAN
  { input: "What's in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "What’s in front of me?", expectedIntent: "CAMERA_SCAN" }, // unicode quote
  { input: "What is in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "What can you see?", expectedIntent: "CAMERA_SCAN" },
  { input: "What do you see?", expectedIntent: "CAMERA_SCAN" },
  { input: "Tell me what you see.", expectedIntent: "CAMERA_SCAN" },
  { input: "Describe what you see.", expectedIntent: "CAMERA_SCAN" },
  { input: "Describe this.", expectedIntent: "CAMERA_SCAN" },
  { input: "Describe what's around me.", expectedIntent: "CAMERA_SCAN" },
  { input: "Describe what is around me.", expectedIntent: "CAMERA_SCAN" },
  { input: "What is around me.", expectedIntent: "CAMERA_SCAN" },
  { input: "What is in front.", expectedIntent: "CAMERA_SCAN" },
  { input: "Look around.", expectedIntent: "CAMERA_SCAN" },
  { input: "Look at this.", expectedIntent: "CAMERA_SCAN" },
  { input: "Scan the room.", expectedIntent: "CAMERA_SCAN" },
  { input: "Tell me what is there.", expectedIntent: "CAMERA_SCAN" },
  { input: "Can you tell me what is in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "Please tell me what you see.", expectedIntent: "CAMERA_SCAN" },
  { input: "Can you describe my surroundings.", expectedIntent: "CAMERA_SCAN" },
  { input: "What is ahead of me", expectedIntent: "CAMERA_SCAN" },

  // 2. OBJECT_SEARCH
  { input: "Find my phone.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "Where is my phone?", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "Can you find my phone?", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "Look for my phone.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "Search for my phone.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "Find the bottle.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "bottle" },
  { input: "Where is the bottle?", expectedIntent: "OBJECT_SEARCH", expectedTarget: "bottle" },
  { input: "Look for a chair.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "chair" },
  { input: "Find a person.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },
  { input: "Is there a person?", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },
  { input: "Can you see a person?", expectedIntent: "OBJECT_SEARCH", expectedTarget: "person" },

  // 3. OCR / READ
  { input: "Read this.", expectedIntent: "OCR_READ" },
  { input: "Read that.", expectedIntent: "OCR_READ" },
  { input: "Read the text.", expectedIntent: "OCR_READ" },
  { input: "What does this say?", expectedIntent: "OCR_READ" },
  { input: "What is written here?", expectedIntent: "OCR_READ" },
  { input: "Read this document.", expectedIntent: "OCR_READ" },
  { input: "Read the document.", expectedIntent: "OCR_READ" },
  { input: "Read this paper.", expectedIntent: "OCR_READ" },
  { input: "Read this medicine.", expectedIntent: "OCR_READ" },
  { input: "Read the label.", expectedIntent: "OCR_READ" },
  { input: "Read this prescription.", expectedIntent: "OCR_READ" },
  { input: "Tell me what this says.", expectedIntent: "OCR_READ" },
  { input: "Can you read this for me?", expectedIntent: "OCR_READ" },

  // 4. STOP
  { input: "Stop.", expectedIntent: "STOP" },
  { input: "Stop talking.", expectedIntent: "STOP" },
  { input: "Stop speaking.", expectedIntent: "STOP" },
  { input: "Be quiet.", expectedIntent: "STOP" },
  { input: "Silence.", expectedIntent: "STOP" },
  { input: "Quiet.", expectedIntent: "STOP" },
  { input: "Cancel.", expectedIntent: "STOP" },
  { input: "Never mind.", expectedIntent: "STOP" },
  { input: "That's enough.", expectedIntent: "STOP" },
  { input: "Shut up.", expectedIntent: "STOP" },

  // 5. REPEAT
  { input: "Repeat.", expectedIntent: "REPEAT" },
  { input: "Say that again.", expectedIntent: "REPEAT" },
  { input: "Repeat that.", expectedIntent: "REPEAT" },
  { input: "What did you say?", expectedIntent: "REPEAT" },
  { input: "Tell me again.", expectedIntent: "REPEAT" },
  { input: "Can you repeat that?", expectedIntent: "REPEAT" },

  // 6. CAMERA_OPEN
  { input: "Open camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Open the camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Turn on camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Start camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Show camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Let me use the camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "I want to use the camera.", expectedIntent: "OPEN_CAMERA" },
  { input: "Activate camera.", expectedIntent: "OPEN_CAMERA" },

  // 7. WAKE + COMMAND
  { input: "Hey VisionMate, what is in front of me?", expectedIntent: "CAMERA_SCAN" },
  { input: "Hey Vision Mate, what do you see?", expectedIntent: "CAMERA_SCAN" },
  { input: "Hi VisionMate, find my phone.", expectedIntent: "OBJECT_SEARCH", expectedTarget: "phone" },
  { input: "VisionMate, read this.", expectedIntent: "OCR_READ" },

  // 8. SCENE FOLLOW-UP
  { input: "What's on the left?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What is on the left?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What's on the right?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What is on the right?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "What did you see?", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "Tell me about the chair.", expectedIntent: "SCENE_FOLLOW_UP" },
  { input: "Is there anything in front of me?", expectedIntent: "SCENE_FOLLOW_UP" }
];

let passed = 0;
let failed = 0;

for (const tc of testCases) {
  const result = classifyVoiceIntent(tc.input);
  const intentMatch = result.intent === tc.expectedIntent;
  const targetMatch = tc.expectedTarget ? result.target === tc.expectedTarget : true;

  if (intentMatch && targetMatch) {
    passed++;
    console.log(`[PASS] "${tc.input}" -> intent: ${result.intent}${result.target ? ', target: ' + result.target : ''}`);
  } else {
    failed++;
    console.error(`[FAIL] "${tc.input}"`);
    console.error(`       Expected: intent=${tc.expectedIntent}, target=${tc.expectedTarget}`);
    console.error(`       Got:      intent=${result.intent}, target=${result.target}, normalized="${result.normalized}", command="${result.command}"`);
  }
}

console.log(`\nResults: ${passed} passed, ${failed} failed out of ${testCases.length} total test cases.`);
if (failed > 0) process.exit(1);
