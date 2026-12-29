import { useState, useCallback } from 'react';
import { aiRouter } from '../services/aiRouter';

/**
 * Custom hook managing AI analysis requests.
 * Delegates 100% of calls to the single centralized entry point: aiRouter.processRequest().
 * No component or hook calls Gemini directly.
 */
export const useGemini = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  const [parsedResponse, setParsedResponse] = useState(null);

  /**
   * Process AI Request through single centralized entry point: aiRouter
   */
  const processAIRequest = useCallback(async ({
    type = 'CAMERA',
    image = null,
    transcript = '',
    context = {},
    metadata = {},
  }) => {
    setLoading(true);
    setError(null);
    setApiKeyMissing(false);

    try {
      const result = await aiRouter.processRequest({
        type,
        image,
        transcript,
        context,
        metadata,
      });

      if (result.success) {
        setParsedResponse(result);
        return result;
      } else {
        if (result.apiKeyMissing) {
          setApiKeyMissing(true);
        }
        setError(result.error || 'AI processing request failed.');
        return result;
      }
    } catch (err) {
      console.error('[useGemini Hook Error]:', err);
      setError(err.message || 'Network error occurred while processing AI request.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Backwards compatible analyzeFrame helper delegating to aiRouter
   */
  const analyzeFrame = useCallback(async (base64Image, prompt = '', previousContext = '') => {
    return processAIRequest({
      type: 'CAMERA',
      image: base64Image,
      context: { lastAnalysis: previousContext },
      metadata: { prompt, component: 'useGemini.analyzeFrame' },
    });
  }, [processAIRequest]);

  const clearResponse = useCallback(() => {
    setParsedResponse(null);
    setError(null);
    setApiKeyMissing(false);
  }, []);

  return {
    loading,
    error,
    apiKeyMissing,
    parsedResponse,
    processAIRequest,
    analyzeFrame,
    clearResponse,
  };
};

export default useGemini;
