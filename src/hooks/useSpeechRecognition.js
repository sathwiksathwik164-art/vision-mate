import { useState, useEffect, useRef, useCallback } from 'react';
import { cleanAndNormalizeTranscript } from '../utils/voiceCommandRouter';

/**
 * Custom Hook for Web Speech Recognition API (Speech-to-Text)
 * Cleans transcripts in real-time and normalizes speech recognition artifacts.
 * Supports optional callbacks for instantaneous event responses.
 */
export const useSpeechRecognition = (callbacks = {}) => {
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isSupported, setIsSupported] = useState(true);

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      setError('Speech recognition is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      console.log('[VOICE] recognition started');
      isListeningRef.current = true;
      setIsListening(true);
      setError(null);
      setInterimTranscript('');
      if (callbacksRef.current.onStart) {
        callbacksRef.current.onStart();
      }
    };

    recognition.onresult = (event) => {
      let currentInterim = '';
      let finalResult = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const trans = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalResult += trans;
        } else {
          currentInterim += trans;
        }
      }

      if (currentInterim && currentInterim.trim()) {
        console.log('[VOICE] interim transcript:', currentInterim.trim());
      }
      setInterimTranscript(currentInterim);

      if (finalResult && finalResult.trim()) {
        const raw = finalResult.trim();
        console.log('[VOICE] final transcript:', raw);
        const cleaned = cleanAndNormalizeTranscript(raw);
        setTranscript(cleaned);
        if (callbacksRef.current.onFinalTranscript) {
          callbacksRef.current.onFinalTranscript(cleaned, raw);
        }
      }
    };

    recognition.onerror = (event) => {
      console.log('[SpeechRecognition] onerror:', event.error);
      isListeningRef.current = false;
      setIsListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        console.warn('[Speech Recognition Warning]:', event.error);
        setError(`Microphone error: ${event.error}`);
      }
      if (callbacksRef.current.onError) {
        callbacksRef.current.onError(event.error);
      }
    };

    recognition.onend = () => {
      console.log('[SpeechRecognition] onend fired');
      isListeningRef.current = false;
      setIsListening(false);
      if (callbacksRef.current.onSpeechEnd) {
        callbacksRef.current.onSpeechEnd();
      }
    };

    recognitionRef.current = recognition;
    window.__visionmate_recognition = recognition;
    window.__deliverSpeechRecognitionResult = (rawText, isFinal = true) => {
      if (recognition.onresult) {
        recognition.onresult({
          resultIndex: 0,
          results: [
            Object.assign([{ transcript: rawText }], { isFinal })
          ]
        });
      }
    };

    return () => {
      delete window.__deliverSpeechRecognitionResult;
      delete window.__visionmate_recognition;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    if (isListeningRef.current) return; // Prevent duplicate start calls

    setTranscript('');
    setInterimTranscript('');
    setError(null);

    try {
      recognitionRef.current.start();
      isListeningRef.current = true;
      setIsListening(true);
      console.log('[VOICE-DEBUG] restart result: success');
    } catch (e) {
      if (e.name === 'InvalidStateError') {
        // Recognition is already active or in start transition — do not call .stop() which triggers Chrome 'network' error!
        console.log('[VOICE-DEBUG] restart result: already active (InvalidStateError handled safely)');
        isListeningRef.current = true;
        setIsListening(true);
      } else {
        console.warn('[Speech Recognition start error]:', e);
        setTimeout(() => {
          try {
            if (!isListeningRef.current && recognitionRef.current) {
              recognitionRef.current.start();
              console.log('[VOICE-DEBUG] restart result: retry success');
            }
          } catch (err) {}
        }, 150);
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch (e) {}
    isListeningRef.current = false;
    setIsListening(false);
  }, []);

  const abortListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.abort();
    } catch (e) {}
    isListeningRef.current = false;
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    fullTranscript: (transcript + ' ' + interimTranscript).trim(),
    error,
    isSupported,
    startListening,
    stopListening,
    abortListening,
    resetTranscript,
  };
};

export default useSpeechRecognition;
