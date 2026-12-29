import React from 'react';
import { motion } from 'framer-motion';
import LoadingSpinner from './LoadingSpinner';

export const LoadingScreen = ({ message = 'Initializing VisionMate AI...' }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-surface/90 dark:bg-dark/90 backdrop-blur-md"
      role="alert"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex flex-col items-center max-w-xs text-center p-6 rounded-3xl glass-card">
        <LoadingSpinner size="lg" className="mb-4 text-primary-500" />
        <p className="text-base font-semibold text-gray-800 dark:text-gray-100">
          {message}
        </p>
      </div>
    </motion.div>
  );
};

export default LoadingScreen;
