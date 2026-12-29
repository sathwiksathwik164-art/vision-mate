import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FiMic, FiSquare } from 'react-icons/fi';
import { pulseRing } from '../../animations/variants';
import { useVoiceAnnouncement } from '../../hooks/useVoiceAnnouncement';
import { cn } from '../../utils/cn';

export const VoiceButtonPlaceholder = ({ size = 'lg', className }) => {
  const [isListening, setIsListening] = useState(false);
  const { speak } = useVoiceAnnouncement();

  const handleToggleVoice = () => {
    const nextState = !isListening;
    setIsListening(nextState);
    if (nextState) {
      speak('Voice Assistant active. Listening for your command...', 'assertive');
    } else {
      speak('Voice Assistant paused.', 'polite');
    }
  };

  const sizeStyles = {
    md: 'w-16 h-16 text-2xl',
    lg: 'w-20 h-20 text-3xl',
    xl: 'w-24 h-24 text-4xl',
  };

  return (
    <div className="relative inline-flex items-center justify-center">
      {/* Animated Sound Wave Rings */}
      {isListening && (
        <>
          <motion.div
            variants={pulseRing}
            initial="initial"
            animate="animate"
            className="absolute inset-0 rounded-full bg-accent-500/40 pointer-events-none"
          />
          <motion.div
            variants={pulseRing}
            initial="initial"
            animate="animate"
            transition={{ delay: 0.7 }}
            className="absolute inset-0 rounded-full bg-primary-500/40 pointer-events-none"
          />
        </>
      )}

      {/* Main Trigger Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleToggleVoice}
        aria-label={isListening ? 'Stop voice input' : 'Start voice input assistant'}
        aria-pressed={isListening}
        className={cn(
          'relative z-10 rounded-full flex items-center justify-center text-white font-bold transition-all duration-300 shadow-glow focus-visible:ring-4 focus-visible:ring-primary-500',
          isListening
            ? 'bg-danger-500 shadow-[0_0_30px_rgba(239,68,68,0.5)]'
            : 'bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-500 hover:brightness-110',
          sizeStyles[size],
          className
        )}
      >
        {isListening ? (
          <FiSquare className="animate-pulse text-white" />
        ) : (
          <FiMic className="text-white" />
        )}
      </motion.button>
    </div>
  );
};

export default VoiceButtonPlaceholder;
