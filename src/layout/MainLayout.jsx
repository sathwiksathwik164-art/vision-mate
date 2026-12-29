import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AppHeader from '../components/navigation/AppHeader';
import BottomNav from '../components/navigation/BottomNav';
import FloatingActionButton from '../components/navigation/FloatingActionButton';
import ToastComponent from '../components/feedback/ToastComponent';
import VoiceCoordinatorHUD from '../components/navigation/VoiceCoordinatorHUD';
import VoiceDebugPanel from '../components/feedback/VoiceDebugPanel';
import { ROUTES } from '../constants/routes';

export const MainLayout = () => {
  const location = useLocation();
  const isSplash = location.pathname === ROUTES.SPLASH;

  return (
    <div className="min-h-screen flex flex-col bg-surface dark:bg-dark text-gray-900 dark:text-white relative font-sans antialiased selection:bg-primary-500 selection:text-white">
      {/* Toast Overlay */}
      <ToastComponent />

      {/* Global Voice Coordinator HUD */}
      {!isSplash && <VoiceCoordinatorHUD />}

      {/* Development Voice Diagnostics Panel */}
      {!isSplash && <VoiceDebugPanel />}

      {/* Header (Hidden on Splash Screen) */}
      {!isSplash && <AppHeader />}

      {/* Main Content Area */}
      <div className="flex-1 w-full">
        <Outlet />
      </div>

      {/* Floating Action Button */}
      {!isSplash && <FloatingActionButton />}

      {/* Bottom Navigation */}
      {!isSplash && <BottomNav />}
    </div>
  );
};

export default MainLayout;
