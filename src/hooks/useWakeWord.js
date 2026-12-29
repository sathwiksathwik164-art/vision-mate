import { useVoiceCoordinator } from '../context/VoiceCoordinatorContext';
import { WAKE_WORD_STATES, WAKE_WORD_ENGINE_INFO } from '../services/wakeWordService';

/**
 * Dedicated Hook for VisionMate Wake-Word Management
 * Sits directly on top of the VoiceCoordinator.
 */
export const useWakeWord = () => {
  const {
    wakeWordState,
    wakeWordEngine,
    wakeWordEngineInfo,
    isWakeWordEnabled,
    lastDetectedWakePhrase,
    lastWakeWordError,
    initializeWakeWord,
    toggleWakeWord,
    micPermission,
  } = useVoiceCoordinator();

  return {
    wakeWordState,
    wakeWordEngine: wakeWordEngine || WAKE_WORD_ENGINE_INFO.name,
    wakeWordEngineInfo: wakeWordEngineInfo || WAKE_WORD_ENGINE_INFO,
    isWakeWordEnabled,
    lastDetectedWakePhrase,
    lastWakeWordError,
    initializeWakeWord,
    toggleWakeWord,
    micPermission,
    isListeningForWakeWord: wakeWordState === WAKE_WORD_STATES.LISTENING,
    isWakeWordDetected: wakeWordState === WAKE_WORD_STATES.DETECTED,
  };
};

export default useWakeWord;
