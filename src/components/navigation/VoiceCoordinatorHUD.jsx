import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiMic,
  FiSquare,
  FiVolume2,
  FiX,
  FiZap,
  FiRotateCcw,
} from 'react-icons/fi';
import { useVoiceCoordinator } from '../../context/VoiceCoordinatorContext';

export const VoiceCoordinatorHUD = () => {
  const {
    voiceState,
    isListening,
    isPlaying,
    fullTranscript,
    lastAnswer,
    cancelVoice,
    repeatLastResponse,
    wakeWordState,
    isWakeWordEnabled,
  } = useVoiceCoordinator();

  const isProcessing = voiceState === 'PROCESSING';
  const isWakeDetected = wakeWordState === 'DETECTED';
  const isWakeStandby = isWakeWordEnabled && wakeWordState === 'LISTENING' && voiceState === 'IDLE';

  // Render HUD when active (listening, processing, speaking, wake detected, or showing transcript)
  const isActivelyEngaged = voiceState !== 'IDLE' || fullTranscript || isWakeDetected;

  return (
    <>
      {/* 1. Subtle Wake-Word Standby Pill (when idling but listening for wake word) */}
      <AnimatePresence>
        {isWakeStandby && !isActivelyEngaged && (
          <aside
            role="status"
            aria-label="Wake Word Standby Mode"
            className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
          >
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="px-3.5 py-1.5 rounded-full bg-slate-950/80 text-white border border-primary-500/30 shadow-glass backdrop-blur-md flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
              <span className="text-[11px] font-bold text-gray-300">
                Standby: Say <strong className="text-accent-300">"Hey VisionMate"</strong>
              </span>
            </motion.div>
          </aside>
        )}
      </AnimatePresence>

      {/* 2. Main Voice Coordinator HUD */}
      <AnimatePresence>
        {isActivelyEngaged && (
          <aside
            role="region"
            aria-label="Active Voice Assistant Status"
            className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-50 w-[94%] max-w-lg pointer-events-auto"
          >
            <motion.div
              initial={{ opacity: 0, y: 25, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="p-4 rounded-3xl glass-panel bg-slate-950/90 text-white border-2 border-primary-500/40 shadow-glow backdrop-blur-xl flex flex-col gap-2.5"
            >
              {/* Header: Status & Quick Controls */}
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  {/* State Indicator Orb */}
                  <span
                    className={`w-3 h-3 rounded-full ${
                      isWakeDetected
                        ? 'bg-amber-400 animate-ping'
                        : isListening
                        ? 'bg-danger-500 animate-ping'
                        : isProcessing
                        ? 'bg-accent-400 animate-pulse'
                        : isPlaying
                        ? 'bg-emerald-400 animate-bounce'
                        : 'bg-primary-500'
                    }`}
                  />
                  <span className="text-xs uppercase font-extrabold tracking-wider text-accent-300">
                    {isWakeDetected
                      ? '✨ "Hey VisionMate" Detected'
                      : isListening
                      ? '🔴 Listening for Command...'
                      : isProcessing
                      ? '⚡ Analyzing Command...'
                      : isPlaying
                      ? '🔊 Speaking Response...'
                      : 'VisionMate AI Voice'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Repeat Button */}
                  {lastAnswer && !isListening && (
                    <button
                      onClick={repeatLastResponse}
                      aria-label="Repeat last assistant response"
                      title="Repeat response"
                      className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs flex items-center gap-1 font-bold transition-all"
                    >
                      <FiRotateCcw className="text-xs" />
                    </button>
                  )}

                  {/* Cancel / Stop Button */}
                  <button
                    onClick={cancelVoice}
                    aria-label="Stop assistant audio and cancel listening"
                    title="Stop (Esc)"
                    className="p-1.5 rounded-full bg-danger-500/20 hover:bg-danger-500/40 text-danger-300 text-xs flex items-center gap-1 font-bold transition-all"
                  >
                    <FiSquare className="text-xs" />
                    <span className="text-[10px]">Stop</span>
                  </button>
                </div>
              </div>

              {/* Live Transcript or Response */}
              <div aria-live="assertive" className="text-sm font-medium text-gray-100 min-h-[22px]">
                {isListening && (
                  <p className="italic text-accent-200">
                    {fullTranscript ? `"${fullTranscript}"` : 'Listening... Speak your question now.'}
                  </p>
                )}

                {isProcessing && (
                  <p className="text-gray-300 flex items-center gap-2">
                    <FiZap className="text-accent-400 animate-spin" />
                    <span>Processing: "{fullTranscript || 'command'}"...</span>
                  </p>
                )}

                {!isListening && !isProcessing && lastAnswer && (
                  <p className="line-clamp-2 text-gray-200">
                    {lastAnswer.reply}
                  </p>
                )}
              </div>

              {/* Keyboard shortcut hint for screen reader users */}
              <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1 border-t border-white/5">
                <span>Say <strong>"Hey VisionMate"</strong> or press <strong>Spacebar</strong></span>
                <span>Say <strong>"Stop"</strong> or press <strong>Esc</strong></span>
              </div>
            </motion.div>
          </aside>
        )}
      </AnimatePresence>
    </>
  );
};

export default VoiceCoordinatorHUD;
