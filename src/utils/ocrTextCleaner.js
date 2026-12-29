/**
 * Accessibility OCR Text Cleaning, Safety Analysis & Document Chunking
 * for VisionMate AI (Phase 4 Specification)
 * 
 * Cleans optical character recognition artifacts, preserves critical medical/numerical data,
 * detects medication packaging with strict safety boundaries, and chunks long documents
 * for natural, conversational text-to-speech.
 */

// Common medication keywords and units
const MEDICATION_INDICATORS = [
  'tablets', 'tablet', 'capsules', 'capsule', 'mg', 'mcg', 'ml', 'usp', 'ip',
  'dosage', 'dose', 'prescription', 'rx only', 'daily', 'twice daily',
  'paracetamol', 'amoxicillin', 'ibuprofen', 'aspirin', 'metformin', 'atorvastatin',
  'omeprazole', 'ciprofloxacin', 'azithromycin', 'cough syrup', 'ointment',
  'expiration', 'exp date', 'exp:', 'mfg date', 'mfg:', 'batch no', 'lot no',
  'keep out of reach of children', 'store below', 'take with food',
];

/**
 * Cleans raw OCR text output from AI / Vision engine.
 * 
 * @param {string} rawText - Unfiltered OCR text
 * @returns {{
 *   cleanedText: string,
 *   isLegible: boolean,
 *   isMedication: boolean,
 *   hasWarnings: boolean,
 *   sections: string[],
 *   spokenSummary: string,
 * }}
 */
export function cleanOcrText(rawText) {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return {
      cleanedText: '',
      isLegible: false,
      isMedication: false,
      hasWarnings: false,
      sections: [],
      spokenSummary: "No readable text found in this view.",
    };
  }

  let text = rawText;

  // 1. Normalize line breaks and tabs
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  text = text.replace(/\t/g, ' ');

  // 2. Fix broken hyphenated line wraps (e.g. "prescrip-\ntion" -> "prescription")
  text = text.replace(/(\b[a-zA-Z]{2,})-\s*\n\s*([a-zA-Z]{2,}\b)/g, '$1$2');

  // 3. Remove obvious OCR symbol noise & isolated punctuation borders
  text = text.replace(/^(?:[|~_—–•*#\^=<>]+\s*)+/gm, '');
  text = text.replace(/(?:\s*[|~_—–•*#\^=<>]+)+$/gm, '');
  text = text.replace(/_{2,}/g, ' ');
  text = text.replace(/~{2,}/g, ' ');
  text = text.replace(/(?:\|\s*){2,}/g, ' ');

  // 4. Remove excessive repeated punctuation (e.g., "???" -> "?", "!!!!" -> "!")
  text = text.replace(/\?{2,}/g, '?');
  text = text.replace(/!{2,}/g, '!');
  text = text.replace(/\.{4,}/g, '...');

  // 5. Clean optical scanner tripled characters (e.g. "aaand" -> "and", "tthe" -> "the")
  // Do NOT collapse valid doubles like "book", "coffee", "milligram", "letter"
  text = text.replace(/([a-zA-Z])\1{2,}/g, '$1$1');

  // 6. Clean excessive whitespace per line and collapse 3+ empty lines to 1
  text = text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n');
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  // 7. Check legibility: Must have at least 2 words or a clear number/date/price
  const words = text.split(/\s+/).filter((w) => w.length > 1);
  const hasNumbers = /\d+/.test(text);

  if (words.length < 2 && !hasNumbers) {
    return {
      cleanedText: '',
      isLegible: false,
      isMedication: false,
      hasWarnings: false,
      sections: [],
      spokenSummary: "I may not have read that clearly. Please move the camera closer and try again.",
    };
  }

  // 8. Check for medication packaging & safety alerts
  const lowerText = text.toLowerCase();
  const isMedication = MEDICATION_INDICATORS.some((kw) => lowerText.includes(kw));
  const hasWarnings = lowerText.includes('warning') || lowerText.includes('caution') || lowerText.includes('danger');

  // 9. Chunk into readable sections for TTS
  const sections = chunkTextForSpeech(text);

  // 10. Generate spoken summary tailored for blind users
  let spokenSummary = '';

  if (isMedication) {
    // Section 10: Strict Medicine Label Safety
    spokenSummary = `Medication label detected: ${sections[0]}. Note: VisionMate does not provide medical advice. Please verify exact dosage with a doctor or pharmacist.`;
  } else if (sections.length > 1) {
    // Section 9: Long Document Reading
    spokenSummary = `This is a long document with ${sections.length} parts. Part 1: ${sections[0]}. Say continue when you want the next part.`;
  } else {
    spokenSummary = text;
  }

  return {
    cleanedText: text,
    isLegible: true,
    isMedication,
    hasWarnings,
    sections,
    spokenSummary,
  };
}

/**
 * Chunks text into natural sections (approx 35-50 words per section)
 * preserving paragraph boundaries and sentence ends.
 */
export function chunkTextForSpeech(text, maxWordsPerChunk = 45) {
  if (!text) return [];

  // If text is short, return as a single section
  const totalWords = text.split(/\s+/).filter(Boolean);
  if (totalWords.length <= maxWordsPerChunk) {
    return [text.trim()];
  }

  // Split first by double line breaks (paragraphs)
  const rawParagraphs = text.split(/\n\s*\n/).filter((p) => p.trim());
  const chunks = [];
  let currentChunkWords = [];

  for (const para of rawParagraphs) {
    const paraWords = para.split(/\s+/).filter(Boolean);

    // If paragraph alone is larger than maxWordsPerChunk, split by sentences
    if (paraWords.length > maxWordsPerChunk) {
      if (currentChunkWords.length > 0) {
        chunks.push(currentChunkWords.join(' '));
        currentChunkWords = [];
      }

      const sentences = para.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [para];
      let subChunkWords = [];

      for (const sent of sentences) {
        const sentWords = sent.trim().split(/\s+/).filter(Boolean);
        if (subChunkWords.length + sentWords.length > maxWordsPerChunk && subChunkWords.length > 0) {
          chunks.push(subChunkWords.join(' '));
          subChunkWords = [...sentWords];
        } else {
          subChunkWords.push(...sentWords);
        }
      }
      if (subChunkWords.length > 0) {
        chunks.push(subChunkWords.join(' '));
      }
    } else {
      if (currentChunkWords.length + paraWords.length > maxWordsPerChunk && currentChunkWords.length > 0) {
        chunks.push(currentChunkWords.join(' '));
        currentChunkWords = [...paraWords];
      } else {
        currentChunkWords.push(...paraWords);
      }
    }
  }

  if (currentChunkWords.length > 0) {
    chunks.push(currentChunkWords.join(' '));
  }

  return chunks.length > 0 ? chunks : [text.trim()];
}

/**
 * Extracts specific targets for voice OCR query modes (Requirement 17):
 * "Read the heading", "Read the number", "Read the price", "Read the warning"
 * 
 * @param {string} text - Cleaned OCR text
 * @param {'HEADING' | 'NUMBER' | 'PRICE' | 'WARNING' | 'EVERYTHING'} mode
 * @returns {string} - Spoken readout for target mode
 */
export function extractOcrTarget(text, mode = 'EVERYTHING') {
  if (!text) return "No text available.";

  switch (mode) {
    case 'HEADING': {
      // First line or lines in ALL CAPS / title case
      const lines = text.split('\n').filter((l) => l.trim().length > 2);
      if (lines.length > 0) {
        const heading = lines[0];
        return `The heading reads: ${heading}`;
      }
      return "No heading identified in the document.";
    }

    case 'PRICE': {
      // Matches currencies: $, €, £, ₹, ¥, or words like USD, EUR, INR, dollars
      const priceRegex = /([$€£₹¥]\s*\d+(?:[.,]\d{2})?|\b\d+(?:[.,]\d{2})?\s*(?:dollars|cents|rupees|pounds|euros|inr|usd|eur)\b)/gi;
      const matches = text.match(priceRegex);
      if (matches && matches.length > 0) {
        const uniquePrices = [...new Set(matches)];
        return `Identified price: ${uniquePrices.join(', ')}.`;
      }
      return "No price or currency amounts detected.";
    }

    case 'NUMBER': {
      // Matches phone numbers, quantities, ID numbers, percentages
      const numberRegex = /(\+?\d[\d\s\-\(\)]{6,}\d|\b\d+(?:\.\d+)?(?:\s*(?:mg|ml|mcg|kg|g|%|units|pcs))?\b)/gi;
      const matches = text.match(numberRegex);
      if (matches && matches.length > 0) {
        const keyNumbers = matches.slice(0, 5);
        return `Numbers detected: ${keyNumbers.join(', ')}.`;
      }
      return "No specific numbers detected.";
    }

    case 'WARNING': {
      // Lines or sentences containing warning/caution/danger
      const lines = text.split(/\n|\.\s+/);
      const warningLines = lines.filter((l) =>
        /warning|caution|danger|alert|important|keep out|do not/i.test(l)
      );
      if (warningLines.length > 0) {
        return `Warning notice: ${warningLines.join('. ')}.`;
      }
      return "No warning notices detected on this document.";
    }

    case 'EVERYTHING':
    default:
      return text;
  }
}

export default cleanOcrText;
