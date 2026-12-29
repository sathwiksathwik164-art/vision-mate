import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiCamera, FiEye, FiSearch, FiFileText, FiAlertTriangle, FiMic, FiCheckCircle } from 'react-icons/fi';
import { cn } from '../../utils/cn';

/**
 * Animated AI Thinking Stage Progress Component
 * Displays real-time progress steps for holistic image analysis
 */
export const STAGES = [
  { id: 1, label: 'Capturing Image...', icon: FiCamera },
  { id: 2, label: 'Understanding Scene...', icon: FiEye },
  { id: 3, label: 'Detecting Objects...', icon: FiSearch },
  { id: 4, label: 'Reading Text...', icon: FiFileText },
  { id: 5, label: 'Checking Safety...', icon: FiAlertTriangle },
  { id: 6, label: 'Preparing Voice Response...', icon: FiMic },
  { id: 7, label: 'Ready', icon: FiCheckCircle },
];

export const AiThinkingStage = ({ currentStage = 1, className }) => {
  const activeStageObj = STAGES.find((s) => s.id === currentStage) || STAGES[0];
  const Icon = activeStageObj.icon;
  const progressPercent = Math.min(Math.round((currentStage / STAGES.length) * 100), 100);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'w-full glass-panel p-5 rounded-3xl bg-slate-900/90 text-white border border-primary-500/40 shadow-glow flex flex-col items-center justify-center text-center backdrop-blur-xl select-none',
        className
      )}
    >
      {/* Top Active Stage Icon with Pulse Aura */}
      <div className="relative mb-3 flex items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.25, 1], opacity: [0.6, 0.2, 0.6] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-0 rounded-full bg-accent-500/40 pointer-events-none"
        />
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary-600 to-accent-500 p-0.5 shadow-glow flex items-center justify-center relative z-10">
          <div className="w-full h-full bg-slate-950/80 rounded-[14px] flex items-center justify-center text-accent-300">
            <Icon className="text-2xl animate-pulse" />
          </div>
        </div>
      </div>

      {/* Active Stage Label */}
      <div className="h-7 mb-3 flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.h4
            key={activeStageObj.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="text-base font-extrabold tracking-wide text-gray-100 flex items-center gap-2"
          >
            {activeStageObj.label}
          </motion.h4>
        </AnimatePresence>
      </div>

      {/* Progress Bar */}
      <div className="w-full max-w-xs h-2 bg-gray-800 rounded-full overflow-hidden mb-2 border border-white/10 p-0.5">
        <motion.div
          initial={{ width: '0%' }}
          animate={{ width: `${progressPercent}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="h-full bg-gradient-to-r from-primary-500 via-accent-400 to-emerald-400 rounded-full shadow-glow"
        />
      </div>

      {/* Milestone Checkmarks */}
      <div className="flex items-center justify-center gap-1.5 mt-2">
        {STAGES.map((s) => (
          <div
            key={s.id}
            className={cn(
              'w-2 h-2 rounded-full transition-all duration-300',
              s.id < currentStage
                ? 'bg-emerald-400 scale-110 shadow-[0_0_8px_#10B981]'
                : s.id === currentStage
                ? 'bg-accent-400 animate-ping'
                : 'bg-gray-700'
            )}
          />
        ))}
      </div>
    </div>
  );
};

export default AiThinkingStage;
