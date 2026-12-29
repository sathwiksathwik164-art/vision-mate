import React, { useState } from 'react';
import { FiActivity, FiChevronDown, FiChevronUp, FiVolume2, FiRadio } from 'react-icons/fi';
import { useVoiceCoordinator } from '../../context/VoiceCoordinatorContext';

export const VoiceDebugPanel = () => {
  // Only render in Vite development mode
  if (!import.meta.env.DEV) return null;

  const [isExpanded, setIsExpanded] = useState(false);

  const {
    voiceState,
    isListening,
    isPlaying,
    isConversationActive,
    detectedIntent,
    lastAnswer,
    fullTranscript,
    micPermission,
    lastSpeechError,
    wakeWordState,
    wakeWordEngine,
    lastDetectedWakePhrase,
    lastWakeWordError,
    isWakeWordEnabled,
    initializeWakeWord,
    toggleWakeWord,
    lastRawTranscript,
    lastNormalizedTranscript,
    lastWakeMatch,
    lastExtractedCommand,
    lastIgnoredReason,
    lastAction,
    lastRoute,
    lastNavigationStatus,
  } = useVoiceCoordinator();

  return (
    <div
      role="region"
      aria-label="Voice Development Diagnostics Panel"
      className="fixed bottom-3 left-3 z-50 font-mono text-[11px] select-none"
    >
      <div className="bg-slate-950/95 text-gray-200 border border-primary-500/50 rounded-xl shadow-glass backdrop-blur-md overflow-hidden max-w-sm transition-all">
        {/* Header Toggle */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full px-3 py-1.5 bg-slate-900/80 hover:bg-slate-800 flex items-center justify-between gap-2 text-accent-300 font-bold border-b border-white/10"
        >
          <span className="flex items-center gap-1.5">
            <FiActivity className={isListening ? 'text-danger-400 animate-pulse' : 'text-primary-400'} />
            Voice Diagnostics
          </span>
          <div className="flex items-center gap-1">
            {/* Wake Word Badge */}
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                wakeWordState === 'LISTENING'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : wakeWordState === 'SUSPENDED'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : wakeWordState === 'DETECTED'
                  ? 'bg-emerald-500 text-slate-950 font-black animate-pulse'
                  : wakeWordState === 'INITIALIZING'
                  ? 'bg-cyan-500/20 text-cyan-300 animate-pulse'
                  : wakeWordState === 'ERROR'
                  ? 'bg-rose-500 text-white'
                  : 'bg-gray-800 text-gray-400'
              }`}
            >
              WAKE: {wakeWordState}
            </span>

            {/* Voice State Badge */}
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                voiceState === 'LISTENING'
                  ? 'bg-danger-500 text-white animate-pulse'
                  : voiceState === 'PROCESSING'
                  ? 'bg-accent-500 text-slate-950'
                  : voiceState === 'SPEAKING'
                  ? 'bg-emerald-500 text-slate-950'
                  : voiceState === 'ERROR'
                  ? 'bg-rose-500 text-white'
                  : 'bg-gray-800 text-gray-300'
              }`}
            >
              {voiceState}
            </span>
            {isExpanded ? <FiChevronDown /> : <FiChevronUp />}
          </div>
        </button>

        {/* Detailed Fields */}
        {isExpanded && (
          <div className="p-3 space-y-1.5 max-h-96 overflow-y-auto">
            {/* Wake Word Section */}
            <div className="pb-1 mb-1 border-b border-white/10 space-y-1">
              <div className="text-[10px] uppercase font-bold text-amber-400 flex items-center justify-between">
                <span>Wake Word System</span>
                <button
                  onClick={toggleWakeWord}
                  className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[9px] text-white"
                >
                  {isWakeWordEnabled ? 'Disable' : 'Enable'}
                </button>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Wake State:</span>
                <span className={`font-bold ${wakeWordState === 'SUSPENDED' ? 'text-cyan-300' : 'text-amber-300'}`}>{wakeWordState}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Engine:</span>
                <span className="font-medium text-gray-300 text-[10px] truncate max-w-[170px]" title={wakeWordEngine}>
                  {wakeWordEngine}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Last Wake Phrase:</span>
                <span className="font-bold text-emerald-300">
                  {lastDetectedWakePhrase ? `"${lastDetectedWakePhrase}"` : '(none)'}
                </span>
              </div>
              {lastWakeWordError && (
                <div className="text-danger-400 text-[10px]">
                  Wake Error: {String(lastWakeWordError)}
                </div>
              )}
            </div>

            {/* Voice Coordinator Section */}
            <div className="flex justify-between">
              <span className="text-gray-400">Voice State:</span>
              <span className="font-bold text-white">{voiceState}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Recognition (Mic):</span>
              <span className={isListening ? 'text-danger-400 font-bold' : 'text-gray-400'}>
                {isListening ? 'Active' : 'Stopped'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">TTS Audio:</span>
              <span className={isPlaying ? 'text-emerald-400 font-bold' : 'text-gray-400'}>
                {isPlaying ? 'Speaking' : 'Inactive'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Conversation:</span>
              <span className={isConversationActive ? 'text-accent-400 font-bold' : 'text-gray-400'}>
                {isConversationActive ? 'Loop Active' : 'Passive Standby'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Mic Permission:</span>
              <span className={micPermission === 'granted' ? 'text-emerald-400' : 'text-danger-400'}>
                {micPermission}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Routed Intent:</span>
              <span className="font-bold text-accent-300">{detectedIntent || 'NONE'}</span>
            </div>

            {/* Telemetry Stream */}
            <div className="pt-1 border-t border-white/10 space-y-1">
              <div className="text-[10px] uppercase font-bold text-cyan-400">
                Pipeline Telemetry
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">RAW TRANSCRIPT:</span>
                <span className="text-gray-200 block truncate font-medium bg-white/5 px-1 py-0.5 rounded">
                  {lastRawTranscript ? `"${lastRawTranscript}"` : '(none)'}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">NORMALIZED TRANSCRIPT:</span>
                <span className="text-amber-200 block truncate font-medium bg-white/5 px-1 py-0.5 rounded">
                  {lastNormalizedTranscript ? `"${lastNormalizedTranscript}"` : '(none)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 text-[10px]">WAKE MATCH:</span>
                <span className={lastWakeMatch ? 'text-emerald-400 font-bold' : 'text-gray-400'}>
                  {lastWakeMatch ? 'MATCHED' : 'NO'}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">EXTRACTED COMMAND:</span>
                <span className="text-accent-300 block truncate font-medium bg-white/5 px-1 py-0.5 rounded">
                  {lastExtractedCommand ? `"${lastExtractedCommand}"` : '(none)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 text-[10px]">ACTION:</span>
                <span className="text-emerald-300 font-bold">
                  {lastAction || '(none)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 text-[10px]">NAVIGATION:</span>
                <span className={lastNavigationStatus === 'executed' ? 'text-emerald-400 font-bold' : 'text-gray-400'}>
                  {lastNavigationStatus || 'idle'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 text-[10px]">ROUTE:</span>
                <span className="text-cyan-300 font-bold">
                  {lastRoute || '(none)'}
                </span>
              </div>
              {lastIgnoredReason && (
                <div>
                  <span className="text-rose-400 block text-[10px]">WHY IGNORED:</span>
                  <span className="text-rose-300 block text-[9px] bg-rose-950/40 border border-rose-800/40 px-1 py-0.5 rounded">
                    {lastIgnoredReason}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-1 border-t border-white/10">
              <span className="text-gray-400 block mb-0.5">Last Assistant Response:</span>
              <span className="text-emerald-200 block line-clamp-2 text-[10px]">
                {lastAnswer?.reply || '(none)'}
              </span>
            </div>
            {lastSpeechError && (
              <div className="text-danger-400 text-[10px] pt-1 border-t border-white/10">
                STT Error: {String(lastSpeechError)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default VoiceDebugPanel;
