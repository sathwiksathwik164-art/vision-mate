import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { FiEye, FiZap, FiCheck, FiShield } from 'react-icons/fi';
import { ROUTES } from '../constants/routes';
import { APP_CONFIG } from '../constants/appConfig';
import { pulseRing } from '../animations/variants';
import { useVoiceAnnouncement } from '../hooks/useVoiceAnnouncement';

export const Splash = () => {
  const navigate = useNavigate();
  const { speak } = useVoiceAnnouncement();

  const [loadingStep, setLoadingStep] = useState(0);
  const loadingSteps = [
    'Calibrating Spatial Engine...',
    'Initializing Audio Assist...',
    'Optimizing High-Contrast Layout...',
    'VisionMate AI Ready',
  ];

  useEffect(() => {
    speak(`Welcome to ${APP_CONFIG.name}. ${APP_CONFIG.tagline}`);

    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev < loadingSteps.length - 1 ? prev + 1 : prev));
    }, 800);

    const timer = setTimeout(() => {
      navigate(ROUTES.HOME, { replace: true });
    }, 3600);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [navigate, speak]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between p-6 sm:p-8 bg-gradient-to-b from-slate-950 via-gray-900 to-primary-950 text-white select-none overflow-hidden font-sans">
      {/* Background Animated Glow Spheres */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[30rem] h-[30rem] bg-primary-500/20 rounded-full blur-[100px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[24rem] h-[24rem] bg-accent-500/15 rounded-full blur-[90px] pointer-events-none" />

      {/* Top Header Badge */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full pt-4 flex justify-center"
      >
        <span className="text-xs uppercase font-extrabold tracking-widest text-accent-300 bg-white/5 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10 shadow-glass flex items-center gap-2">
          <FiZap className="text-accent-400 animate-pulse" /> Next-Gen Accessible Vision AI
        </span>
      </motion.div>

      {/* Center Brand Hero */}
      <div className="flex flex-col items-center text-center max-w-sm relative z-10">
        {/* Animated Pulsing Logo Container */}
        <div className="relative mb-8">
          <motion.div
            variants={pulseRing}
            initial="initial"
            animate="animate"
            className="absolute -inset-4 rounded-full bg-accent-500/25 pointer-events-none"
          />
          <motion.div
            variants={pulseRing}
            initial="initial"
            animate="animate"
            transition={{ delay: 0.8 }}
            className="absolute -inset-8 rounded-full bg-primary-500/20 pointer-events-none"
          />

          <motion.div
            initial={{ scale: 0.4, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-400 p-1 shadow-glow"
          >
            <div className="w-full h-full bg-slate-950/60 backdrop-blur-xl rounded-[22px] flex items-center justify-center text-white border border-white/20">
              <FiEye className="text-6xl text-white drop-shadow-lg" />
            </div>
          </motion.div>
        </div>

        {/* Title */}
        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-4xl sm:text-5xl font-black tracking-tight text-white mb-3"
        >
          VisionMate <span className="bg-gradient-to-r from-primary-400 to-accent-300 bg-clip-text text-transparent">AI</span>
        </motion.h1>

        {/* Tagline */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="text-base sm:text-lg text-gray-300 font-medium leading-relaxed max-w-xs"
        >
          {APP_CONFIG.tagline}
        </motion.p>
      </div>

      {/* Footer Step Loader Progress */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="w-full max-w-xs flex flex-col items-center pb-6"
      >
        <div className="w-full h-2 bg-gray-800/80 rounded-full overflow-hidden mb-3 border border-white/10 p-0.5 backdrop-blur-sm">
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 3.4, ease: 'easeInOut' }}
            className="h-full bg-gradient-to-r from-primary-500 via-accent-400 to-emerald-400 rounded-full shadow-glow"
          />
        </div>

        <div className="h-6 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={loadingStep}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="text-xs font-semibold text-accent-300 tracking-wide flex items-center gap-1.5"
            >
              {loadingStep === 3 ? <FiCheck className="text-emerald-400" /> : <FiZap className="animate-bounce" />}
              {loadingSteps[loadingStep]}
            </motion.p>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};

export default Splash;
