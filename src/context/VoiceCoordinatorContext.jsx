import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useSpeech from '../hooks/useSpeech';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import { useConversationContext } from './ConversationContext';
import { useToast } from '../hooks/useToast';
import { ROUTES } from '../constants/routes';
import { aiRouter } from '../services/aiRouter';
import { aiCacheService } from '../services/aiCacheService';
import { memoryStorage } from '../services/memoryStorage';
import { cleanAndNormalizeTranscript, resolveVoiceCommand } from '../utils/voiceCommandRouter';
import earcons from '../utils/earcons';
import {
  WAKE_WORD_STATES,
  WAKE_WORD_ENGINES,
  WAKE_WORD_ENGINE_INFO,
  parseWakeWord,
} from '../services/wakeWordService';
import { extractOcrTarget } from '../utils/ocrTextCleaner';
import { objectDetectionService } from '../services/objectDetectionService';

export const VoiceCoordinatorContext = createContext(null);

/**
 * Extracts target object name from spoken query
 * e.g. "Find my bottle" -> "bottle", "Where is the chair?" -> "chair"
 */
function extractTargetObject(text) {
  const t = text.toLowerCase().trim();
  const knownTargets = [
    'bottle', 'chair', 'phone', 'person', 'cup', 'table',
    'laptop', 'backpack', 'bag', 'couch', 'book', 'bed',
    'tv', 'keys', 'remote', 'mouse', 'keyboard', 'umbrella',
    'glasses', 'scissors', 'clock'
  ];

  for (const item of knownTargets) {
    if (t.includes(item)) return item;
  }

  // Fallback: strip command words
  const clean = t
    .replace(/\b(hey\s+visionmate|visionmate|find\s+my|find\s+the|where\s+is\s+the|where\s+is\s+my|is\s+there\s+a|is\s+there|please)\b/gi, '')
    .trim();

  return clean.length > 2 ? clean : null;
}

/**
 * Accurately determines if a transcript is an acoustic echo of previous TTS output
 */
function isEchoOfLastSpeech(transcript, spokenText) {
  if (!spokenText || !transcript) return false;
  const cleanTranscript = transcript.toLowerCase().trim();
  const cleanSpoken = spokenText.toLowerCase().trim();

  if (cleanSpoken === cleanTranscript || cleanSpoken.includes(cleanTranscript) || cleanTranscript.includes(cleanSpoken)) {
    return true;
  }

  const spokenWords = cleanSpoken.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const transcriptWords = cleanTranscript.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, ' ').split(/\s+/).filter((w) => w.length > 2);

  if (transcriptWords.length > 0 && spokenWords.length > 0) {
    const matchingWords = transcriptWords.filter((w) => spokenWords.includes(w));
    if (matchingWords.length >= Math.ceil(transcriptWords.length * 0.75)) {
      return true;
    }
  }

  return false;
}

export const VoiceCoordinatorProvider = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();
  const { sessionContext, updateSessionContext, getNextOcrSection, getCurrentOcrSection } = useConversationContext();

  const speechControls = useSpeech();
  const { speak, stop: stopTTS, repeat: repeatTTS, isPlaying, lastSpokenText } = speechControls;

  // Controlled Voice State Machine: 'IDLE' | 'LISTENING' | 'PROCESSING' | 'SPEAKING' | 'ERROR'
  const [voiceState, setVoiceState] = useState('IDLE');
  const [isConversationActive, setIsConversationActive] = useState(false);
  const [detectedIntent, setDetectedIntent] = useState('NONE');
  const [lastAnswer, setLastAnswer] = useState(null);
  const [lastSpeechError, setLastSpeechError] = useState(null);
  const [micPermission, setMicPermission] = useState('prompt'); // 'prompt' | 'granted' | 'denied'
  const [currentTranscript, setCurrentTranscript] = useState('');

  // Wake Word State Machine: 'OFF' | 'INITIALIZING' | 'LISTENING' | 'DETECTED' | 'SUSPENDED' | 'ERROR'
  const [wakeWordState, setWakeWordState] = useState(WAKE_WORD_STATES.OFF);
  const [isWakeWordEnabled, setIsWakeWordEnabled] = useState(false);
  const [lastDetectedWakePhrase, setLastDetectedWakePhrase] = useState(null);
  const [lastWakeWordError, setLastWakeWordError] = useState(null);

  // Diagnostic Pipeline Telemetry (Requirement 1 & 9)
  const [lastRawTranscript, setLastRawTranscript] = useState('');
  const [lastNormalizedTranscript, setLastNormalizedTranscript] = useState('');
  const [lastWakeMatch, setLastWakeMatch] = useState(false);
  const [lastExtractedCommand, setLastExtractedCommand] = useState('');
  const [lastIgnoredReason, setLastIgnoredReason] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  const [lastRoute, setLastRoute] = useState(null);
  const [lastNavigationStatus, setLastNavigationStatus] = useState(null);

  // Synchronized Refs for race-condition-free event and timer handling
  const voiceStateRef = useRef('IDLE');
  voiceStateRef.current = voiceState;

  const conversationActiveRef = useRef(false);
  conversationActiveRef.current = isConversationActive;

  const ttsSpeakingRef = useRef(false);
  ttsSpeakingRef.current = isPlaying;

  const lastSpokenTextRef = useRef('');
  lastSpokenTextRef.current = lastSpokenText || '';

  const ttsCooldownTimestampRef = useRef(0);

  const wakeWordStateRef = useRef(WAKE_WORD_STATES.OFF);
  wakeWordStateRef.current = wakeWordState;

  const wakeWordEnabledRef = useRef(false);
  wakeWordEnabledRef.current = isWakeWordEnabled;

  const restartTimeoutRef = useRef(null);
  const speechIdRef = useRef(0);

  // Forward declarations
  const processCommandRef = useRef(null);
  const rawStartListeningRef = useRef(null);

  /**
   * Safe restart of recognition for continuous loops or wake-word listening
   */
  const scheduleRecognitionRestart = useCallback((delay = 150) => {
    if (restartTimeoutRef.current) clearTimeout(restartTimeoutRef.current);
    restartTimeoutRef.current = setTimeout(() => {
      // Do not restart if TTS is actively playing audio
      if (ttsSpeakingRef.current) {
        console.log('[VOICE-DEBUG] recognition restart postponed: TTS is actively speaking');
        return;
      }
      const remainingCooldown = Math.max(0, ttsCooldownTimestampRef.current - Date.now());
      if (remainingCooldown > 0) {
        console.log(`[VOICE-DEBUG] restarting recognition: waiting for remaining cooldown (${remainingCooldown}ms)`);
        restartTimeoutRef.current = setTimeout(() => {
          if (!ttsSpeakingRef.current && rawStartListeningRef.current) {
            console.log('[VOICE-DEBUG] restarting recognition: after cooldown elapsed');
            rawStartListeningRef.current();
          }
        }, remainingCooldown + 40);
        return;
      }
      if (rawStartListeningRef.current) {
        console.log('[VOICE-DEBUG] restarting recognition: immediate dispatch');
        rawStartListeningRef.current();
      }
    }, delay);
  }, []);

  /**
   * Single Authoritative Speech Recognition event pipeline (Requirement 2)
   */
  const speechRecognition = useSpeechRecognition({
    onStart: () => {
      console.log('[VOICE] recognition started');
      console.log('[VOICE-DEBUG] recognition state:', voiceStateRef.current, '| Conv:', conversationActiveRef.current);
      setLastSpeechError(null);
      setLastWakeWordError(null);
      if (conversationActiveRef.current || location.pathname === ROUTES.CAMERA) {
        setVoiceState('LISTENING');
        setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
      } else if (wakeWordEnabledRef.current) {
        if (wakeWordStateRef.current === WAKE_WORD_STATES.INITIALIZING || wakeWordStateRef.current === WAKE_WORD_STATES.DETECTED || wakeWordStateRef.current === WAKE_WORD_STATES.ERROR) {
          setWakeWordState(WAKE_WORD_STATES.LISTENING);
        }
      }
    },
    onFinalTranscript: (cleanedFinal, rawTranscript) => {
      const raw = rawTranscript || cleanedFinal;
      console.log('=== VOICE PIPELINE: ON TRANSCRIPT ===');
      console.log('RAW TRANSCRIPT:', raw);
      console.log('NORMALIZED TRANSCRIPT:', cleanedFinal);
      console.log('WAKE WORD STATE:', wakeWordStateRef.current);
      console.log('VOICE STATE:', voiceStateRef.current);
      console.log('IS CONVERSATION ACTIVE:', conversationActiveRef.current);

      setLastRawTranscript(raw);
      setLastNormalizedTranscript(cleanedFinal);
      setCurrentTranscript(cleanedFinal);
      setLastIgnoredReason(null);

      // Self-hearing protection: Reject input during TTS or echo cooldown ONLY if it is an acoustic echo of previous speech
      const isEcho = isEchoOfLastSpeech(cleanedFinal || raw, lastSpokenTextRef.current);
      if (isEcho && (Date.now() < ttsCooldownTimestampRef.current || ttsSpeakingRef.current)) {
        const reason = 'Discarded: acoustic echo of TTS synthesis';
        console.log('[VOICE]', reason);
        setLastIgnoredReason(reason);
        return;
      }

      // If user speaks a new command while TTS is still speaking -> Barge-in interruption
      if (ttsSpeakingRef.current) {
        console.log('[VOICE] User barge-in detected. Stopping TTS playback.');
        speechIdRef.current++;
        stopTTS();
        window.speechSynthesis?.cancel();
        ttsSpeakingRef.current = false;
      }

      // Evaluate wake phrase
      const wakeResult = parseWakeWord(cleanedFinal || raw);
      console.log('WAKE MATCH RESULT:', wakeResult.matched, wakeResult);
      setLastWakeMatch(wakeResult.matched);

      // -------------------------------------------------------------
      // 1. WAKE PHRASE MATCHED
      // -------------------------------------------------------------
      if (wakeResult.matched) {
        console.log('[VoiceCoordinator] >>> "Hey VisionMate" DETECTED <<<', wakeResult.wakePhrase);
        setWakeWordState(WAKE_WORD_STATES.DETECTED);
        setLastDetectedWakePhrase(wakeResult.wakePhrase);
        earcons.playWake();

        // Mode B: Compound command spoken in one breath (e.g. "Hey VisionMate, what is in front of me?")
        if (wakeResult.residualCommand) {
          console.log('EXTRACTED COMMAND:', wakeResult.residualCommand);
          setLastExtractedCommand(wakeResult.residualCommand);
          setIsConversationActive(true);
          conversationActiveRef.current = true;
          setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
          if (processCommandRef.current) {
            processCommandRef.current(wakeResult.residualCommand);
          }
          return;
        }

        // Mode A: User said only "Hey VisionMate" -> Greet with "Yes, how can I help?"
        console.log('EXTRACTED COMMAND: (Wake greeting)');
        setLastExtractedCommand('(Wake greeting)');
        handleWakeGreeting();
        return;
      }

      // -------------------------------------------------------------
      // 2. WAKE PHRASE NOT MATCHED: CHECK CONVERSATION CONTEXT
      // -------------------------------------------------------------
      if (conversationActiveRef.current) {
        // Active conversation loop: User is speaking their follow-up or command directly
        console.log('EXTRACTED COMMAND:', cleanedFinal);
        setLastExtractedCommand(cleanedFinal);
        setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
        if (processCommandRef.current) {
          processCommandRef.current(cleanedFinal);
        }
        return;
      }

      // -------------------------------------------------------------
      // 3. PASSIVE STANDBY: AMBIENT SPEECH IGNORED
      // -------------------------------------------------------------
      const reason = 'Ignored: ambient speech does not contain wake phrase in passive standby mode';
      console.log('WHY THE TRANSCRIPT WAS IGNORED:', reason, cleanedFinal);
      setLastIgnoredReason(reason);
    },
    onSpeechEnd: () => {
      console.log('[VoiceCoordinator] STT onend | Conv:', conversationActiveRef.current, '| WakeEnabled:', wakeWordEnabledRef.current);
      // If TTS is speaking, onSpeechFinished will manage restart
      if (ttsSpeakingRef.current) return;

      // In active conversation, keep listening for the next user utterance
      if (conversationActiveRef.current && voiceStateRef.current === 'LISTENING') {
        scheduleRecognitionRestart(120);
        return;
      }

      // In passive wake-word mode, keep listening for "Hey VisionMate"
      if (!conversationActiveRef.current && wakeWordEnabledRef.current && wakeWordStateRef.current !== WAKE_WORD_STATES.OFF) {
        scheduleRecognitionRestart(120);
      }
    },
    onError: (err) => {
      console.log('[VOICE-DEBUG] recognition error:', err);
      console.log('[VOICE-DEBUG] recognition error type:', typeof err);
      console.log('[VOICE-DEBUG] recognition state:', voiceStateRef.current);
      console.log('[VOICE-DEBUG] wake state:', wakeWordStateRef.current);
      console.log('[VOICE-DEBUG] conversation state:', conversationActiveRef.current);
      console.log('[VOICE-DEBUG] active recognition instance:', !!window.__visionmate_recognition);

      setLastSpeechError(err);

      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setMicPermission('denied');
        setVoiceState('ERROR');
        setWakeWordState(WAKE_WORD_STATES.ERROR);
        setLastWakeWordError('Microphone permission denied by browser.');
        earcons.playError();
        speak('Microphone access is denied. Please allow microphone permissions in your browser.', 'assertive');
        setIsConversationActive(false);
        conversationActiveRef.current = false;
        setIsWakeWordEnabled(false);
      } else if (err === 'no-speech') {
        // Normal silence event — gracefully reschedule listening without alert or error state
        if (conversationActiveRef.current && voiceStateRef.current === 'LISTENING') {
          scheduleRecognitionRestart(100);
        } else if (wakeWordEnabledRef.current && !ttsSpeakingRef.current) {
          scheduleRecognitionRestart(100);
        }
      } else if (err === 'network' || err === 'audio-capture') {
        // Transient network or audio-capture glitch — auto-recover without killing voice pipeline
        console.warn(`[VOICE-DEBUG] Transient speech recognition error (${err}) encountered. Auto-recovering...`);
        if (conversationActiveRef.current || location.pathname === ROUTES.CAMERA) {
          setVoiceState('LISTENING');
          setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
          scheduleRecognitionRestart(400);
        } else if (wakeWordEnabledRef.current && !ttsSpeakingRef.current) {
          setWakeWordState(WAKE_WORD_STATES.LISTENING);
          scheduleRecognitionRestart(600);
        }
      } else if (err !== 'aborted') {
        setLastWakeWordError(String(err));
        if (conversationActiveRef.current || location.pathname === ROUTES.CAMERA) {
          setVoiceState('LISTENING');
          scheduleRecognitionRestart(500);
        }
      }
    },
  });

  const {
    isListening,
    interimTranscript,
    fullTranscript,
    startListening: rawStartListening,
    stopListening: rawStopListening,
    abortListening: rawAbortListening,
    resetTranscript,
  } = speechRecognition;

  // Keep ref up to date
  rawStartListeningRef.current = rawStartListening;

  /**
   * Request / ensure microphone hardware permission
   */
  const ensureMicrophonePermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicPermission('granted');
      stream.getTracks().forEach((track) => track.stop());
      return true;
    } catch (err) {
      console.warn('[VoiceCoordinator] Mic permission error:', err);
      setMicPermission('denied');
      setVoiceState('ERROR');
      setWakeWordState(WAKE_WORD_STATES.ERROR);
      setLastWakeWordError('Microphone permission denied.');
      earcons.playError();
      speak('Microphone access is not permitted. Please allow microphone permissions.', 'assertive');
      return false;
    }
  }, [speak]);

  /**
   * Handles "Hey VisionMate" wake greeting:
   * 1. Responds "Yes, how can I help?"
   * 2. Automatically enters active conversation and starts listening for commands
   */
  const handleWakeGreeting = useCallback(() => {
    rawStopListening();
    const currentSpeechId = ++speechIdRef.current;
    setIsConversationActive(true);
    conversationActiveRef.current = true;
    setVoiceState('SPEAKING');
    setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
    ttsSpeakingRef.current = true;

    const greetingText = 'Yes, how can I help?';

    const onGreetingFinished = () => {
      if (currentSpeechId !== speechIdRef.current) return;
      console.log('[VOICE] TTS ended');
      ttsSpeakingRef.current = false;
      ttsCooldownTimestampRef.current = Date.now() + 300;

      setIsConversationActive(true);
      conversationActiveRef.current = true;
      setVoiceState('LISTENING');
      setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
      earcons.playListening();
      resetTranscript();

      setTimeout(() => {
        if (currentSpeechId !== speechIdRef.current) return;
        if (conversationActiveRef.current && !ttsSpeakingRef.current) {
          console.log('[VOICE] restarting listening: greeting follow-up');
          rawStartListening();
        }
      }, 320);
    };

    setTimeout(() => {
      if (currentSpeechId !== speechIdRef.current) return;
      console.log('[VOICE] TTS started:', greetingText);
      speak(greetingText, 'assertive', onGreetingFinished);
    }, 100);
  }, [rawStopListening, rawStartListening, resetTranscript, speak]);

  /**
   * Safe speak function with barge-in cooldown management & continuous conversation resumption
   */
  const speakAndResume = useCallback((text, priority = 'assertive', shouldResumeConversation = true) => {
    if (!text) return;

    // 1. Stop any active speech recognition while speaking
    rawStopListening();
    const currentSpeechId = ++speechIdRef.current;
    setVoiceState('SPEAKING');
    setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
    ttsSpeakingRef.current = true;

    // 2. Play ready earcon
    earcons.playReady();

    // 3. Callback triggered when speech synthesis finishes
    const onSpeechFinished = () => {
      if (currentSpeechId !== speechIdRef.current) return;
      console.log('[VOICE] TTS ended');
      ttsSpeakingRef.current = false;
      // Echo suppression: 300ms room acoustic decay
      ttsCooldownTimestampRef.current = Date.now() + 300;

      if (conversationActiveRef.current && shouldResumeConversation) {
        setTimeout(() => {
          if (currentSpeechId !== speechIdRef.current) return;
          if (conversationActiveRef.current && !ttsSpeakingRef.current) {
            console.log('[VOICE] restarting listening: continuous command');
            setVoiceState('LISTENING');
            setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
            earcons.playListening();
            resetTranscript();
            rawStartListening();
          }
        }, 320);
      } else {
        setVoiceState('IDLE');
        setIsConversationActive(false);
        conversationActiveRef.current = false;
        // Return to passive wake-word listening if enabled
        if (wakeWordEnabledRef.current) {
          console.log('[VOICE] restarting listening: passive wake standby');
          setWakeWordState(WAKE_WORD_STATES.LISTENING);
          setTimeout(() => {
            if (currentSpeechId !== speechIdRef.current) return;
            if (!ttsSpeakingRef.current && !conversationActiveRef.current) {
              resetTranscript();
              rawStartListening();
            }
          }, 320);
        }
      }
    };

    // 4. Speak text with speech engine
    setTimeout(() => {
      if (currentSpeechId !== speechIdRef.current) return;
      console.log('[VOICE] TTS started:', text);
      speak(text, priority, onSpeechFinished);
    }, 120);
  }, [rawStopListening, rawStartListening, resetTranscript, speak]);

  /**
   * Start Listening with Barge-in Interruption (Manual Activation)
   */
  const startListeningWithBargeIn = useCallback(async () => {
    // 1. Immediately cut off any active speech synthesis (barge-in)
    if (ttsSpeakingRef.current || window.speechSynthesis?.speaking) {
      stopTTS();
      window.speechSynthesis?.cancel();
      ttsSpeakingRef.current = false;
    }

    // 2. Check mic permission if not yet verified
    if (micPermission !== 'granted') {
      const granted = await ensureMicrophonePermission();
      if (!granted) return;
    }

    // 3. Also ensure wake word capability is initialized
    setIsWakeWordEnabled(true);
    wakeWordEnabledRef.current = true;

    // 4. Mark conversation as actively engaged
    setIsConversationActive(true);
    conversationActiveRef.current = true;
    setVoiceState('LISTENING');
    setWakeWordState(WAKE_WORD_STATES.SUSPENDED);
    setLastSpeechError(null);

    // 5. Play acoustic listening earcon
    earcons.playListening();

    // 6. Reset transcript and open STT
    resetTranscript();
    rawStartListening();
  }, [stopTTS, micPermission, ensureMicrophonePermission, resetTranscript, rawStartListening]);

  /**
   * Stop assistant completely: speech, active conversation loop,
   * but PRESERVES hands-free Wake-Word standby (Requirement 12)
   */
  const stopAssistant = useCallback(() => {
    console.log('[VoiceCoordinator] Stop command executed');
    setIsConversationActive(false);
    conversationActiveRef.current = false;
    ttsSpeakingRef.current = false;

    // Halt speech synthesis
    stopTTS();
    window.speechSynthesis?.cancel();

    // Stop real-time object detection loops
    objectDetectionService.stopDetection();
    window.dispatchEvent(new CustomEvent('visionmate:stop'));

    // Abort STT
    rawAbortListening();
    resetTranscript();

    setVoiceState('IDLE');
    setDetectedIntent('STOP');
    earcons.playCancel();
    addToast('VisionMate stopped. Standing by for "Hey VisionMate"', 'info');

    // Echo decay then return to wake-word standby
    ttsCooldownTimestampRef.current = Date.now() + 350;
    if (wakeWordEnabledRef.current) {
      setWakeWordState(WAKE_WORD_STATES.LISTENING);
      setTimeout(() => {
        if (!conversationActiveRef.current && !ttsSpeakingRef.current && wakeWordEnabledRef.current) {
          resetTranscript();
          rawStartListening();
        }
      }, 300);
    }
  }, [stopTTS, rawAbortListening, resetTranscript, addToast, rawStartListening]);

  /**
   * Initialize Wake Word System (Requirement 5)
   * Requests mic permission on first tap, announces "Wake word ready.",
   * and opens hands-free "Hey VisionMate" detection.
   */
  const initializeWakeWord = useCallback(async () => {
    setWakeWordState(WAKE_WORD_STATES.INITIALIZING);
    const granted = await ensureMicrophonePermission();
    if (!granted) return false;

    setIsWakeWordEnabled(true);
    wakeWordEnabledRef.current = true;
    earcons.playWakeReady();

    // Spoken confirmation to screen reader / blind users
    speakAndResume('Wake word ready. Say, Hey VisionMate.', 'assertive', false);
    return true;
  }, [ensureMicrophonePermission, speakAndResume]);

  /**
   * Toggle wake word enabled / disabled state
   */
  const toggleWakeWord = useCallback(async () => {
    if (isWakeWordEnabled) {
      setIsWakeWordEnabled(false);
      wakeWordEnabledRef.current = false;
      setWakeWordState(WAKE_WORD_STATES.OFF);
      rawStopListening();
      addToast('Wake-word detection turned off', 'info');
    } else {
      await initializeWakeWord();
    }
  }, [isWakeWordEnabled, initializeWakeWord, rawStopListening, addToast]);

  /**
   * Toggle listening manually
   */
  const toggleListening = useCallback(() => {
    if (voiceState === 'LISTENING') {
      stopAssistant();
    } else {
      startListeningWithBargeIn();
    }
  }, [voiceState, stopAssistant, startListeningWithBargeIn]);

  /**
   * Core Command Parser and Action Executor
   */
  const executeCommand = useCallback(async (rawQuery) => {
    if (!rawQuery || !rawQuery.trim()) return;

    // Reject only if genuinely an echo of what was just spoken
    if (isEchoOfLastSpeech(rawQuery, lastSpokenTextRef.current) && Date.now() < ttsCooldownTimestampRef.current) {
      console.log('[VOICE] Self-hearing discarded: acoustic echo');
      return;
    }

    // User barge-in: cancel active TTS immediately
    if (ttsSpeakingRef.current) {
      stopTTS();
      window.speechSynthesis?.cancel();
      ttsSpeakingRef.current = false;
    }

    const resolution = resolveVoiceCommand(rawQuery, { extractedCommand: rawQuery });
    const clean = resolution.command || resolution.normalized;
    if (!clean) return;

    console.log('[VOICE] normalized command:', resolution.normalized);
    console.log('[VOICE] intent:', resolution.intent);
    if (resolution.target) {
      console.log('[VOICE] target:', resolution.target);
    }
    console.log('[VOICE] executing:', resolution.action);

    setVoiceState('PROCESSING');
    earcons.playProcessing();

    // =========================================================================
    // 0. WAKE PHRASE SAFETY INTERCEPT
    // =========================================================================
    if (resolution.intent === 'WAKE_GREETING') {
      setDetectedIntent('WAKE_GREETING');
      handleWakeGreeting();
      return;
    }

    // =========================================================================
    // 1. STOP COMMAND
    // =========================================================================
    if (resolution.intent === 'STOP') {
      stopAssistant();
      return;
    }

    // =========================================================================
    // 2. REPEAT COMMAND
    // =========================================================================
    if (resolution.intent === 'REPEAT') {
      setDetectedIntent('REPEAT');
      if (lastSpokenText) {
        speakAndResume(lastSpokenText, 'assertive', true);
      } else {
        speakAndResume('No previous response to repeat.', 'polite', true);
      }
      return;
    }

    // =========================================================================
    // 3. HELP COMMAND
    // =========================================================================
    if (resolution.intent === 'HELP') {
      setDetectedIntent('HELP');
      const helpMsg = "I am VisionMate. You can ask me to describe what is in front of you, read printed text, find lost items, or trigger emergency assistance. Say stop at any time.";
      setLastAnswer({ query: rawQuery, reply: helpMsg });
      speakAndResume(helpMsg, 'assertive', true);
      return;
    }

    // =========================================================================
    // 4. OPEN CAMERA COMMAND
    // =========================================================================
    if (resolution.intent === 'OPEN_CAMERA') {
      setDetectedIntent('OPEN_CAMERA');
      setLastAction('NAVIGATE_CAMERA');
      setLastRoute(ROUTES.CAMERA);
      setLastNavigationStatus('executed');

      const navMsg = "Opening camera.";
      setLastAnswer({ query: rawQuery, reply: navMsg, route: ROUTES.CAMERA });

      if (location.pathname !== ROUTES.CAMERA) {
        // Navigate with voiceTriggered: true so Camera.jsx auto-runs combined analysis
        navigate(ROUTES.CAMERA, {
          state: {
            autoScan: true,
            mode: 'voice_open_combined',
            voiceTriggered: true,
            timestamp: Date.now(),
          },
        });
      } else {
        // Already on camera page — dispatch event to trigger combined auto-analysis
        window.dispatchEvent(new CustomEvent('visionmate:camera-voice-open'));
      }

      rawStopListening();
      ttsSpeakingRef.current = true;
      setVoiceState('SPEAKING');

      const openCamSpeechId = ++speechIdRef.current;
      speak(navMsg, 'assertive', () => {
        if (openCamSpeechId !== speechIdRef.current) return;
        ttsSpeakingRef.current = false;
        ttsCooldownTimestampRef.current = Date.now() + 300;
        setIsConversationActive(true);
        scheduleRecognitionRestart(120);
      });
      return;
    }

    // =========================================================================
    // 5. CAMERA SCENE SCAN ("what is in front of me", "what do you see", "describe surroundings")
    // =========================================================================
    if (resolution.intent === 'CAMERA_SCAN') {
      setDetectedIntent('CAMERA_SCAN');
      setLastAction('CAPTURE_AND_DESCRIBE_SCENE');
      setLastRoute(ROUTES.CAMERA);
      setLastNavigationStatus('executed');

      const checkingMsg = "Checking.";
      setLastAnswer({ query: rawQuery, reply: checkingMsg, route: ROUTES.CAMERA });

      if (location.pathname !== ROUTES.CAMERA) {
        navigate(ROUTES.CAMERA, { state: { autoScan: true, mode: 'scene', timestamp: Date.now() } });
      } else {
        window.dispatchEvent(new CustomEvent('visionmate:camera-scan', { detail: { mode: 'scene' } }));
      }

      rawStopListening();
      ttsSpeakingRef.current = true;
      setVoiceState('SPEAKING');

      const scanSpeechId = ++speechIdRef.current;
      speak(checkingMsg, 'assertive', () => {
        if (scanSpeechId !== speechIdRef.current) return;
        ttsSpeakingRef.current = false;
        ttsCooldownTimestampRef.current = Date.now() + 300;
      });
      return;
    }

    // =========================================================================
    // 5b. YOLO OBJECT SCAN ("scan objects", "what objects are around me", "detect objects")
    // =========================================================================
    if (resolution.intent === 'YOLO_SCAN') {
      setDetectedIntent('YOLO_SCAN');
      setLastAction('SCAN_OBJECTS_YOLO');
      setLastRoute(ROUTES.CAMERA);
      setLastNavigationStatus('executed');

      const scanningMsg = "Scanning objects.";
      setLastAnswer({ query: rawQuery, reply: scanningMsg, route: ROUTES.CAMERA });

      if (location.pathname !== ROUTES.CAMERA) {
        navigate(ROUTES.CAMERA, { state: { autoScan: true, mode: 'yolo_objects', timestamp: Date.now() } });
      } else {
        window.dispatchEvent(new CustomEvent('visionmate:yolo-scan'));
      }

      rawStopListening();
      ttsSpeakingRef.current = true;
      setVoiceState('SPEAKING');

      const yoloSpeechId = ++speechIdRef.current;
      speak(scanningMsg, 'assertive', () => {
        if (yoloSpeechId !== speechIdRef.current) return;
        ttsSpeakingRef.current = false;
        ttsCooldownTimestampRef.current = Date.now() + 300;
      });
      return;
    }

    // =========================================================================
    // 6. SCENE FOLLOW-UP (Follow-ups using existing camera context without re-capturing)
    // =========================================================================
    if (resolution.intent === 'SCENE_FOLLOW_UP') {
      setDetectedIntent('SCENE_FOLLOW_UP');
      const recentAnalyses = aiCacheService.getRecentAnalyses();
      const latestAnalysis = recentAnalyses[0] || (sessionContext.lastAnalysis ? { spokenResponse: sessionContext.lastAnalysis, scene: sessionContext.lastAnalysis, objects: sessionContext.lastObjects } : null);
      const fullSceneText = (latestAnalysis?.spokenResponse || latestAnalysis?.scene || sessionContext.lastAnalysis || '').trim();

      if (resolution.details?.position === 'left') {
        let answer;
        if (fullSceneText) {
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const leftSentence = sentences.find((s) => s.toLowerCase().includes('left'));
          answer = leftSentence ? (leftSentence.endsWith('.') ? leftSentence : `${leftSentence}.`) : "I did not detect any objects on your left in the latest camera view.";
        } else {
          answer = "No recent camera analysis available. Say 'what do you see' to scan first.";
        }
        setLastAnswer({ query: rawQuery, reply: answer });
        speakAndResume(answer, 'assertive', true);
        return;
      }

      if (resolution.details?.position === 'right') {
        let answer;
        if (fullSceneText) {
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const rightSentence = sentences.find((s) => s.toLowerCase().includes('right'));
          answer = rightSentence ? (rightSentence.endsWith('.') ? rightSentence : `${rightSentence}.`) : "I did not detect any objects on your right in the latest camera view.";
        } else {
          answer = "No recent camera analysis available. Say 'what do you see' to scan first.";
        }
        setLastAnswer({ query: rawQuery, reply: answer });
        speakAndResume(answer, 'assertive', true);
        return;
      }

      if (resolution.details?.position === 'front') {
        let answer;
        if (fullSceneText) {
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const frontSentence = sentences.find((s) => s.toLowerCase().includes('front') || s.toLowerCase().includes('ahead'));
          answer = frontSentence ? (frontSentence.endsWith('.') ? frontSentence : `${frontSentence}.`) : `In front of you: ${fullSceneText}`;
        } else {
          answer = "No recent camera analysis available. Say 'what do you see' to scan first.";
        }
        setLastAnswer({ query: rawQuery, reply: answer });
        speakAndResume(answer, 'assertive', true);
        return;
      }

      if (resolution.details?.queryType === 'about_object' && resolution.target) {
        let answer;
        const target = resolution.target.toLowerCase();
        if (fullSceneText) {
          const sentences = fullSceneText.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
          const objSentence = sentences.find((s) => s.toLowerCase().includes(target));
          answer = objSentence ? (objSentence.endsWith('.') ? objSentence : `${objSentence}.`) : `I didn't detect a ${target} in the latest camera view.`;
        } else {
          answer = `No recent camera analysis found for ${target}.`;
        }
        setLastAnswer({ query: rawQuery, reply: answer });
        speakAndResume(answer, 'assertive', true);
        return;
      }

      if (resolution.details?.queryType === 'summary') {
        let answer = fullSceneText ? `I just saw: ${fullSceneText}` : "No recent scene analysis to recall.";
        setLastAnswer({ query: rawQuery, reply: answer });
        speakAndResume(answer, 'assertive', true);
        return;
      }
    }

    // =========================================================================
    // 7. OBJECT SEARCH & TARGET EXTRACTION (Direct Local YOLO Detection)
    // =========================================================================
    if (resolution.intent === 'OBJECT_SEARCH') {
      setDetectedIntent('OBJECT_SEARCH');
      setLastAction('SEARCH_OBJECT_YOLO');
      setLastRoute(ROUTES.CAMERA);
      const target = (resolution.target || 'item').toLowerCase();

      const searchingMsg = `Searching for your ${target}.`;
      setLastAnswer({ query: rawQuery, reply: searchingMsg, route: ROUTES.CAMERA });

      if (location.pathname !== ROUTES.CAMERA) {
        navigate(ROUTES.CAMERA, { state: { autoScan: true, mode: 'yolo_search', target, timestamp: Date.now() } });
      } else {
        window.dispatchEvent(new CustomEvent('visionmate:yolo-search', { detail: { target } }));
      }

      rawStopListening();
      ttsSpeakingRef.current = true;
      setVoiceState('SPEAKING');

      const searchSpeechId = ++speechIdRef.current;
      speak(searchingMsg, 'assertive', () => {
        if (searchSpeechId !== speechIdRef.current) return;
        ttsSpeakingRef.current = false;
        ttsCooldownTimestampRef.current = Date.now() + 300;
      });
      return;
    }

    // =========================================================================
    // 8. OCR / DOCUMENT READING COMMANDS
    // =========================================================================
    if (resolution.intent === 'OCR_READ') {
      setDetectedIntent('OCR_READ');
      setLastAction('CAPTURE_AND_READ_TEXT');
      setLastRoute(ROUTES.OCR);
      setLastNavigationStatus('executed');

      const checkingMsg = "Checking.";
      setLastAnswer({ query: rawQuery, reply: checkingMsg, route: ROUTES.OCR });

      if (location.pathname === ROUTES.OCR) {
        window.dispatchEvent(new CustomEvent('visionmate:ocr-scan', { detail: { mode: 'ocr' } }));
      } else if (location.pathname === ROUTES.CAMERA) {
        window.dispatchEvent(new CustomEvent('visionmate:camera-scan', { detail: { mode: 'ocr' } }));
      } else {
        navigate(ROUTES.OCR, { state: { autoScan: true, mode: 'ocr', timestamp: Date.now() } });
      }

      rawStopListening();
      ttsSpeakingRef.current = true;
      setVoiceState('SPEAKING');

      speak(checkingMsg, 'assertive', () => {
        ttsSpeakingRef.current = false;
        ttsCooldownTimestampRef.current = Date.now() + 300;
      });
      return;
    }

    // =========================================================================
    // 9. OCR CONTINUATION ("continue", "next")
    // =========================================================================
    if (resolution.intent === 'OCR_CONTINUE') {
      setDetectedIntent('OCR_CONTINUE');
      const nextResult = getNextOcrSection();
      if (nextResult && nextResult.message) {
        setLastAnswer({ query: rawQuery, reply: nextResult.message });
        speakAndResume(nextResult.message, 'assertive', true);
      } else if (sessionContext.ocrDocument?.text) {
        const endMsg = "That is the end of the document.";
        setLastAnswer({ query: rawQuery, reply: endMsg });
        speakAndResume(endMsg, 'polite', true);
      } else {
        const noDocMsg = "No active document is being read. Say 'read this' to scan a document.";
        setLastAnswer({ query: rawQuery, reply: noDocMsg });
        speakAndResume(noDocMsg, 'polite', true);
      }
      return;
    }

    // =========================================================================
    // 10. DIRECT APPLICATION NAVIGATION
    // =========================================================================
    if (resolution.intent === 'OPEN_OCR') {
      setDetectedIntent('OPEN_OCR');
      setLastAction('NAVIGATE_OCR');
      setLastRoute(ROUTES.OCR);
      setLastNavigationStatus('executed');
      const navMsg = "Opening document reader.";
      setLastAnswer({ query: rawQuery, reply: navMsg, route: ROUTES.OCR });
      if (location.pathname !== ROUTES.OCR) {
        navigate(ROUTES.OCR, { state: { autoScan: false, timestamp: Date.now() } });
      }
      speakAndResume(navMsg, 'assertive', true);
      return;
    }

    if (resolution.intent === 'OPEN_MEMORY') {
      setDetectedIntent('OPEN_MEMORY');
      setLastAction('NAVIGATE_MEMORY');
      setLastRoute(ROUTES.MEMORY);
      setLastNavigationStatus('executed');
      const navMsg = "Opening Smart Memory.";
      setLastAnswer({ query: rawQuery, reply: navMsg, route: ROUTES.MEMORY });
      if (location.pathname !== ROUTES.MEMORY) {
        navigate(ROUTES.MEMORY);
      }
      speakAndResume(navMsg, 'assertive', true);
      return;
    }

    if (resolution.intent === 'OPEN_SETTINGS') {
      setDetectedIntent('OPEN_SETTINGS');
      const navMsg = "Opening settings.";
      setLastAnswer({ query: rawQuery, reply: navMsg, route: ROUTES.SETTINGS });
      if (location.pathname !== ROUTES.SETTINGS) {
        navigate(ROUTES.SETTINGS);
      }
      speakAndResume(navMsg, 'assertive', true);
      return;
    }

    if (resolution.intent === 'OPEN_HOME') {
      setDetectedIntent('OPEN_HOME');
      const navMsg = "Navigating to home.";
      setLastAnswer({ query: rawQuery, reply: navMsg, route: ROUTES.HOME });
      if (location.pathname !== ROUTES.HOME) {
        navigate(ROUTES.HOME);
      }
      speakAndResume(navMsg, 'assertive', true);
      return;
    }

    if (resolution.intent === 'EMERGENCY_SOS') {
      setDetectedIntent('EMERGENCY_SOS');
      const msg = "Emergency assistance opened. Ready to trigger SOS beacon or call caregiver.";
      setLastAnswer({ query: rawQuery, reply: msg, route: ROUTES.EMERGENCY });
      speakAndResume(msg, 'assertive', false);
      setTimeout(() => {
        if (location.pathname !== ROUTES.EMERGENCY) navigate(ROUTES.EMERGENCY);
      }, 500);
      return;
    }

    // =========================================================================
    // 11. GENERAL INTELLIGENCE VIA CENTRAL AI ROUTER (Only if local deterministic patterns don't match)
    // =========================================================================
    try {
      setDetectedIntent('AI_QUERY');
      const aiResult = await aiRouter.processRequest({
        type: 'VOICE',
        transcript: clean,
        context: sessionContext,
        metadata: { component: 'VoiceCoordinator', lastSpokenText },
      });

      if (aiResult && (aiResult.spokenResponse || aiResult.summary)) {
        if (aiResult.intent === 'NAVIGATION' && aiResult.targetRoute) {
          const navMsg = aiResult.spokenResponse || 'Navigating...';
          setLastAnswer({ query: rawQuery, reply: navMsg, route: aiResult.targetRoute });
          speakAndResume(navMsg, 'assertive', true);
          setTimeout(() => {
            if (location.pathname !== aiResult.targetRoute) navigate(aiResult.targetRoute);
          }, 600);
          return;
        }

        const reply = aiResult.spokenResponse || aiResult.summary;
        setLastAnswer({ query: rawQuery, reply });
        speakAndResume(reply, 'assertive', true);

        updateSessionContext({
          analysis: reply,
          type: 'Voice Conversation',
        });

        memoryStorage.saveMemory({
          name: `Voice: "${clean.substring(0, 24)}"`,
          location: 'Voice Assistant',
          text: reply,
          summary: reply,
          userQuestion: clean,
          type: 'Conversation',
        });
      } else {
        setDetectedIntent('UNKNOWN');
        earcons.playError();
        const fallback = "I didn't understand that. Please try again.";
        setLastAnswer({ query: rawQuery, reply: fallback });
        speakAndResume(fallback, 'assertive', true);
      }
    } catch (err) {
      console.error('[VoiceCoordinator Exception]:', err);
      setDetectedIntent('ERROR');
      earcons.playError();
      const errorMsg = "I didn't understand that. Please try again.";
      setLastAnswer({ query: rawQuery, reply: errorMsg });
      speakAndResume(errorMsg, 'assertive', true);
    }
  }, [
    stopAssistant,
    lastSpokenText,
    speakAndResume,
    location.pathname,
    navigate,
    sessionContext,
    updateSessionContext,
    handleWakeGreeting,
    getNextOcrSection,
    rawStopListening,
    scheduleRecognitionRestart,
    speak,
    stopTTS,
  ]);

  // Keep ref up to date
  processCommandRef.current = executeCommand;

  /**
   * Keyboard Shortcuts (Development & Accessibility Fallback):
   * - Spacebar: Toggles assistant listening or initializes wake word
   * - Escape: Stops speech and resets to IDLE / wake standby
   */
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!isWakeWordEnabled && micPermission !== 'granted') {
          initializeWakeWord();
        } else {
          toggleListening();
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        stopAssistant();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleListening, stopAssistant, isWakeWordEnabled, micPermission, initializeWakeWord]);

  // Window event listener for simulated voice commands (test suite & programmatic accessibility)
  useEffect(() => {
    const handleSimulateVoice = (e) => {
      const text = e.detail?.transcript;
      if (text) {
        if (typeof window.__deliverSpeechRecognitionResult === 'function') {
          window.__deliverSpeechRecognitionResult(text, true);
        } else {
          const wakeResult = parseWakeWord(text);
          if (wakeResult.matched && wakeResult.residualCommand) {
            setIsConversationActive(true);
            conversationActiveRef.current = true;
            executeCommand(wakeResult.residualCommand);
          } else if (wakeResult.matched) {
            handleWakeGreeting();
          } else {
            executeCommand(text);
          }
        }
      }
    };

    window.addEventListener('visionmate:simulate-voice', handleSimulateVoice);
    return () => window.removeEventListener('visionmate:simulate-voice', handleSimulateVoice);
  }, [executeCommand, handleWakeGreeting]);

  const value = {
    // Voice Core States
    voiceState,
    isListening,
    isPlaying,
    isConversationActive,
    detectedIntent,
    lastAnswer,
    lastSpokenText,
    currentTranscript,
    interimTranscript,
    fullTranscript,
    lastSpeechError,
    micPermission,

    // Wake Word States & Controls
    wakeWordState,
    wakeWordEngine: WAKE_WORD_ENGINE_INFO.name,
    wakeWordEngineInfo: WAKE_WORD_ENGINE_INFO,
    isWakeWordEnabled,
    lastDetectedWakePhrase,
    lastWakeWordError,
    initializeWakeWord,
    toggleWakeWord,

    // Diagnostic Pipeline Telemetry
    lastRawTranscript,
    lastNormalizedTranscript,
    lastWakeMatch,
    lastExtractedCommand,
    lastIgnoredReason,
    lastAction,
    lastRoute,
    lastNavigationStatus,

    // Actions
    startListening: startListeningWithBargeIn,
    stopListening: rawStopListening,
    toggleListening,
    stopAssistant,
    cancelVoice: stopAssistant, // Alias for backward compatibility
    processCommand: executeCommand,
    repeatLastResponse: () => {
      if (lastSpokenText) speakAndResume(lastSpokenText, 'assertive', true);
    },
    speakResponse: speakAndResume,
  };

  return (
    <VoiceCoordinatorContext.Provider value={value}>
      {children}
    </VoiceCoordinatorContext.Provider>
  );
};

export const useVoiceCoordinator = () => {
  const context = useContext(VoiceCoordinatorContext);
  if (!context) {
    throw new Error('useVoiceCoordinator must be used within VoiceCoordinatorProvider');
  }
  return context;
};

export default VoiceCoordinatorContext;
