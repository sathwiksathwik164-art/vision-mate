import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiMic,
  FiSend,
  FiVolume2,
  FiZap,
  FiSquare,
  FiCheckCircle,
  FiRotateCcw,
  FiRadio,
} from 'react-icons/fi';
import { useVoiceCoordinator } from '../../context/VoiceCoordinatorContext';

export const HeroAIAssistant = () => {
  const {
    voiceState,
    isListening,
    isPlaying,
    isConversationActive,
    fullTranscript,
    lastAnswer,
    toggleListening,
    stopAssistant,
    repeatLastResponse,
    processCommand,
    wakeWordState,
    isWakeWordEnabled,
    initializeWakeWord,
    toggleWakeWord,
  } = useVoiceCoordinator();

  const [textInput, setTextInput] = useState('');

  const handleSendText = (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const text = textInput.trim();
    setTextInput('');
    processCommand(text);
  };

  // State-based theme styles
  const isStateListening = voiceState === 'LISTENING';
  const isStateProcessing = voiceState === 'PROCESSING';
  const isStateSpeaking = voiceState === 'SPEAKING';
  const isStateError = voiceState === 'ERROR';
  const isWakeActive = wakeWordState === 'LISTENING';
  const isWakeDetected = wakeWordState === 'DETECTED';

  return (
    <section className="mb-6 md:mb-8" aria-label="VisionMate Voice Assistant Interface">
      <div className="relative overflow-hidden glass-panel p-6 sm:p-10 rounded-3xl bg-gradient-to-b from-slate-900 via-dark to-slate-950 text-white border-2 border-primary-500/40 shadow-glow text-center flex flex-col items-center justify-center">
        
        {/* Badges: Voice State & Wake Word Status */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
          {/* Main State Badge */}
          <span
            className={`text-xs uppercase font-black tracking-widest px-4 py-1 rounded-full border flex items-center gap-1.5 transition-all ${
              isWakeDetected
                ? 'bg-amber-500/30 text-amber-300 border-amber-400 animate-pulse'
                : isStateListening
                ? 'bg-danger-500/20 text-danger-400 border-danger-500/40 animate-pulse'
                : isStateProcessing
                ? 'bg-accent-500/20 text-accent-300 border-accent-500/40 animate-pulse'
                : isStateSpeaking
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : isStateError
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-primary-500/20 text-primary-300 border-primary-500/30'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isWakeDetected
                  ? 'bg-amber-400 animate-ping'
                  : isStateListening
                  ? 'bg-danger-500 animate-ping'
                  : isStateProcessing
                  ? 'bg-accent-400'
                  : isStateSpeaking
                  ? 'bg-emerald-400 animate-pulse'
                  : isStateError
                  ? 'bg-rose-500'
                  : 'bg-primary-400'
              }`}
            />
            {isWakeDetected
              ? 'WAKING UP'
              : voiceState === 'LISTENING'
              ? 'LISTENING'
              : voiceState === 'PROCESSING'
              ? 'PROCESSING'
              : voiceState === 'SPEAKING'
              ? 'SPEAKING'
              : voiceState === 'ERROR'
              ? 'ERROR'
              : 'READY'}
          </span>

          {/* Wake Word Standby Beacon */}
          {isWakeActive && !isStateListening && (
            <button
              onClick={toggleWakeWord}
              title="Click to toggle Wake Word"
              className="text-[10px] font-bold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1 rounded-full border border-amber-500/30 flex items-center gap-1.5 transition-all"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              Wake Word: "Hey VisionMate" Active
            </button>
          )}

          {!isWakeWordEnabled && (
            <button
              onClick={initializeWakeWord}
              title="Click to activate hands-free wake word"
              className="text-[10px] font-bold text-primary-300 bg-primary-500/10 hover:bg-primary-500/20 px-3 py-1 rounded-full border border-primary-500/30 flex items-center gap-1.5 transition-all"
            >
              <FiRadio className="text-xs" />
              Enable "Hey VisionMate"
            </button>
          )}

          {isConversationActive && (
            <span className="text-[10px] font-bold text-accent-400 bg-accent-500/10 px-2.5 py-0.5 rounded-full border border-accent-500/20">
              Conversation Loop Active
            </span>
          )}
        </div>

        {/* Large Central Animated Status Orb */}
        <div className="relative my-3 inline-flex items-center justify-center">
          {/* Pulsing Aura Rings */}
          {isStateListening && (
            <motion.div
              animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0.2, 0.6] }}
              transition={{ duration: 0.8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full bg-danger-500/40 pointer-events-none"
            />
          )}
          {isStateSpeaking && (
            <motion.div
              animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0.2, 0.5] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full bg-emerald-500/30 pointer-events-none"
            />
          )}
          {isWakeDetected && (
            <motion.div
              animate={{ scale: [1, 1.4, 1], opacity: [0.7, 0.1, 0.7] }}
              transition={{ duration: 0.5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full bg-amber-400/50 pointer-events-none"
            />
          )}

          {/* Central Touch Target Button */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleListening}
            aria-label={
              isStateListening
                ? 'Stop listening'
                : 'Activate VisionMate voice assistant'
            }
            title={isStateListening ? 'Stop (Esc)' : 'Speak to VisionMate (Spacebar)'}
            className={`w-28 h-28 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center text-white font-black shadow-glow transition-all duration-300 border-4 border-white/20 select-none ${
              isWakeDetected
                ? 'bg-amber-500 shadow-[0_0_40px_rgba(245,158,11,0.8)] animate-pulse'
                : isStateListening
                ? 'bg-danger-500 shadow-[0_0_40px_rgba(239,68,68,0.7)] animate-pulse'
                : isStateProcessing
                ? 'bg-gradient-to-tr from-accent-600 via-primary-600 to-accent-400'
                : isStateSpeaking
                ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-[0_0_35px_rgba(16,185,129,0.5)]'
                : isStateError
                ? 'bg-rose-600'
                : 'bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-500 hover:shadow-glow-accent'
            }`}
          >
            {isWakeDetected ? (
              <>
                <FiZap className="text-3xl sm:text-4xl animate-bounce mb-1" />
                <span className="text-[11px] uppercase tracking-wider">Waking</span>
              </>
            ) : isStateListening ? (
              <>
                <FiSquare className="text-3xl sm:text-4xl mb-1" />
                <span className="text-[11px] uppercase tracking-wider">Stop</span>
              </>
            ) : isStateProcessing ? (
              <>
                <FiZap className="text-3xl sm:text-4xl animate-spin mb-1" />
                <span className="text-[11px] uppercase tracking-wider">Thinking</span>
              </>
            ) : (
              <>
                <FiMic className="text-4xl sm:text-5xl mb-1" />
                <span className="text-[11px] uppercase tracking-wider">Tap to Talk</span>
              </>
            )}
          </motion.button>
        </div>

        {/* Current Voice Transcript / Response Display */}
        <div
          aria-live="assertive"
          className="w-full max-w-lg min-h-[48px] my-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-center"
        >
          {isWakeDetected ? (
            <p className="text-base sm:text-lg font-bold text-amber-300 animate-pulse">
              "Yes, how can I help?"
            </p>
          ) : isStateListening ? (
            <p className="text-base sm:text-lg font-semibold text-accent-300 italic">
              {fullTranscript ? `"${fullTranscript}"` : 'Listening... Speak your command now.'}
            </p>
          ) : isStateProcessing ? (
            <p className="text-base sm:text-lg font-semibold text-primary-300 flex items-center gap-2">
              <FiZap className="animate-spin" />
              <span>Thinking about "{fullTranscript || 'command'}"...</span>
            </p>
          ) : isStateSpeaking && lastAnswer ? (
            <p className="text-base sm:text-lg font-medium text-emerald-200">
              "{lastAnswer.reply}"
            </p>
          ) : lastAnswer ? (
            <p className="text-sm sm:text-base text-gray-200">
              "{lastAnswer.reply}"
            </p>
          ) : (
            <p className="text-sm text-gray-400 font-medium">
              Say: <strong className="text-white">"Hey VisionMate"</strong> or tap the microphone
            </p>
          )}
        </div>

        {/* Voice Control Buttons (Repeat / Stop) */}
        <div className="flex items-center gap-3 mt-1">
          {lastAnswer && (
            <button
              onClick={repeatLastResponse}
              aria-label="Repeat last assistant response"
              className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <FiRotateCcw className="text-sm" /> Repeat Response
            </button>
          )}

          <button
            onClick={stopAssistant}
            aria-label="Stop speech output and reset assistant"
            className="px-4 py-1.5 rounded-full bg-danger-500/20 hover:bg-danger-500/30 text-danger-300 border border-danger-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <FiSquare className="text-sm" /> Stop (Esc)
          </button>
        </div>

        {/* Manual Keyboard & Screen-Reader Input Fallback */}
        <form onSubmit={handleSendText} className="w-full max-w-md mt-5 flex items-center gap-2">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Type command if unable to speak..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-white/10 text-white placeholder-gray-400 text-xs sm:text-sm border border-white/20 focus:outline-none focus:border-primary-400"
          />
          <button
            type="submit"
            disabled={!textInput.trim()}
            aria-label="Send typed command"
            className="px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <FiSend /> Send
          </button>
        </form>

        {/* Accessibility Announcement Text */}
        <div className="text-[11px] text-gray-400 mt-3">
          Voice-First Accessibility • Say <strong>"Hey VisionMate"</strong> anytime or press <strong>Spacebar</strong>
        </div>
      </div>
    </section>
  );
};

export default HeroAIAssistant;
