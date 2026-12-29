import { SYSTEM_PROMPTS } from '../utils/promptTemplates.js';
import { aiCacheService } from './aiCacheService.js';

export const GEMINI_MODEL = 'gemini-flash-latest';

/**
 * Real Gemini Multimodal Vision & Speech Synthesis Service.
 * Integrated with aiCacheService for 0-request cache hits.
 * Handles HTTP 429 (Too Many Requests) quota limits gracefully without retries.
 */
export const analyzeWithGemini = async ({
  base64Image = null,
  prompt = SYSTEM_PROMPTS.UNIFIED_COMPANION,
  mimeType = 'image/jpeg',
  previousContext = '',
  bypassCache = false,
}) => {
  const apiKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) || (typeof process !== 'undefined' && process.env?.VITE_GEMINI_API_KEY) || '';

  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    const errorMsg = 'Vision analysis authentication failed.';
    console.error('[VISION-ERROR] exact error: Gemini API Key is missing or unconfigured.');
    console.error('[VISION-ERROR] HTTP status: 401');
    console.error('[VISION-ERROR] response body: {"error": "API_KEY_MISSING"}');
    console.error('[VISION-ERROR] stack/context: geminiService.js analyzeWithGemini');
    return {
      success: false,
      apiKeyMissing: true,
      error: errorMsg,
      rawError: 'API_KEY_MISSING',
      httpStatus: 401,
      errorBody: '{"error": "API_KEY_MISSING"}',
    };
  }

  // 1. TIER 1: Check In-Memory Image Cache (Unless bypassCache is requested, Section 9)
  if (base64Image && !bypassCache) {
    const cachedResult = aiCacheService.getCachedImageResult(base64Image);
    if (cachedResult) {
      console.log('[VISION-DEBUG] AI cache hit for current frame');
      return {
        success: true,
        ...cachedResult,
        isCached: true,
        requestsSent: 0,
      };
    }
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
    console.log(`[VISION-DEBUG] request started: POST https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`);

    const contentsParts = [];

    let fullPrompt = prompt;
    if (previousContext) {
      fullPrompt += `\n[Previous Context]: ${previousContext}`;
    }

    contentsParts.push({ text: fullPrompt });

    if (base64Image) {
      let cleanBase64 = '';
      let effectiveMime = mimeType;

      if (typeof base64Image === 'object' && base64Image !== null) {
        cleanBase64 = base64Image.base64Data || (base64Image.fullDataUrl ? base64Image.fullDataUrl.split(',')[1] : '');
        if (base64Image.mimeType) effectiveMime = base64Image.mimeType;
      } else if (typeof base64Image === 'string') {
        cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
        const match = base64Image.match(/^data:([^;]+);base64,/);
        if (match) effectiveMime = match[1];
      }

      contentsParts.push({
        inline_data: {
          mime_type: effectiveMime,
          data: cleanBase64,
        },
      });
    }

    const maxAttempts = 3;
    const retryDelays = [1000, 2000, 4000];
    let response = null;
    let attemptsMade = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      attemptsMade = attempt;
      console.log(`[VISION-DEBUG] request started (attempt ${attempt}/${maxAttempts}): POST https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`);

      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: contentsParts,
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 600,
              responseMimeType: 'application/json',
            },
          }),
        });

        console.log(`[VISION-DEBUG] HTTP status: ${response.status}`);

        if (response.ok) {
          break;
        }

        // Only retry transient 503 or 5xx server errors; do NOT retry 400, 401, 403, 429
        if (response.status >= 500 && attempt < maxAttempts) {
          const delayMs = retryDelays[attempt - 1] || 2000;
          console.warn(`[VISION-WARN] Gemini returned HTTP ${response.status}. Retrying in ${delayMs}ms (attempt ${attempt}/${maxAttempts})...`);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }

        // For client errors (400, 401, 403, etc.) or final attempt, stop retrying
        break;
      } catch (fetchErr) {
        console.error(`[VISION-ERROR] Network error during request: ${fetchErr.message}`);
        if (attempt < maxAttempts) {
          const delayMs = retryDelays[attempt - 1] || 2000;
          console.warn(`[VISION-WARN] Retrying network failure in ${delayMs}ms (attempt ${attempt}/${maxAttempts})...`);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw fetchErr;
      }
    }

    if (!response || !response.ok) {
      const errorData = response ? await response.json().catch(() => ({})) : {};
      const rawErrorText = JSON.stringify(errorData);
      const reason = errorData.error?.details?.[0]?.reason || errorData.error?.status || '';
      const apiMsg = errorData.error?.message || (response ? `API HTTP ${response.status}` : 'Request failed');

      console.error(`[VISION-ERROR] exact error: ${apiMsg}`);
      console.error(`[VISION-ERROR] HTTP status: ${response ? response.status : 500}`);
      console.error(`[VISION-ERROR] response body: ${rawErrorText}`);
      console.error(`[VISION-ERROR] stack/context: geminiService.js -> ${GEMINI_MODEL} generateContent`);

      // Categorize into specific Section 12 diagnostic user messages
      let userFriendlyError = "I couldn't analyze the camera image right now.";
      let spokenError = userFriendlyError;

      if (response && (response.status === 401 || response.status === 403 || reason === 'API_KEY_INVALID' || apiMsg.toLowerCase().includes('api key'))) {
        userFriendlyError = "Vision analysis authentication failed.";
        spokenError = userFriendlyError;
      } else if (response && (response.status === 429 || apiMsg.toLowerCase().includes('quota') || apiMsg.toLowerCase().includes('resource_exhausted'))) {
        userFriendlyError = "Vision analysis is temporarily unavailable.";
        spokenError = userFriendlyError;
      } else if (response && response.status === 400 && apiMsg.toLowerCase().includes('invalid image')) {
        userFriendlyError = "I couldn't process the camera image.";
        spokenError = userFriendlyError;
      } else if (response && response.status >= 500) {
        userFriendlyError = "Gemini is temporarily busy. Please try again.";
        spokenError = "Gemini is temporarily busy. Please try again.";
      }

      return {
        success: false,
        apiKeyMissing: reason === 'API_KEY_INVALID' || (response && response.status === 401),
        requestsSent: attemptsMade,
        error: userFriendlyError,
        spokenResponse: spokenError,
        rawError: apiMsg,
        httpStatus: response ? response.status : 500,
        errorBody: rawErrorText,
      };
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    console.log(`[VISION-DEBUG] response received`);
    console.log(`[VISION-DEBUG] response size: ${JSON.stringify(data).length} chars`);

    if (rawText) {
      console.log(`[VISION-DEBUG] parsed text: ${rawText.substring(0, 120)}...`);
      console.log(`[VISION-DEBUG] analysis completed`);
      const parsed = parseGeminiJsonResponse(rawText);

      // Cache result for future zero-request hits
      if (base64Image) {
        aiCacheService.cacheImageResult(base64Image, parsed);
      }

      return {
        success: true,
        ...parsed,
        isCached: false,
        requestsSent: 1,
        modelUsed: GEMINI_MODEL,
        httpStatus: 200,
      };
    } else {
      console.error('[VISION-ERROR] exact error: Gemini API returned empty candidate response.');
      console.error('[VISION-ERROR] HTTP status: 200');
      console.error('[VISION-ERROR] response body:', JSON.stringify(data));
      console.error('[VISION-ERROR] stack/context: geminiService.js empty response');
      return {
        success: false,
        apiKeyMissing: false,
        requestsSent: 1,
        error: "I couldn't process the camera image.",
        rawError: 'EMPTY_CANDIDATE_RESPONSE',
        httpStatus: 200,
        errorBody: JSON.stringify(data),
      };
    }
  } catch (err) {
    const isNetworkError = err.message.toLowerCase().includes('fetch') || err.message.toLowerCase().includes('network');
    const isTimeout = err.message.toLowerCase().includes('timeout') || err.name === 'AbortError';

    console.error(`[VISION-ERROR] exact error: ${err.message}`);
    console.error(`[VISION-ERROR] HTTP status: ${isTimeout ? 408 : isNetworkError ? 503 : 'ERR'}`);
    console.error(`[VISION-ERROR] response body: ${JSON.stringify({ error: err.message, stack: err.stack })}`);
    console.error(`[VISION-ERROR] stack/context: geminiService.js catch block`);

    let userFriendlyError = "I couldn't analyze the camera image right now.";
    if (isTimeout) {
      userFriendlyError = "Vision analysis timed out.";
    } else if (isNetworkError) {
      userFriendlyError = "I can't reach the vision service right now.";
    }

    return {
      success: false,
      apiKeyMissing: false,
      requestsSent: 1,
      error: userFriendlyError,
      rawError: err.message,
      httpStatus: isTimeout ? 408 : isNetworkError ? 503 : 500,
      errorBody: JSON.stringify({ message: err.message }),
    };
  }
};

/**
 * Classifies user voice speech intent using Gemini Flash
 */
export const classifyIntentWithGemini = async (transcript) => {
  const apiKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) || (typeof process !== 'undefined' && process.env?.VITE_GEMINI_API_KEY) || '';

  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return { intent: 'GENERAL_CONVERSATION', confidence: 0.8 };
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

    const promptText = `${SYSTEM_PROMPTS.INTENT_CLASSIFIER}\n\n[User Transcript]: "${transcript}"`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 200,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      return { intent: 'GENERAL_CONVERSATION', confidence: 0.8 };
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (rawText) {
      let clean = rawText.trim();
      if (clean.startsWith('```')) {
        clean = clean.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '').trim();
      }
      const json = JSON.parse(clean);
      return {
        intent: json.intent || 'GENERAL_CONVERSATION',
        confidence: json.confidence || 0.95,
        targetItem: json.targetItem || '',
        reason: json.reason || '',
      };
    }
  } catch (e) {
    console.warn('[Gemini Intent Classification Warning]:', e);
  }

  return { intent: 'GENERAL_CONVERSATION', confidence: 0.8 };
};

/**
 * Parses JSON response from Gemini internally and sanitizes spoken text.
 */
function parseGeminiJsonResponse(rawText) {
  let clean = rawText.trim();

  if (clean.startsWith('```')) {
    clean = clean.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '').trim();
  }

  try {
    const json = JSON.parse(clean);

    const intent = json.intent || 'scene';
    const scene = json.scene || '';
    const objects = Array.isArray(json.objects) ? json.objects.filter(Boolean) : [];
    const text = json.text || '';
    const hazards = Array.isArray(json.hazards) ? json.hazards.filter(Boolean) : [];

    let spokenResponse = sanitizeSpokenText(json.spokenResponse || '');

    if (hazards.length > 0 && !spokenResponse.toLowerCase().startsWith('warning')) {
      spokenResponse = `Warning. ${hazards.join('. ')}. ${spokenResponse}`;
    }

    if (!spokenResponse) {
      spokenResponse = scene || text || (objects.length > 0 ? `I see ${objects.join(', ')}.` : 'Analysis complete.');
    }

    return {
      intent,
      scene,
      objects,
      text,
      hazards,
      spokenResponse,
    };
  } catch (e) {
    const cleanSpoken = sanitizeSpokenText(clean);
    const isHazard = cleanSpoken.toLowerCase().includes('warning') || cleanSpoken.toLowerCase().includes('hazard');
    return {
      intent: isHazard ? 'hazard' : 'scene',
      scene: cleanSpoken,
      objects: [],
      text: '',
      hazards: isHazard ? ['Hazard detected in view'] : [],
      spokenResponse: isHazard ? `Warning. ${cleanSpoken}` : cleanSpoken,
    };
  }
}

/**
 * Removes any residual JSON syntax, curly braces, quotes, or keys from spoken text
 */
function sanitizeSpokenText(input) {
  if (!input) return '';
  let sanitized = input;

  if (sanitized.includes('{') || sanitized.includes('}')) {
    sanitized = sanitized.replace(/\{|\}/g, '');
    sanitized = sanitized.replace(/"(intent|scene|objects|text|hazards|spokenResponse)":/gi, '');
    sanitized = sanitized.replace(/"/g, '');
  }

  return sanitized.trim();
}
