import { memoryStorage } from '../services/memoryStorage.js';
import { aiCacheService } from '../services/aiCacheService.js';
import { classifyIntentWithGemini } from '../services/geminiService.js';
import { ROUTES } from '../constants/routes.js';

/**
 * Normalizes voice transcript:
 * - lowercase, trim whitespace
 * - normalizes all unicode curly quotes and apostrophes to standard ASCII
 * - expands contractions (what's -> what is, where's -> where is, etc.)
 * - removes punctuation
 * - applies phonetic corrections for speech recognition artifacts
 * - removes duplicate consecutive words
 * - collapses whitespace
 */
export const normalizeVoiceText = (rawText) => {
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
};

/**
 * Backwards-compatible export for cleanAndNormalizeTranscript
 */
export const cleanAndNormalizeTranscript = (rawText) => {
  return normalizeVoiceText(rawText);
};

/**
 * Strips leading wake words from continuous utterances
 */
export const stripWakePhrase = (text) => {
  if (!text) return '';
  return text
    .replace(/^(?:(?:um|uh|so)\s+)?(?:hey|hi|hello|ok|okay)?\s*(?:visionmate|vision\s+mate)\s*,?\s*/i, '')
    .trim();
};

/**
 * Strips conversational filler words and polite prefixes without destroying keywords
 * e.g. "Can you please tell me what is in front of me" -> "what is in front of me"
 */
export const stripFillerWords = (text) => {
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
};

/**
 * Extracts target object from query for OBJECT_SEARCH
 * e.g. "find my phone" -> "phone", "where is the bottle" -> "bottle"
 */
export const extractSearchTarget = (text) => {
  if (!text) return null;
  let t = text;

  // Remove leading action verbs
  t = t.replace(/^(?:find|where\s+is|where\s+are|look\s+for|search\s+for|is\s+there|can\s+you\s+see|do\s+you\s+see|see)\s+/i, '');
  // Remove articles & possessives
  t = t.replace(/^(?:my|the|a|an|any)\s+/i, '');

  // Remove trailing location filler words
  t = t.replace(/\s+(?:in\s+front\s+of\s+me|in\s+front|around\s+here|around\s+me|around|near\s+me|in\s+the\s+room|here|visible|anywhere)$/i, '');

  t = t.trim();
  return t.length > 1 ? t : null;
};

/**
 * Authoritative Local Voice Intent Classifier & Action Resolver
 * Resolves natural spoken commands deterministically without fragile exact-string matching.
 */
export const resolveVoiceCommand = (rawCommand, options = {}) => {
  const raw = rawCommand || '';
  const normalized = normalizeVoiceText(raw);
  const withoutWake = stripWakePhrase(normalized);
  const command = stripFillerWords(withoutWake);

  let intent = 'UNKNOWN';
  let action = 'FALLBACK_AI_ROUTER';
  let targetRoute = null;
  let target = null;
  let reason = null;
  let meta = {};
  let details = {};

  // 1. WAKE ONLY GREETING (if user said only the wake word)
  if (
    normalized === 'visionmate' ||
    normalized === 'hey visionmate' ||
    normalized === 'hi visionmate' ||
    normalized === 'hello visionmate' ||
    normalized === 'ok visionmate' ||
    normalized === 'okay visionmate'
  ) {
    intent = 'WAKE_GREETING';
    action = 'GREET_USER';
  }
  // 2. STOP COMMAND (Immediate Halt)
  else if (
    command === 'stop' ||
    command === 'stop talking' ||
    command === 'stop speaking' ||
    command === 'be quiet' ||
    command === 'silence' ||
    command === 'quiet' ||
    command === 'cancel' ||
    command === 'never mind' ||
    command === 'shut up' ||
    command === 'halt' ||
    command.startsWith('stop ') ||
    command.includes('that is enough') ||
    command.includes('thats enough')
  ) {
    intent = 'STOP';
    action = 'STOP_ASSISTANT';
  }
  // 3. REPEAT COMMAND
  else if (
    command === 'repeat' ||
    command === 'repeat that' ||
    command === 'again' ||
    command === 'say that again' ||
    command === 'what did you say' ||
    command === 'tell me again' ||
    command.includes('say that again') ||
    command.includes('repeat that') ||
    command.includes('tell me again') ||
    command.includes('what did you say')
  ) {
    intent = 'REPEAT';
    action = 'REPEAT_LAST_RESPONSE';
  }
  // 4. CAMERA OPEN INTENT (User wants to open camera view without immediate scene scan)
  else if (
    command === 'camera' ||
    command === 'open camera' ||
    command === 'open the camera' ||
    command === 'turn on camera' ||
    command === 'turn on the camera' ||
    command === 'turn the camera on' ||
    command === 'start camera' ||
    command === 'start the camera' ||
    command === 'show camera' ||
    command === 'show the camera' ||
    command === 'activate camera' ||
    command === 'launch camera' ||
    command === 'launch the camera' ||
    command.startsWith('open the camera') ||
    command.startsWith('open camera') ||
    command.startsWith('turn on camera') ||
    command.startsWith('turn on the camera') ||
    command.startsWith('start camera') ||
    command.startsWith('start the camera') ||
    command.includes('let me use the camera') ||
    command.includes('want to use the camera') ||
    command.includes('take me to camera') ||
    command.includes('go to camera')
  ) {
    intent = 'OPEN_CAMERA';
    action = 'NAVIGATE_CAMERA';
    targetRoute = ROUTES.CAMERA;
  }
  // 5. SCENE FOLLOW-UP INTENT (Follow-up questions on previous camera analysis)
  else if (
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
    intent = 'SCENE_FOLLOW_UP';
    action = 'ANSWER_FROM_SCENE_CONTEXT';
    details = { position: 'left' };
  }
  else if (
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
    intent = 'SCENE_FOLLOW_UP';
    action = 'ANSWER_FROM_SCENE_CONTEXT';
    details = { position: 'right' };
  }
  else if (
    command.startsWith('tell me about the ') ||
    command.startsWith('tell me about a ') ||
    command.startsWith('tell me about ') ||
    command.startsWith('about the ') ||
    command.startsWith('about a ') ||
    command.startsWith('about ')
  ) {
    intent = 'SCENE_FOLLOW_UP';
    action = 'ANSWER_FROM_SCENE_CONTEXT';
    target = command.replace(/^(?:tell\s+me\s+)?about\s+(?:the|a|an)?\s*/i, '').trim();
    details = { queryType: 'about_object' };
  }
  else if (
    command === 'is there anything in front of me' ||
    command === 'what is directly in front' ||
    command === 'what is in front of me now'
  ) {
    intent = 'SCENE_FOLLOW_UP';
    action = 'ANSWER_FROM_SCENE_CONTEXT';
    details = { position: 'front' };
  }
  else if (
    command === 'what did you see' ||
    command === 'what did you just see' ||
    command === 'what was that' ||
    command === 'what did you find'
  ) {
    intent = 'SCENE_FOLLOW_UP';
    action = 'ANSWER_FROM_SCENE_CONTEXT';
    details = { queryType: 'summary' };
  }
  // 6. YOLO_SCAN INTENT
  // User explicitly asks to scan objects via YOLO ("scan objects", "what objects are around me", "detect objects")
  else if (
    command === 'scan objects' ||
    command === 'scan object' ||
    command === 'scan the objects' ||
    command === 'scan items' ||
    command === 'scan the items' ||
    command === 'detect objects' ||
    command === 'detect the objects' ||
    command === 'detect object' ||
    command === 'detect items' ||
    command === 'object detection' ||
    command === 'identify objects' ||
    command === 'spot objects' ||
    command === 'what objects are around me' ||
    command === 'what objects are around' ||
    command === 'what objects are here' ||
    command === 'what objects do you see' ||
    command === 'what objects can you see' ||
    command === 'what objects are in front of me' ||
    command === 'what objects are ahead' ||
    command.includes('scan objects') ||
    command.includes('scan the objects') ||
    command.includes('detect objects') ||
    command.includes('detect the objects') ||
    command.includes('what objects are around me') ||
    command.includes('what objects do you see') ||
    command.includes('what objects can you see') ||
    command.includes('object detection')
  ) {
    intent = 'YOLO_SCAN';
    action = 'SCAN_OBJECTS_YOLO';
    targetRoute = ROUTES.CAMERA;
    meta = { mode: 'yolo_objects', autoScan: true };
  }
  // 7. CAMERA_SCAN INTENT
  // User explicitly asks VisionMate to scan/describe the scene in front of them
  else if (
    command === 'what is in front of me' ||
    command === 'what is ahead of me' ||
    command === 'what is ahead' ||
    command === 'what is in front' ||
    command === 'what can you see' ||
    command === 'what do you see' ||
    command === 'what you see' ||
    command === 'tell me what you see' ||
    command === 'describe what you see' ||
    command === 'describe this' ||
    command === 'describe what is around me' ||
    command === 'describe what is around' ||
    command === 'what is around me' ||
    command === 'what is around' ||
    command === 'look around' ||
    command === 'look at this' ||
    command === 'look ahead' ||
    command === 'scan the room' ||
    command === 'scan room' ||
    command === 'tell me what is there' ||
    command === 'what is there' ||
    command === 'describe my surroundings' ||
    command === 'describe surroundings' ||
    command === 'describe scene' ||
    command === 'describe the scene' ||
    command === 'scan the scene' ||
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
      (command.includes('in front') || command.includes('ahead') || command.includes('around me') || command.includes('around') || command.includes('see')))
  ) {
    intent = 'CAMERA_SCAN';
    action = 'CAPTURE_AND_DESCRIBE_SCENE';
    targetRoute = ROUTES.CAMERA;
    meta = { mode: 'scene', autoScan: true };
  }
  // 8. OBJECT SEARCH INTENT WITH TARGET EXTRACTION (YOLO Powered)
  // e.g. "find my phone", "where is the bottle", "look for a chair", "is there a person?"
  else if (
    command.startsWith('find ') ||
    command.startsWith('where is ') ||
    command.startsWith('where are ') ||
    command.startsWith('look for ') ||
    command.startsWith('search for ') ||
    command.startsWith('is there ') ||
    command.startsWith('can you see ') ||
    command.startsWith('do you see ') ||
    command.startsWith('see a ') ||
    command.startsWith('see the ')
  ) {
    target = extractSearchTarget(command);
    if (target) {
      intent = 'OBJECT_SEARCH';
      action = 'SEARCH_OBJECT_YOLO';
      targetRoute = ROUTES.CAMERA;
      meta = { mode: 'yolo_search', autoScan: true, target };
      details = { searchType: command.startsWith('is there') ? 'existence' : 'location' };
    }
  }
  // 8. OCR DOCUMENT READING INTENT
  else if (
    command === 'read this' ||
    command === 'read that' ||
    command === 'read the text' ||
    command === 'what does this say' ||
    command === 'what this says' ||
    command === 'what does it say' ||
    command === 'what it says' ||
    command === 'what is written here' ||
    command === 'what is written' ||
    command === 'what is written on this' ||
    command === 'read this document' ||
    command === 'read the document' ||
    command === 'read this paper' ||
    command === 'read this medicine' ||
    command === 'read the label' ||
    command === 'read this prescription' ||
    command === 'tell me what this says' ||
    command === 'read this for me' ||
    command === 'read text' ||
    command === 'read document' ||
    command === 'read paper' ||
    command === 'read medicine' ||
    command === 'read prescription' ||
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
    intent = 'OCR_READ';
    action = 'CAPTURE_AND_READ_TEXT';
    targetRoute = ROUTES.OCR;
    meta = { mode: 'ocr', autoScan: true };
  }
  // 8b. OCR NAVIGATION & PROGRESSION
  else if (
    command === 'continue' ||
    command === 'next' ||
    command.includes('read the next part') ||
    command.includes('read next part') ||
    command.includes('next part') ||
    command.includes('next section') ||
    command.includes('keep reading')
  ) {
    intent = 'OCR_CONTINUE';
    action = 'READ_NEXT_SECTION';
  }
  // 9. DIRECT PAGE NAVIGATION
  else if (command.includes('open ocr') || command.includes('document reader') || command.includes('go to ocr')) {
    intent = 'OPEN_OCR';
    action = 'NAVIGATE_OCR';
    targetRoute = ROUTES.OCR;
  } else if (command.includes('open memory') || command.includes('open smart memory') || command.includes('show my memories') || command.includes('go to memory')) {
    intent = 'OPEN_MEMORY';
    action = 'NAVIGATE_MEMORY';
    targetRoute = ROUTES.MEMORY;
  } else if (command.includes('emergency') || command.includes('sos') || command.includes('call caregiver') || command.includes('alert caregiver') || command.includes('help me')) {
    intent = 'EMERGENCY_SOS';
    action = 'TRIGGER_EMERGENCY';
    targetRoute = ROUTES.EMERGENCY;
  } else if (command.includes('open settings') || command.includes('settings')) {
    intent = 'OPEN_SETTINGS';
    action = 'NAVIGATE_SETTINGS';
    targetRoute = ROUTES.SETTINGS;
  } else if (command.includes('go home') || command.includes('open dashboard') || command.includes('take me home')) {
    intent = 'OPEN_HOME';
    action = 'NAVIGATE_HOME';
    targetRoute = ROUTES.HOME;
  } else if (command === 'help' || command.includes('what can you do') || command.includes('how to use') || command.includes('what commands')) {
    intent = 'HELP';
    action = 'SPEAK_HELP';
  } else {
    intent = 'UNKNOWN';
    action = 'FALLBACK_AI_ROUTER';
    reason = `Transcript "${command || clean}" does not match local deterministic commands. Handing off to AI Router.`;
  }

  // Development Logging
  if (Boolean(import.meta?.env?.DEV)) {
    console.log('[VOICE] normalized command:', normalized);
    console.log('[VOICE] extracted command:', command);
    console.log('[VOICE] intent:', intent);
    if (target) {
      console.log('[VOICE] target:', target);
    }
    console.log('[VOICE] executing:', action);
  }

  return {
    raw,
    normalized,
    extractedCommand: command,
    command,
    intent,
    target,
    action,
    targetRoute,
    reason,
    meta,
    details,
  };
};

/**
 * Local-First AI Voice Router & 4-Tier Reasoning Cascade
 * Tier 1: Query Cache
 * Tier 2: Recent Camera Context & Latest 10 Camera Analyses
 * Tier 3: Smart Memory Storage
 * Tier 4: Gemini API (Only if Tiers 1-3 return no answer)
 */
export const evaluateVoiceCommand = async ({ query, speechControls, lastSpokenText, sessionContext = {} }) => {
  if (!query || !query.trim()) {
    return { handled: false, intent: 'EMPTY_TRANSCRIPT' };
  }

  const clean = cleanAndNormalizeTranscript(query);

  // LOCAL AUDIO UTILITY CONTROL: Stop Speech Audio
  if (clean === 'stop' || clean === 'stop talking' || clean === 'be quiet' || clean === 'silence') {
    speechControls.stop();
    return {
      handled: true,
      intent: 'STOP_SPEECH',
      requestsSent: 0,
      cacheHit: false,
      memoryHit: false,
      contextHit: false,
      spokenResponse: '',
      memorySearchResult: 'N/A',
    };
  }

  // LOCAL AUDIO UTILITY CONTROL: Repeat Speech Audio
  if (clean === 'repeat' || clean.includes('repeat that') || clean.includes('say that again')) {
    if (lastSpokenText) {
      speechControls.speak(lastSpokenText);
      return {
        handled: true,
        intent: 'REPEAT',
        requestsSent: 0,
        cacheHit: true,
        memoryHit: false,
        contextHit: false,
        spokenResponse: lastSpokenText,
        memorySearchResult: 'N/A',
      };
    } else {
      const msg = 'No previous response to repeat.';
      speechControls.speak(msg);
      return {
        handled: true,
        intent: 'REPEAT',
        requestsSent: 0,
        cacheHit: false,
        memoryHit: false,
        contextHit: false,
        spokenResponse: msg,
        memorySearchResult: 'N/A',
      };
    }
  }

  // TIER 1: CHECK QUERY CACHE (0 Gemini Requests)
  const cachedQueryResult = aiCacheService.getCachedQueryResult(clean);
  if (cachedQueryResult) {
    speechControls.speak(cachedQueryResult);
    return {
      handled: true,
      intent: 'CACHED_QUERY',
      requestsSent: 0,
      cacheHit: true,
      memoryHit: false,
      contextHit: false,
      spokenResponse: cachedQueryResult,
      memorySearchResult: 'Query Cache Hit (0 Requests)',
    };
  }

  // TIER 2: CHECK RECENT CAMERA CONTEXT (0 Gemini Requests)
  // Handles: "What did you just see?", "Which phone is the person holding?", "What color is it?"
  const recentAnalyses = aiCacheService.getRecentAnalyses();
  const latestAnalysis = recentAnalyses[0] || (sessionContext.lastAnalysis ? { spokenResponse: sessionContext.lastAnalysis, scene: sessionContext.lastAnalysis } : null);

  if (clean.includes('what did you just see') || clean.includes('what did you see') || clean.includes('what was that')) {
    if (latestAnalysis && latestAnalysis.spokenResponse) {
      const answer = `I just saw: ${latestAnalysis.spokenResponse}`;
      speechControls.speak(answer);
      aiCacheService.cacheQueryResult(clean, answer);
      return {
        handled: true,
        intent: 'RECENT_CONTEXT_RECALL',
        requestsSent: 0,
        cacheHit: false,
        memoryHit: false,
        contextHit: true,
        spokenResponse: answer,
        memorySearchResult: 'Recent Camera Context Hit (0 Requests)',
      };
    }
  }

  // TIER 3: CHECK SMART MEMORY STORAGE (0 Gemini Requests)
  // Handles: "What was written on the white package?", "Where is my bottle?", "What medicine did I scan?", "Did you detect any danger?"
  const memories = memoryStorage.getMemories();
  const memoryMatch = findDirectMemoryMatch(clean, memories);

  if (memoryMatch) {
    let answer = '';
    if (clean.includes('where is') || clean.includes('where was') || clean.includes('where are')) {
      answer = `I last saw your ${memoryMatch.name} at ${memoryMatch.location}. ${memoryMatch.summary || ''}`;
    } else if (clean.includes('what was written') || clean.includes('text on') || clean.includes('read')) {
      answer = `The ${memoryMatch.name} text read: ${memoryMatch.text || memoryMatch.summary}`;
    } else if (clean.includes('medicine') || clean.includes('prescription')) {
      answer = `Your previous medicine scan: ${memoryMatch.name}. ${memoryMatch.summary || memoryMatch.text}`;
    } else if (clean.includes('danger') || clean.includes('hazard')) {
      answer = `Safety alert record at ${memoryMatch.location}: ${memoryMatch.summary}`;
    } else {
      answer = `According to your saved memory of ${memoryMatch.name}: ${memoryMatch.summary || memoryMatch.text}`;
    }

    speechControls.speak(answer);
    aiCacheService.cacheQueryResult(clean, answer);
    return {
      handled: true,
      intent: 'SMART_MEMORY_RECALL',
      requestsSent: 0,
      cacheHit: false,
      memoryHit: true,
      contextHit: false,
      spokenResponse: answer,
      memorySearchResult: `Smart Memory Hit: "${memoryMatch.name}" (0 Requests)`,
    };
  }

  // TIER 4: GEMINI AI INTENT CLASSIFICATION (1 Gemini Request)
  const aiClassification = await classifyIntentWithGemini(clean);
  const intent = aiClassification.intent || 'GENERAL_CONVERSATION';

  // Handle MEMORY_DELETE Intent
  if (intent === 'MEMORY_DELETE') {
    const targetItem = aiClassification.targetItem || clean.replace('forget', '').replace('delete', '').trim();

    const match = memories.find(
      (m) =>
        m.name.toLowerCase().includes(targetItem.toLowerCase()) ||
        m.summary.toLowerCase().includes(targetItem.toLowerCase()) ||
        (m.detectedObjects && m.detectedObjects.some((o) => o.toLowerCase().includes(targetItem.toLowerCase())))
    );

    if (match) {
      memoryStorage.deleteMemory(match.id);
      const confirmMsg = `I have forgotten the memory of ${match.name}.`;
      speechControls.speak(confirmMsg);
      return {
        handled: true,
        intent: 'MEMORY_DELETE',
        requestsSent: 1,
        cacheHit: false,
        memoryHit: true,
        contextHit: false,
        spokenResponse: confirmMsg,
        memorySearchResult: `Deleted memory: ${match.name}`,
      };
    } else {
      const notFoundMsg = `I couldn't find any memory matching "${targetItem}" to forget.`;
      speechControls.speak(notFoundMsg);
      return {
        handled: true,
        intent: 'MEMORY_DELETE',
        requestsSent: 1,
        cacheHit: false,
        memoryHit: false,
        contextHit: false,
        spokenResponse: notFoundMsg,
        memorySearchResult: `No matching memory found for "${targetItem}"`,
      };
    }
  }

  // Handle MEMORY_QUERY / MEMORY_SEARCH / LOCATION_QUERY Intents
  if (intent === 'MEMORY_QUERY' || intent === 'MEMORY_SEARCH' || intent === 'LOCATION_QUERY') {
    const matchingMemories = searchSemanticMemories(clean, memories);

    if (matchingMemories.length > 0) {
      const memoryContextStr = matchingMemories
        .slice(0, 3)
        .map(
          (m) =>
            `[Memory "${m.name}" saved ${m.savedAt} at location "${m.location}"]: Summary: "${m.summary || m.text}". Objects: ${m.detectedObjects?.join(', ')}. Hazards: ${m.safetyAlerts?.join(', ')}`
        )
        .join('; ');

      return {
        handled: false,
        intent,
        requestsSent: 1,
        cacheHit: false,
        memoryHit: true,
        contextHit: false,
        memoryContext: memoryContextStr,
        matchingMemories,
        memorySearchResult: `Passed ${matchingMemories.length} memory records to Gemini Context`,
      };
    }
  }

  return {
    handled: false,
    intent,
    requestsSent: 1,
    cacheHit: false,
    memoryHit: false,
    contextHit: false,
    memoryContext: '',
    memorySearchResult: 'None (Direct Conversation)',
    aiClassification,
  };
};

/**
 * Finds direct memory match from long-term memory records
 */
function findDirectMemoryMatch(query, memories) {
  const clean = query.toLowerCase();

  return memories.find((m) => {
    const nameLower = m.name.toLowerCase();
    const summaryLower = (m.summary || '').toLowerCase();
    const textLower = (m.text || '').toLowerCase();

    if (clean.includes('white package') && (nameLower.includes('package') || textLower.includes('sweet pepper') || summaryLower.includes('sweet pepper'))) {
      return true;
    }
    if (clean.includes('bottle') && (nameLower.includes('bottle') || summaryLower.includes('bottle'))) {
      return true;
    }
    if (clean.includes('glasses') && (nameLower.includes('glasses') || summaryLower.includes('glasses'))) {
      return true;
    }
    if (clean.includes('medicine') && (nameLower.includes('amoxicillin') || nameLower.includes('medicine') || summaryLower.includes('prescription'))) {
      return true;
    }
    if (clean.includes('staircase') || clean.includes('danger') && (m.type === 'Hazard' || m.safetyAlerts?.length > 0)) {
      return true;
    }

    return false;
  });
}

/**
 * Performs semantic matching across indexed long-term memories
 */
function searchSemanticMemories(query, memories) {
  const clean = query.toLowerCase();

  const synonyms = {
    purse: ['wallet', 'bag', 'handbag'],
    wallet: ['purse', 'bag'],
    bottle: ['water bottle', 'cup', 'drink', 'flask'],
    glasses: ['reading glasses', 'spectacles', 'eyewear'],
    keys: ['keychain', 'car keys', 'house keys'],
    medicine: ['pill', 'prescription', 'amoxicillin', 'paracetamol', 'tablet', 'drug'],
    package: ['box', 'parcel', 'container', 'sweet pepper'],
    menu: ['food', 'restaurant', 'dishes', 'meals'],
    danger: ['hazard', 'staircase', 'stair', 'warning', 'obstacle'],
    classroom: ['room', 'school', 'desk', 'chairs'],
  };

  return memories.filter((m) => {
    const textToMatch = `${m.name} ${m.location} ${m.summary} ${m.text} ${m.userQuestion} ${m.detectedObjects?.join(' ')} ${m.safetyAlerts?.join(' ')}`.toLowerCase();

    if (wordsInText(clean, textToMatch)) return true;

    for (const [key, altList] of Object.entries(synonyms)) {
      if (clean.includes(key)) {
        if (altList.some((alt) => textToMatch.includes(alt))) return true;
      }
    }

    return false;
  });
}

function wordsInText(query, text) {
  const words = query
    .replace(/[?.,!]/g, '')
    .split(' ')
    .filter((w) => w.length > 2 && !['where', 'what', 'have', 'seen', 'your', 'from', 'this', 'that'].includes(w));

  if (words.length === 0) return false;
  return words.some((word) => text.includes(word));
}
