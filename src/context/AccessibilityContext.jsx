import React, { createContext, useState, useEffect } from 'react';

export const AccessibilityContext = createContext({
  highContrast: false,
  largeText: false,
  soundEffects: true,
  speechRate: 1.0,
  toggleHighContrast: () => {},
  toggleLargeText: () => {},
  toggleSoundEffects: () => {},
  setSpeechRate: () => {},
  announceScreenReader: () => {},
});

export const AccessibilityProvider = ({ children }) => {
  const [highContrast, setHighContrast] = useState(() => {
    return localStorage.getItem('vm_high_contrast') === 'true';
  });

  const [largeText, setLargeText] = useState(() => {
    return localStorage.getItem('vm_large_text') === 'true';
  });

  const [soundEffects, setSoundEffects] = useState(() => {
    return localStorage.getItem('vm_sound_effects') !== 'false';
  });

  const [speechRate, setSpeechRateState] = useState(() => {
    const rate = localStorage.getItem('vm_speech_rate');
    return rate ? parseFloat(rate) : 1.0;
  });

  // Apply root classes based on accessibility settings
  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add('high-contrast-mode');
    } else {
      root.classList.remove('high-contrast-mode');
    }
    localStorage.setItem('vm_high_contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    const root = document.documentElement;
    if (largeText) {
      root.classList.add('large-text-mode');
    } else {
      root.classList.remove('large-text-mode');
    }
    localStorage.setItem('vm_large_text', largeText);
  }, [largeText]);

  const toggleHighContrast = () => setHighContrast((prev) => !prev);
  const toggleLargeText = () => setLargeText((prev) => !prev);
  const toggleSoundEffects = () => {
    setSoundEffects((prev) => {
      localStorage.setItem('vm_sound_effects', !prev);
      return !prev;
    });
  };

  const setSpeechRate = (rate) => {
    setSpeechRateState(rate);
    localStorage.setItem('vm_speech_rate', rate);
  };

  /**
   * Accessible Text-to-Speech Announcement helper using Web Speech API if available
   */
  const announceScreenReader = (text, priority = 'polite') => {
    if (!text) return;
    
    // Live region announcement
    const announceElement = document.getElementById('a11y-announcer');
    if (announceElement) {
      announceElement.innerText = text;
    }

    // Optional Speech Synthesis announcement if sound is enabled
    if (soundEffects && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speechRate;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <AccessibilityContext.Provider
      value={{
        highContrast,
        largeText,
        soundEffects,
        speechRate,
        toggleHighContrast,
        toggleLargeText,
        toggleSoundEffects,
        setSpeechRate,
        announceScreenReader,
      }}
    >
      {/* Hidden ARIA Live Region for screen reader announcements */}
      <div
        id="a11y-announcer"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
      {children}
    </AccessibilityContext.Provider>
  );
};
