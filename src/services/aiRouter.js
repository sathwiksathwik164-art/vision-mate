import { aiCacheService } from './aiCacheService.js';
import { memoryStorage } from './memoryStorage.js';
import { analyzeWithGemini, classifyIntentWithGemini, GEMINI_MODEL } from './geminiService.js';
import { SYSTEM_PROMPTS } from '../utils/promptTemplates.js';
import { cleanAndNormalizeTranscript } from '../utils/voiceCommandRouter.js';
import { compressImageForGemini } from '../utils/imageCompression.js';
import { ROUTES } from '../constants/routes.js';

/**
 * SINGLE CENTRALIZED AI ENTRY POINT FOR VISIONMATE AI
 * Enforces the 5-Tier Decision Cascade:
 * Tier 1: AI Cache
 * Tier 2: Recent Camera Context & Viewfinder Memory
 * Tier 3: Smart Long-Term Memory Storage (Semantic & Medicine Recall)
 * Tier 4: Conversation History & Pronoun References
 * Tier 5: Gemini API (Invoked ONLY if Tiers 1-4 return no local answer)
 */
export const aiRouter = {
  async processRequest({
    type = 'CAMERA', // 'CAMERA' | 'OCR' | 'VOICE' | 'MEMORY'
    image = null,
    transcript = '',
    context = {},
    metadata = {},
  }) {
    const startTime = Date.now();
    const interactionId = `ai_${type.toLowerCase()}_${startTime}`;
    const componentName = metadata.component || `${type}_View`;

    let cacheHit = false;
    let contextHit = false;
    let memoryHit = false;
    let conversationHit = false;
    let requestsSent = 0;
    let responseSource = 'Local Intelligence';
    let finalResult = null;

    const normalizedTranscript = cleanAndNormalizeTranscript(transcript);

    // =========================================================================
    // VOICE NAVIGATION INTENT DETECTION (0 Gemini Requests)
    // =========================================================================
    if (type === 'VOICE' && normalizedTranscript) {
      const navTarget = checkVoiceNavigationIntent(normalizedTranscript);
      if (navTarget) {
        return {
          success: true,
          spokenResponse: `Opening ${navTarget.name}...`,
          summary: `Navigating to ${navTarget.name}`,
          intent: 'NAVIGATION',
          targetRoute: navTarget.route,
          requestsSent: 0,
          cacheHit: false,
          memoryHit: false,
          contextHit: false,
          conversationHit: false,
          responseSource: 'Local Navigation Engine',
          responseTime: Date.now() - startTime,
        };
      }
    }

    // =========================================================================
    // TIER 1: IN-MEMORY AI CACHE CHECK (0 Gemini Requests)
    // =========================================================================
    if (image) {
      const cachedImageResult = aiCacheService.getCachedImageResult(image);
      if (cachedImageResult) {
        cacheHit = true;
        responseSource = 'AI Cache';
        finalResult = {
          success: true,
          ...cachedImageResult,
          isCached: true,
        };
      }
    } else if (normalizedTranscript) {
      const cachedQueryResult = aiCacheService.getCachedQueryResult(normalizedTranscript);
      if (cachedQueryResult) {
        cacheHit = true;
        responseSource = 'AI Cache';
        finalResult = {
          success: true,
          spokenResponse: cachedQueryResult,
          summary: cachedQueryResult,
          intent: 'CACHED_QUERY',
          objects: [],
          hazards: [],
          text: '',
          isCached: true,
        };
      }
    }

    // =========================================================================
    // TIER 2: RECENT CAMERA CONTEXT & LATEST ANALYSIS (0 Gemini Requests)
    // =========================================================================
    if (!finalResult && normalizedTranscript) {
      const recentAnalyses = aiCacheService.getRecentAnalyses();
      const latestAnalysis = recentAnalyses[0] || (context.lastAnalysis ? { spokenResponse: context.lastAnalysis, scene: context.lastAnalysis } : null);

      if (latestAnalysis && (latestAnalysis.spokenResponse || latestAnalysis.scene || latestAnalysis.objects?.length)) {
        const fullSceneText = (latestAnalysis.spokenResponse || latestAnalysis.scene || '').trim();
        const objectsList = latestAnalysis.objects || [];

        // Follow-up: "What is on the left?"
        if (
          normalizedTranscript.includes('on the left') ||
          normalizedTranscript.includes('to the left') ||
          normalizedTranscript.includes('on my left') ||
          normalizedTranscript.includes('to my left')
        ) {
          contextHit = true;
          responseSource = 'Recent Camera Context';
          // Find sentence or phrase mentioning left
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const leftSentence = sentences.find((s) => s.toLowerCase().includes('left'));
          const spokenText = leftSentence
            ? leftSentence.endsWith('.') ? leftSentence : `${leftSentence}.`
            : "I did not detect any objects on your left in the latest camera view.";

          finalResult = {
            success: true,
            spokenResponse: spokenText,
            summary: spokenText,
            intent: 'RECENT_CONTEXT_RECALL',
            objects: latestAnalysis.objects || [],
            isCached: false,
          };
          aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
        }
        // Follow-up: "What is on the right?"
        else if (
          normalizedTranscript.includes('on the right') ||
          normalizedTranscript.includes('to the right') ||
          normalizedTranscript.includes('on my right') ||
          normalizedTranscript.includes('to my right')
        ) {
          contextHit = true;
          responseSource = 'Recent Camera Context';
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const rightSentence = sentences.find((s) => s.toLowerCase().includes('right'));
          const spokenText = rightSentence
            ? rightSentence.endsWith('.') ? rightSentence : `${rightSentence}.`
            : "I did not detect any objects on your right in the latest camera view.";

          finalResult = {
            success: true,
            spokenResponse: spokenText,
            summary: spokenText,
            intent: 'RECENT_CONTEXT_RECALL',
            objects: latestAnalysis.objects || [],
            isCached: false,
          };
          aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
        }
        // Follow-up: "Is there a person?"
        else if (
          normalizedTranscript.includes('is there a person') ||
          normalizedTranscript.includes('see a person') ||
          normalizedTranscript.includes('any person') ||
          normalizedTranscript.includes('there a person')
        ) {
          contextHit = true;
          responseSource = 'Recent Camera Context';
          const lowerText = fullSceneText.toLowerCase();
          const hasPerson = lowerText.includes('person') || lowerText.includes('someone') || lowerText.includes('people') || objectsList.some((o) => o.toLowerCase().includes('person'));
          let spokenText;
          if (hasPerson) {
            const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
            const personSentence = sentences.find((s) => s.toLowerCase().includes('person') || s.toLowerCase().includes('someone'));
            spokenText = personSentence
              ? `Yes, ${personSentence.toLowerCase().startsWith('i ') ? personSentence : personSentence.toLowerCase()}.`
              : "Yes, there is a person visible in the scene.";
          } else {
            spokenText = "No person was detected in the latest camera view.";
          }

          finalResult = {
            success: true,
            spokenResponse: spokenText,
            summary: spokenText,
            intent: 'RECENT_CONTEXT_RECALL',
            objects: latestAnalysis.objects || [],
            isCached: false,
          };
          aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
        }
        // Follow-up: General recent scene / camera query
        else if (
          normalizedTranscript.includes('what did you just see') ||
          normalizedTranscript.includes('what did you see') ||
          normalizedTranscript.includes('what am i looking at') ||
          normalizedTranscript.includes('what was that') ||
          normalizedTranscript.includes('which phone') ||
          normalizedTranscript.includes('what color is it') ||
          normalizedTranscript.includes('what tablet did i show') ||
          normalizedTranscript.includes('what medicine did i show')
        ) {
          contextHit = true;
          responseSource = 'Recent Camera Context';
          const spokenText = latestAnalysis.spokenResponse
            ? `I just saw: ${latestAnalysis.spokenResponse}`
            : `I saw ${latestAnalysis.objects?.join(', ')}.`;

          finalResult = {
            success: true,
            spokenResponse: spokenText,
            summary: spokenText,
            intent: 'RECENT_CONTEXT_RECALL',
            objects: latestAnalysis.objects || [],
            hazards: latestAnalysis.hazards || [],
            text: latestAnalysis.text || '',
            isCached: false,
          };
          aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
        }
        // Follow-up: "Tell me about the chair"
        else if (normalizedTranscript.includes('about the ') || normalizedTranscript.includes('about a ')) {
          const target = normalizedTranscript.replace(/^.*about\s+(?:the|a|an)?\s*/i, '').trim();
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const objSentence = sentences.find((s) => s.toLowerCase().includes(target.toLowerCase()));
          const spokenText = objSentence ? (objSentence.endsWith('.') ? objSentence : `${objSentence}.`) : `I don't see a ${target} in the latest camera view.`;

          contextHit = true;
          responseSource = 'Recent Camera Context';
          finalResult = {
            success: true,
            spokenResponse: spokenText,
            summary: spokenText,
            intent: 'RECENT_CONTEXT_RECALL',
            objects: latestAnalysis.objects || [],
            isCached: false,
          };
          aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
        }
        // Follow-up: "Is there anything in front of me?"
        else if (normalizedTranscript.includes('anything in front') || normalizedTranscript.includes('directly in front')) {
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const frontSentence = sentences.find((s) => s.toLowerCase().includes('front') || s.toLowerCase().includes('ahead'));
          const spokenText = frontSentence ? (frontSentence.endsWith('.') ? frontSentence : `${frontSentence}.`) : `In front of you: ${fullSceneText}`;

          contextHit = true;
          responseSource = 'Recent Camera Context';
          finalResult = {
            success: true,
            spokenResponse: spokenText,
            summary: spokenText,
            intent: 'RECENT_CONTEXT_RECALL',
            objects: latestAnalysis.objects || [],
            isCached: false,
          };
          aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
        }
      }
    }

    // =========================================================================
    // TIER 3: SMART MEMORY STORAGE CHECK (0 Gemini Requests)
    // =========================================================================
    if (!finalResult && normalizedTranscript) {
      const memories = memoryStorage.getMemories();
      const memoryMatch = findDirectMemoryMatch(normalizedTranscript, memories);

      if (memoryMatch) {
        memoryHit = true;
        responseSource = 'Smart Memory';
        let spokenText = '';

        if (normalizedTranscript.includes('medicine') || normalizedTranscript.includes('tablet') || normalizedTranscript.includes('pill')) {
          spokenText = `The medicine tablet you showed me was ${memoryMatch.name}. ${memoryMatch.summary || memoryMatch.text || ''}`;
        } else if (normalizedTranscript.includes('where is') || normalizedTranscript.includes('where was') || normalizedTranscript.includes('where are')) {
          spokenText = `I last saw your ${memoryMatch.name} at ${memoryMatch.location}. ${memoryMatch.summary || ''}`;
        } else if (normalizedTranscript.includes('what was written') || normalizedTranscript.includes('text on') || normalizedTranscript.includes('read')) {
          spokenText = `The ${memoryMatch.name} text read: ${memoryMatch.text || memoryMatch.summary}`;
        } else if (normalizedTranscript.includes('danger') || normalizedTranscript.includes('hazard')) {
          spokenText = `Safety alert record at ${memoryMatch.location}: ${memoryMatch.summary}`;
        } else {
          spokenText = `According to your saved memory of ${memoryMatch.name}: ${memoryMatch.summary || memoryMatch.text}`;
        }

        finalResult = {
          success: true,
          spokenResponse: spokenText,
          summary: spokenText,
          intent: 'SMART_MEMORY_RECALL',
          objects: memoryMatch.detectedObjects || [],
          hazards: memoryMatch.safetyAlerts || [],
          text: memoryMatch.text || '',
          isCached: false,
        };
        aiCacheService.cacheQueryResult(normalizedTranscript, spokenText);
      }
    }

    // =========================================================================
    // TIER 4: CONVERSATION HISTORY & PRONOUN REPEAT CHECK (0 Gemini Requests)
    // =========================================================================
    if (!finalResult && normalizedTranscript) {
      if (
        normalizedTranscript === 'repeat' ||
        normalizedTranscript.includes('repeat that') ||
        normalizedTranscript.includes('say that again') ||
        normalizedTranscript.includes('repeat your previous answer')
      ) {
        conversationHit = true;
        responseSource = 'Conversation History';
        const spokenText = metadata.lastSpokenText || 'No previous conversation answer to repeat.';
        finalResult = {
          success: true,
          spokenResponse: spokenText,
          summary: spokenText,
          intent: 'CONVERSATION_REPEAT',
          objects: [],
          hazards: [],
          text: '',
          isCached: false,
        };
      }
    }

    // =========================================================================
    // TIER 5: GEMINI API CALL (Invoked ONLY if Tiers 1-4 return no answer)
    // =========================================================================
    if (!finalResult) {
      requestsSent = 1;
      responseSource = 'Gemini API';

      if (type === 'VOICE' && !image) {
        const intentResult = await classifyIntentWithGemini(normalizedTranscript);
        const memories = memoryStorage.getMemories();

        if (intentResult.intent === 'MEMORY_DELETE') {
          const target = intentResult.targetItem || normalizedTranscript.replace('forget', '').replace('delete', '').trim();
          const match = memories.find((m) => m.name.toLowerCase().includes(target.toLowerCase()));
          if (match) {
            memoryStorage.deleteMemory(match.id);
            const confirmMsg = `I have forgotten the memory of ${match.name}.`;
            finalResult = {
              success: true,
              spokenResponse: confirmMsg,
              summary: confirmMsg,
              intent: 'MEMORY_DELETE',
              objects: [],
              hazards: [],
              text: '',
              isCached: false,
            };
          }
        }

        if (!finalResult) {
          const memoryContextStr = memories
            .slice(0, 3)
            .map((m) => `[Memory "${m.name}" saved ${m.savedAt}]: Summary: "${m.summary || m.text}". Objects: ${m.detectedObjects?.join(', ')}`)
            .join('; ');

          const prompt = SYSTEM_PROMPTS.VOICE_ASSISTANT_QUERY(normalizedTranscript, memoryContextStr, context.lastAnalysis);
          const geminiRes = await analyzeWithGemini({ base64Image: null, prompt, previousContext: context.lastAnalysis });

          if (geminiRes.success) {
            finalResult = geminiRes;
            aiCacheService.cacheQueryResult(normalizedTranscript, geminiRes.spokenResponse);
          } else {
            finalResult = geminiRes;
          }
        }
      } else {
        console.log('[VISION-DEBUG] router: AI Router Tier 5 Decision Cascade');
        console.log(`[VISION-DEBUG] provider: Google Gemini API (${GEMINI_MODEL})`);

        let compressedData = null;
        if (image) {
          try {
            const compResult = await compressImageForGemini(image, 1280, 1280, 0.6);
            compressedData = compResult?.fullDataUrl || compResult?.base64Data || image;
            const compBytes = Math.round((compressedData.length * 3) / 4);
            console.log(`[VISION-DEBUG] compression result: ${compBytes} bytes (${Math.round(compBytes / 1024)} KB)`);
          } catch (e) {
            console.warn('[AI Router Image Compression Fallback]:', e);
            console.log(`[VISION-DEBUG] compression result: uncompressed fallback (${e.message})`);
          }
        }

        const imageToUpload = compressedData || image;

        let prompt = SYSTEM_PROMPTS.UNIFIED_COMPANION;
        if (type === 'OCR') {
          prompt = SYSTEM_PROMPTS.OCR_MODE(metadata.language || 'English');
        }

        const geminiRes = await analyzeWithGemini({
          base64Image: imageToUpload,
          prompt,
          previousContext: context.lastAnalysis,
          bypassCache: Boolean(metadata.bypassCache),
        });
        finalResult = geminiRes;

        if (!finalResult.success && image) {
          console.warn('[AI Router Vision Analysis Failed]:', finalResult.error || finalResult.rawError);
        }

        if (geminiRes.success && image) {
          aiCacheService.cacheImageResult(image, geminiRes);
          
          // Save structured item into Smart Memory
          const detectedItemName = extractItemTitle(geminiRes);
          memoryStorage.saveMemory({
            name: detectedItemName,
            location: 'Camera Viewfinder',
            text: geminiRes.text,
            summary: geminiRes.spokenResponse,
            type: geminiRes.intent === 'ocr' ? 'Document' : geminiRes.hazards?.length > 0 ? 'Hazard' : 'Scene',
            detectedObjects: geminiRes.objects,
            safetyAlerts: geminiRes.hazards,
            thumbnail: image,
          });
        }
      }
    }

    const responseTime = Date.now() - startTime;

    // =========================================================================
    // DEVELOPMENT MODE DEBUG DASHBOARD LOGGING
    // =========================================================================
    if (Boolean(import.meta?.env?.DEV)) {
      console.log(`================ AI PIPELINE DEBUG ================`);
      console.log(`Interaction ID     : ${interactionId}`);
      console.log(`Interaction Type   : ${type}`);
      console.log(`Component          : ${componentName}`);
      console.log(`Cache Hit          : ${cacheHit ? 'YES (0 Requests)' : 'No'}`);
      console.log(`Memory Hit         : ${memoryHit ? 'YES (0 Requests)' : 'No'}`);
      console.log(`Conversation Hit   : ${conversationHit ? 'YES (0 Requests)' : 'No'}`);
      console.log(`Camera Context Hit : ${contextHit ? 'YES (0 Requests)' : 'No'}`);
      console.log(`Gemini Requests    : ${requestsSent}`);
      console.log(`Gemini Model       : ${GEMINI_MODEL}`);
      console.log(`Request Source     : ${componentName}`);
      console.log(`Response Source    : ${responseSource}`);
      console.log(`Response Time      : ${responseTime}ms`);
      console.log(`Spoken Output      : "${finalResult?.spokenResponse || ''}"`);
      console.log(`==================================================`);
    }

    return {
      ...finalResult,
      requestsSent,
      cacheHit,
      memoryHit,
      contextHit,
      conversationHit,
      responseSource,
      responseTime,
    };
  },
};

/**
 * Voice Navigation Intent Resolver
 */
function checkVoiceNavigationIntent(text) {
  const t = text.toLowerCase();

  if (t.includes('open ocr') || t.includes('ocr reader') || t.includes('document reader') || t.includes('take me to ocr') || t.includes('go to ocr') || t.includes('read a document') || t.includes('text reader')) {
    return { route: ROUTES.OCR, name: 'OCR Text Reader' };
  }
  if (
    t === 'camera' ||
    t === 'open camera' ||
    t === 'open the camera' ||
    t.includes('open the camera') ||
    t.includes('open camera') ||
    t.includes('live camera') ||
    t.includes('vision camera') ||
    t.includes('take me to camera') ||
    t.includes('show camera') ||
    t.includes('show the camera') ||
    t.includes('go to camera') ||
    t.includes('start live vision')
  ) {
    return { route: ROUTES.CAMERA, name: 'Live Vision Camera' };
  }
  if (t.includes('open smart memory') || t.includes('show my memories') || t.includes('go to smart memory') || t.includes('open my memory') || t.includes('open memory')) {
    return { route: ROUTES.MEMORY, name: 'Smart Memory' };
  }
  if (t.includes('open sos') || t.includes('emergency assistance') || t.includes('take me to sos') || t.includes('go to emergency') || t.includes('open emergency')) {
    return { route: ROUTES.EMERGENCY, name: 'SOS Emergency' };
  }
  if (t.includes('go home') || t.includes('open dashboard') || t.includes('take me home')) {
    return { route: '/', name: 'Dashboard' };
  }
  if (t.includes('open settings') || t.includes('accessibility settings')) {
    return { route: ROUTES.SETTINGS, name: 'Settings' };
  }

  return null;
}

/**
 * Extracts clean title for Smart Memory from AI analysis payload
 */
function extractItemTitle(res) {
  if (res.objects && res.objects.length > 0) {
    const mainObj = res.objects[0];
    return mainObj.charAt(0).toUpperCase() + mainObj.slice(1);
  }
  if (res.text && res.text.length > 0) {
    const firstLine = res.text.split('\n')[0].replace(/[^a-zA-Z0-9 ]/g, '').trim();
    if (firstLine.length > 2 && firstLine.length < 30) return firstLine;
  }
  if (res.intent === 'ocr') return 'Extracted Document';
  if (res.hazards && res.hazards.length > 0) return 'Safety Hazard Alert';
  return 'Camera Visual Scan';
}

/**
 * Semantic & Medicine Memory Matcher across stored memories
 */
function findDirectMemoryMatch(query, memories) {
  const clean = query.toLowerCase();

  // 1. Medicine & Tablet Queries
  if (clean.includes('medicine') || clean.includes('tablet') || clean.includes('pill') || clean.includes('prescription')) {
    const match = memories.find((m) =>
      m.name.toLowerCase().includes('paracetamol') ||
      m.name.toLowerCase().includes('aspirin') ||
      m.name.toLowerCase().includes('ibuprofen') ||
      m.name.toLowerCase().includes('amoxicillin') ||
      m.name.toLowerCase().includes('medicine') ||
      m.name.toLowerCase().includes('tablet') ||
      m.type === 'Document' ||
      (m.detectedObjects && m.detectedObjects.some((o) => o.toLowerCase().includes('medicine') || o.toLowerCase().includes('tablet')))
    );
    if (match) return match;
  }

  // 2. Package & Document Text Queries
  if (clean.includes('package') || clean.includes('box') || clean.includes('written on') || clean.includes('text on')) {
    const match = memories.find((m) =>
      m.name.toLowerCase().includes('package') ||
      m.summary.toLowerCase().includes('pepper') ||
      m.text.toLowerCase().includes('pepper') ||
      (m.text && m.text.length > 0)
    );
    if (match) return match;
  }

  // 3. Objects: Phone, Bottle, Glasses
  if (clean.includes('bottle')) {
    const match = memories.find((m) => m.name.toLowerCase().includes('bottle') || m.summary.toLowerCase().includes('bottle'));
    if (match) return match;
  }
  if (clean.includes('phone') || clean.includes('poco')) {
    const match = memories.find((m) => m.name.toLowerCase().includes('phone') || m.summary.toLowerCase().includes('phone') || m.name.toLowerCase().includes('poco'));
    if (match) return match;
  }
  if (clean.includes('glasses')) {
    const match = memories.find((m) => m.name.toLowerCase().includes('glasses') || m.summary.toLowerCase().includes('glasses'));
    if (match) return match;
  }

  // 4. Hazards
  if (clean.includes('danger') || clean.includes('hazard')) {
    const match = memories.find((m) => m.type === 'Hazard' || (m.safetyAlerts && m.safetyAlerts.length > 0));
    if (match) return match;
  }

  // 5. Follow-Up Pronoun References: "it", "that", "the previous one"
  if (clean.includes('written on it') || clean.includes('color was it') || clean.includes('remember it') || clean.includes('what did i just show you')) {
    if (memories.length > 0) return memories[0];
  }

  return null;
}

export default aiRouter;
