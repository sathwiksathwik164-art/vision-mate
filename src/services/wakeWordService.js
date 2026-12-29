/**
 * Wake Word Service for VisionMate AI
 * 
 * Manages Wake-Word state machine, acoustic normalization, wake phrase detection,
 * and seamless coordination with VoiceCoordinator.
 *
 * Engine: BROWSER DEVELOPMENT WAKE-WORD FALLBACK
 * (Local client-side pattern matching over SpeechRecognition audio stream)
 * 
 * IMPORTANT ARCHITECTURE & PRIVACY:
 * - 100% local in-browser execution
 * - Zero external API keys or cloud audio streaming for wake detection
 * - Zero duplicate microphone streams
 */

export const WAKE_WORD_STATES = {
  OFF: 'OFF',
  INITIALIZING: 'INITIALIZING',
  LISTENING: 'LISTENING',
  DETECTED: 'DETECTED',
  SUSPENDED: 'SUSPENDED',
  ERROR: 'ERROR',
};

export const WAKE_WORD_ENGINES = {
  BROWSER_FALLBACK: 'BROWSER DEVELOPMENT WAKE-WORD FALLBACK',
  PORCUPINE_LOCAL: 'PICOVOICE_PORCUPINE_LOCAL',
};

export const WAKE_WORD_ENGINE_INFO = {
  name: WAKE_WORD_ENGINES.BROWSER_FALLBACK,
  type: 'Local Browser Speech Recognition Stream',
  privacy: '100% On-Device / Local Browser Sandbox. No audio uploaded.',
  limitations: 'Active only while VisionMate browser tab is open and microphone permission is granted. Browser tabs cannot run wake detection when closed or OS-suspended.',
};

/**
 * Normalizes speech for wake phrase matching
 */
export const normalizeWakeText = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = rawText.toLowerCase().trim();

  // Normalize unicode quotes and apostrophes
  text = text.replace(/[\u2018\u2019\u201B\u2032\u0060\u00B4]/g, "'");
  text = text.replace(/[\u201C\u201D\u201F\u2033]/g, '"');

  // Strip punctuation and ellipses
  text = text.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, ' ');

  // Phonetic corrections for common browser STT acoustic transcriptions
  text = text.replace(/\bvision\s*(made|met|maid|mate|m8|meat|meet)\b/gi, 'visionmate');
  text = text.replace(/\bvisual\s*(made|met|maid|mate|m8)\b/gi, 'visionmate');
  text = text.replace(/\bhigh\s*visionmate\b/gi, 'hi visionmate');
  text = text.replace(/\bhay\s*visionmate\b/gi, 'hey visionmate');
  text = text.replace(/\beye\s*visionmate\b/gi, 'hi visionmate');
  text = text.replace(/\ba\s+visionmate\b/gi, 'hey visionmate');
  text = text.replace(/\bthe\s+visionmate\b/gi, 'hey visionmate');
  text = text.replace(/\bokay\s+visionmate\b/gi, 'ok visionmate');
  text = text.replace(/\bhey\s+vision\s+mate\b/gi, 'hey visionmate');
  text = text.replace(/\bhi\s+vision\s+mate\b/gi, 'hi visionmate');
  text = text.replace(/\bok\s+vision\s+mate\b/gi, 'ok visionmate');
  text = text.replace(/\bokay\s+vision\s+mate\b/gi, 'ok visionmate');
  text = text.replace(/\bhello\s+vision\s+mate\b/gi, 'hello visionmate');

  // Collapse spaces
  text = text.replace(/\s+/g, ' ').trim();
  return text;
};

/**
 * Evaluates whether a transcript contains the wake word.
 * Rejects false positives (e.g. "VisionMate is cool", "Can you help me?").
 * Extracts any immediately trailing command if spoken in the same breath.
 * 
 * @param {string} rawTranscript 
 * @returns {{ matched: boolean, wakePhrase: string | null, residualCommand: string | null }}
 */
export const parseWakeWord = (rawTranscript) => {
  if (!rawTranscript || typeof rawTranscript !== 'string') {
    return { matched: false, wakePhrase: null, residualCommand: null };
  }

  const cleaned = normalizeWakeText(rawTranscript);
  if (!cleaned) {
    return { matched: false, wakePhrase: null, residualCommand: null };
  }

  // 1. Strictly match prefixed wake phrases:
  // e.g. "hey visionmate", "hi visionmate", "hay visionmate", "ok visionmate", "okay visionmate", "hello visionmate"
  // Optional leading filler words: "um", "uh", "so"
  const wakePrefixRegex = /^(?:(?:um|uh|so)\s+)?(hey|hi|hay|ok|okay|hello)\s+visionmate(?:\s+(.*))?$/i;
  const prefixMatch = cleaned.match(wakePrefixRegex);

  if (prefixMatch) {
    const wakePrefix = `${prefixMatch[1]} visionmate`.toLowerCase();
    const residual = (prefixMatch[2] || '').trim();
    return {
      matched: true,
      wakePhrase: wakePrefix,
      residualCommand: residual,
    };
  }

  // 2. Standalone "visionmate" wake invocation or direct address:
  // e.g. "visionmate", "visionmate what is in front of me", "visionmate help"
  // Exclude false positive statements: "visionmate is ...", "visionmate was ..."
  if (cleaned === 'visionmate') {
    return {
      matched: true,
      wakePhrase: 'visionmate',
      residualCommand: '',
    };
  }

  const directRegex = /^visionmate\s+(.*)$/i;
  const directMatch = cleaned.match(directRegex);
  if (directMatch && directMatch[1]) {
    const residual = directMatch[1].trim();
    // Reject informational false positives like "visionmate is cool", "visionmate was founded in..."
    const falsePositivePrefixes = ['is ', 'was ', 'are ', 'has ', 'does '];
    if (falsePositivePrefixes.some((p) => residual.startsWith(p))) {
      return { matched: false, wakePhrase: null, residualCommand: null };
    }
    return {
      matched: true,
      wakePhrase: 'visionmate',
      residualCommand: residual,
    };
  }

  return { matched: false, wakePhrase: null, residualCommand: null };
};

/**
 * Validates if a phrase is an unrelated utterance that must NOT activate the assistant.
 */
export const isUnrelatedSpeech = (rawTranscript) => {
  const result = parseWakeWord(rawTranscript);
  return !result.matched;
};

export default {
  WAKE_WORD_STATES,
  WAKE_WORD_ENGINES,
  WAKE_WORD_ENGINE_INFO,
  normalizeWakeText,
  parseWakeWord,
  isUnrelatedSpeech,
};
