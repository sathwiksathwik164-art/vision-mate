import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiHome, FiCamera, FiBookmark, FiSliders } from 'react-icons/fi';
import { ROUTES } from '../../constants/routes';
import { useVoiceAnnouncement } from '../../hooks/useVoiceAnnouncement';
import { cn } from '../../utils/cn';

export const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { speak } = useVoiceAnnouncement();

  const navItems = [
    { id: 'home', label: 'Home', path: ROUTES.HOME, icon: FiHome },
    { id: 'camera', label: 'Camera', path: ROUTES.CAMERA, icon: FiCamera },
    { id: 'memory', label: 'Smart Memory', path: ROUTES.MEMORY, icon: FiBookmark },
    { id: 'settings', label: 'Settings', path: ROUTES.SETTINGS, icon: FiSliders },
  ];

  const handleNavigate = (item) => {
    speak(`${item.label} tab selected`);
    navigate(item.path);
  };

  if (location.pathname === ROUTES.SPLASH) {
    return null;
  }

  return (
    <nav
      aria-label="Main Navigation Bar"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-lg select-none"
    >
      <div className="glass-panel rounded-full p-2 border border-white/40 dark:border-gray-800/80 shadow-2xl backdrop-blur-2xl bg-white/85 dark:bg-slate-900/85 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <button
              key={item.id}
              onClick={() => handleNavigate(item)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center py-2 px-4 rounded-full transition-all duration-300 min-h-[50px] min-w-[64px] focus-visible:ring-4 focus-visible:ring-primary-500',
                isActive ? 'text-primary-600 dark:text-primary-400 font-extrabold' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="activeTabIndicator"
                  className="absolute inset-0 bg-primary-500/15 dark:bg-primary-500/25 rounded-full border border-primary-500/40 shadow-sm"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                />
              )}

              <Icon className={cn('text-xl sm:text-2xl relative z-10 mb-0.5 transition-transform duration-300', isActive ? 'scale-110' : '')} />
              <span className="text-[11px] tracking-tight relative z-10 font-semibold">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
