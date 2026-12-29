import { useState, useCallback, useEffect, useRef } from 'react';
import { useAccessibility } from './useAccessibility';

/**
 * Advanced Web Speech Synthesis Hook
 * Supports Voice Selection, Volume, Speech Rate, Auto Speak, Play, Pause, Resume, Stop, Repeat.
 */
export const useSpeech = () => {
  const { soundEffects, speechRate, setSpeechRate, announceScreenReader } = useAccessibility();

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [volume, setVolume] = useState(1.0);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const lastSpokenTextRef = useRef('');

  // Load browser voices
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const availVoices = window.speechSynthesis.getVoices();
      setVoices(availVoices);
      if (availVoices.length > 0 && !selectedVoice) {
        const defaultVoice = availVoices.find((v) => v.lang.startsWith('en')) || availVoices[0];
        setSelectedVoice(defaultVoice);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, [selectedVoice]);

  /**
   * Speak given text aloud with optional onEnd callback
   */
  const speak = useCallback((text, priority = 'polite', onEnd = null) => {
    if (!text) return;
    lastSpokenTextRef.current = text;

    announceScreenReader(text, priority);

    if (!soundEffects || !autoSpeak || !('speechSynthesis' in window)) {
      if (typeof onEnd === 'function') onEnd();
      return;
    }

    try {
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speechRate;
      utterance.volume = volume;
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      // Keep active reference to prevent Chromium garbage collection bug
      window.__activeUtterance = utterance;

      utterance.onstart = () => {
        setIsPlaying(true);
        setIsPaused(false);
      };

      utterance.onend = () => {
        setIsPlaying(false);
        setIsPaused(false);
        window.__activeUtterance = null;
        if (typeof onEnd === 'function') {
          onEnd();
        }
      };

      utterance.onerror = (e) => {
        setIsPlaying(false);
        setIsPaused(false);
        window.__activeUtterance = null;
        if (e.error !== 'interrupted' && e.error !== 'canceled') {
          console.warn('[Speech Synthesis Warning]:', e.error);
        }
        if (typeof onEnd === 'function') {
          onEnd();
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
      setIsPlaying(false);
      window.__activeUtterance = null;
      if (typeof onEnd === 'function') onEnd();
    }
  }, [soundEffects, autoSpeak, speechRate, volume, selectedVoice, announceScreenReader]);

  /**
   * Adjust speech rate dynamically (e.g. for "Speak Slower" or "Speak Faster")
   */
  const adjustSpeechRate = useCallback((delta) => {
    const nextRate = Math.max(0.5, Math.min(2.0, parseFloat((speechRate + delta).toFixed(1))));
    setSpeechRate(nextRate);
    return nextRate;
  }, [speechRate, setSpeechRate]);

  /**
   * Pause speech audio
   */
  const pause = useCallback(() => {
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    }
  }, []);

  /**
   * Resume speech audio
   */
  const resume = useCallback(() => {
    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsPlaying(true);
    }
  }, []);

  /**
   * Stop speech audio completely
   */
  const stop = useCallback(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      setIsPaused(false);
    }
  }, []);

  /**
   * Repeat last spoken text
   */
  const repeat = useCallback(() => {
    if (lastSpokenTextRef.current) {
      speak(lastSpokenTextRef.current);
    }
  }, [speak]);

  return {
    speak,
    pause,
    resume,
    stop,
    repeat,
    adjustSpeechRate,
    isPlaying,
    isPaused,
    voices,
    selectedVoice,
    setSelectedVoice,
    volume,
    setVolume,
    autoSpeak,
    setAutoSpeak,
    lastSpokenText: lastSpokenTextRef.current,
  };
};

export default useSpeech;
