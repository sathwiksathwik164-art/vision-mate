import { useAccessibility } from './useAccessibility';

export const useVoiceAnnouncement = () => {
  const { announceScreenReader } = useAccessibility();

  const speak = (message, priority = 'polite') => {
    announceScreenReader(message, priority);
  };

  return { speak };
};
