import React from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiMic, FiSquare } from 'react-icons/fi';
import { ROUTES } from '../../constants/routes';
import { useVoiceCoordinator } from '../../context/VoiceCoordinatorContext';

export const FloatingActionButton = () => {
  const location = useLocation();
  const { isListening, toggleListening } = useVoiceCoordinator();

  // Hide FAB on splash or voice assistant page
  if (location.pathname === ROUTES.SPLASH || location.pathname === ROUTES.VOICE) {
    return null;
  }

  return (
    <div className="fixed bottom-24 right-5 sm:right-8 z-40">
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={toggleListening}
        aria-label={isListening ? "Stop voice listening" : "Activate voice assistant"}
        title={isListening ? "Stop listening" : "Talk to VisionMate (Spacebar)"}
        className={`w-14 h-14 min-w-[56px] min-h-[56px] rounded-full text-white flex items-center justify-center shadow-glow transition-all duration-300 border-2 border-white/20 focus-visible:ring-4 focus-visible:ring-primary-500 ${
          isListening
            ? 'bg-danger-500 shadow-[0_0_25px_rgba(239,68,68,0.7)] animate-pulse'
            : 'bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-500 hover:shadow-glow-accent'
        }`}
      >
        {isListening ? <FiSquare className="text-xl" /> : <FiMic className="text-2xl" />}
      </motion.button>
    </div>
  );
};

export default FloatingActionButton;
