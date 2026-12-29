import React, { useState, useEffect } from 'react';
import {
  FiCamera,
  FiFileText,
  FiCompass,
  FiAlertTriangle,
  FiSettings,
  FiCheckCircle,
  FiClock,
  FiCalendar,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../layout/PageContainer';
import HeroAIAssistant from '../components/ui/HeroAIAssistant';
import { ROUTES } from '../constants/routes';
import { useVoiceCoordinator } from '../context/VoiceCoordinatorContext';

export const Home = () => {
  const navigate = useNavigate();
  const [currentDateTime, setCurrentDateTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentDateTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedDate = currentDateTime.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const formattedTime = currentDateTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const { wakeWordState, isWakeWordEnabled } = useVoiceCoordinator();
  const isWakeReady = isWakeWordEnabled && wakeWordState === 'LISTENING';

  return (
    <PageContainer ariaLabel="VisionMate Voice-First Accessibility Hub">
      {/* Top Status & Clock */}
      <div className="flex items-center justify-between gap-2 mb-4 px-1 text-xs">
        <div className="flex items-center gap-2">
          <span className={`font-black px-2.5 py-0.5 rounded-full text-white flex items-center gap-1 ${
            isWakeReady ? 'bg-amber-500' : 'bg-primary-500'
          }`}>
            <FiCheckCircle className="text-xs" /> {isWakeReady ? 'Wake Word: Standby' : 'System Ready'}
          </span>
          <span className="font-semibold text-gray-600 dark:text-gray-300 flex items-center gap-1">
            <FiCalendar className="text-primary-500" /> {formattedDate}
          </span>
          <span className="font-bold text-accent-500 flex items-center gap-1">
            <FiClock /> {formattedTime}
          </span>
        </div>
        <span className="text-gray-400 font-medium hidden sm:inline">
          {isWakeReady ? 'Hands-Free "Hey VisionMate" Active' : 'Voice-First Operating Mode'}
        </span>
      </div>

      {/* Primary Voice-First Assistant Status Hub */}
      <HeroAIAssistant />

      {/* Manual Fallback Tool Access (Secondary) */}
      <section className="mt-8 mb-4" aria-label="Manual Fallback Navigation Controls">
        <h2 className="text-xs uppercase font-extrabold tracking-widest text-gray-400 mb-3 px-1">
          Manual Fallbacks (Touch / Sighted Navigation)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => navigate(ROUTES.CAMERA)}
            className="p-3.5 rounded-2xl glass-card flex flex-col items-center justify-center gap-2 text-center hover:border-primary-500 hover:text-primary-500 transition-all active:scale-95"
            aria-label="Open Camera Vision Scanner fallback"
          >
            <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-500 flex items-center justify-center text-xl">
              <FiCamera />
            </div>
            <span className="text-xs font-bold text-gray-800 dark:text-gray-200">Camera Scan</span>
          </button>

          <button
            onClick={() => navigate(ROUTES.OCR)}
            className="p-3.5 rounded-2xl glass-card flex flex-col items-center justify-center gap-2 text-center hover:border-accent-500 hover:text-accent-500 transition-all active:scale-95"
            aria-label="Open Document OCR Reader fallback"
          >
            <div className="w-10 h-10 rounded-xl bg-accent-500/10 text-accent-500 flex items-center justify-center text-xl">
              <FiFileText />
            </div>
            <span className="text-xs font-bold text-gray-800 dark:text-gray-200">OCR Reader</span>
          </button>

          <button
            onClick={() => navigate(ROUTES.MEMORY)}
            className="p-3.5 rounded-2xl glass-card flex flex-col items-center justify-center gap-2 text-center hover:border-warning-500 hover:text-warning-500 transition-all active:scale-95"
            aria-label="Open Smart Memory Index fallback"
          >
            <div className="w-10 h-10 rounded-xl bg-warning-500/10 text-warning-500 flex items-center justify-center text-xl">
              <FiCompass />
            </div>
            <span className="text-xs font-bold text-gray-800 dark:text-gray-200">Smart Memory</span>
          </button>

          <button
            onClick={() => navigate(ROUTES.EMERGENCY)}
            className="p-3.5 rounded-2xl glass-card flex flex-col items-center justify-center gap-2 text-center hover:border-danger-500 hover:text-danger-500 transition-all active:scale-95"
            aria-label="Open Emergency SOS Beacon fallback"
          >
            <div className="w-10 h-10 rounded-xl bg-danger-500/10 text-danger-500 flex items-center justify-center text-xl">
              <FiAlertTriangle />
            </div>
            <span className="text-xs font-bold text-gray-800 dark:text-gray-200">Emergency SOS</span>
          </button>
        </div>
      </section>
    </PageContainer>
  );
};

export default Home;
