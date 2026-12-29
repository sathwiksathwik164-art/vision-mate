import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { ToastProvider } from './context/ToastContext';
import { ConversationProvider } from './context/ConversationContext';
import { VoiceCoordinatorProvider } from './context/VoiceCoordinatorContext';
import AppRoutes from './routes/AppRoutes';

export const App = () => {
  return (
    <React.StrictMode>
      <AccessibilityProvider>
        <ToastProvider>
          <ConversationProvider>
            <BrowserRouter>
              <VoiceCoordinatorProvider>
                <AppRoutes />
              </VoiceCoordinatorProvider>
            </BrowserRouter>
          </ConversationProvider>
        </ToastProvider>
      </AccessibilityProvider>
    </React.StrictMode>
  );
};

export default App;
