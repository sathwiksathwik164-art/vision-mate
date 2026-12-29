import React from 'react';
import { FiEye, FiSun, FiMoon, FiShield, FiInfo } from 'react-icons/fi';
import { useAccessibility } from '../../hooks/useAccessibility';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import IconButton from '../ui/IconButton';

export const AppHeader = () => {
  const { highContrast, toggleHighContrast, announceScreenReader } = useAccessibility();
  const navigate = useNavigate();

  const handleContrastToggle = () => {
    toggleHighContrast();
    announceScreenReader(
      !highContrast ? 'High contrast mode enabled' : 'Standard contrast mode restored'
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-gray-200/80 dark:border-gray-800/80 px-4 py-3 sm:px-6">
      <div className="max-w-4xl mx-auto flex items-center justify-between">
        {/* Logo and App Title */}
        <button
          onClick={() => navigate(ROUTES.HOME)}
          className="flex items-center gap-3 group focus-visible:ring-4 focus-visible:ring-primary-500 rounded-2xl p-1 transition-transform active:scale-95 text-left"
          aria-label="VisionMate AI Home Page"
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary-600 to-accent-500 flex items-center justify-center text-white shadow-glow group-hover:scale-105 transition-transform">
            <FiEye className="text-2xl" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-white flex items-center gap-1.5">
              VisionMate <span className="text-xs px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-500 border border-primary-500/20 font-bold">AI</span>
            </span>
            <span className="block text-[11px] font-medium text-gray-500 dark:text-gray-400 -mt-0.5">
              Intelligent Companion
            </span>
          </div>
        </button>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Contrast Toggle Button */}
          <IconButton
            icon={highContrast ? FiSun : FiMoon}
            onClick={handleContrastToggle}
            ariaLabel={highContrast ? 'Switch to Standard Mode' : 'Switch to High Contrast Mode'}
            variant="ghost"
            size="sm"
          />

          {/* SOS Quick Trigger */}
          <button
            onClick={() => navigate(ROUTES.EMERGENCY)}
            aria-label="Open SOS Emergency Screen"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-danger-500/10 text-danger-500 hover:bg-danger-500/20 border border-danger-500/30 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-danger-500"
          >
            <FiShield className="text-sm animate-pulse" />
            <span>SOS</span>
          </button>

          {/* About / Info */}
          <IconButton
            icon={FiInfo}
            onClick={() => navigate(ROUTES.ABOUT)}
            ariaLabel="About VisionMate AI"
            variant="ghost"
            size="sm"
          />
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
