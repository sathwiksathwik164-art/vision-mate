import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../layout/MainLayout';
import Splash from '../pages/Splash';
import Home from '../pages/Home';
import Camera from '../pages/Camera';
import OCR from '../pages/OCR';
import VoiceAssistant from '../pages/VoiceAssistant';
import Memory from '../pages/Memory';
import Emergency from '../pages/Emergency';
import Settings from '../pages/Settings';
import About from '../pages/About';
import ErrorBoundary from '../components/feedback/ErrorBoundary';
import { ROUTES } from '../constants/routes';

export const AppRoutes = () => {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Main Layout routes wrapper */}
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path={ROUTES.SPLASH} element={<Splash />} />
          <Route path={ROUTES.CAMERA} element={<Camera />} />
          <Route path={ROUTES.OCR} element={<OCR />} />
          <Route path={ROUTES.VOICE} element={<VoiceAssistant />} />
          <Route path={ROUTES.MEMORY} element={<Memory />} />
          <Route path={ROUTES.EMERGENCY} element={<Emergency />} />
          <Route path={ROUTES.SETTINGS} element={<Settings />} />
          <Route path={ROUTES.ABOUT} element={<About />} />
          
          {/* Fallback wildcard redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
};

export default AppRoutes;
