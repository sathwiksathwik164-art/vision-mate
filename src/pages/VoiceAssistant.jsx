import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiMic,
  FiSend,
  FiUser,
  FiZap,
  FiPlay,
  FiSquare,
  FiX,
  FiAlertTriangle,
} from 'react-icons/fi';
import PageContainer from '../layout/PageContainer';
import PageTitle from '../components/ui/PageTitle';
import ReusableInput from '../components/ui/ReusableInput';
import IconButton from '../components/ui/IconButton';
import { useVoiceCoordinator } from '../context/VoiceCoordinatorContext';

export const VoiceAssistant = () => {
  const {
    voiceState,
    isListening,
    isPlaying,
    isProcessing,
    fullTranscript,
    lastAnswer,
    toggleListening,
    cancelVoice,
    repeatLastResponse,
    processCommand,
    speakWithAssistant,
  } = useVoiceCoordinator();

  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'assistant',
      text: 'Hello! I am VisionMate AI. What can I help you with today? Speak naturally or press Spacebar to talk.',
      time: 'Just now',
    },
  ]);

  // Sync new answers from global VoiceCoordinator into chat messages
  useEffect(() => {
    if (lastAnswer && lastAnswer.reply) {
      setMessages((prev) => {
        // Prevent duplicate appending
        const exists = prev.some((m) => m.text === lastAnswer.reply);
        if (exists) return prev;

        const newItems = [];
        if (lastAnswer.query) {
          newItems.push({
            id: Date.now() - 1,
            sender: 'user',
            text: lastAnswer.query,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        }
        newItems.push({
          id: Date.now(),
          sender: 'assistant',
          text: lastAnswer.reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });

        return [...prev, ...newItems];
      });
    }
  }, [lastAnswer]);

  const suggestions = [
    'What medicine did I show you?',
    'What is in front of me?',
    'What was written on the white package?',
    'Read this',
    'Find my phone',
    'Emergency',
  ];

  const handleSendText = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText('');
    processCommand(text);
  };

  return (
    <PageContainer ariaLabel="Voice Assistant Conversational Interface">
      <PageTitle
        title="Voice Assistant"
        subtitle="Global Voice Coordinator • Press Spacebar to talk or Esc to stop audio"
      />

      {/* Main Voice Mic Hardware Card */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl mb-6 flex flex-col items-center justify-center text-center bg-gradient-to-b from-primary-500/15 via-surface to-accent-500/10 dark:from-primary-950/40 dark:via-dark border border-primary-500/30 shadow-glass">
        
        {/* Assistant Status Badge */}
        <div className="flex items-center gap-2 mb-4">
          <span className={`text-xs uppercase font-extrabold tracking-widest px-3 py-1 rounded-full border flex items-center gap-1.5 ${
            isListening ? 'bg-danger-500/20 text-danger-400 border-danger-500/30 animate-pulse' :
            isProcessing ? 'bg-accent-500/20 text-accent-400 border-accent-500/30' :
            isPlaying ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
            'bg-primary-500/10 text-primary-500 border-primary-500/20'
          }`}>
            <FiZap className="animate-bounce" /> Status: {voiceState.toUpperCase()}
          </span>
        </div>

        {/* Dynamic Pulsing Mic Orb */}
        <div className="relative inline-flex items-center justify-center mb-4">
          {isListening && (
            <motion.div
              animate={{ scale: [1, 1.35, 1] }}
              transition={{ duration: 0.6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full bg-danger-500/40 pointer-events-none"
            />
          )}

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleListening}
            aria-label={isListening ? 'Stop listening' : 'Start microphone recording'}
            title={isListening ? 'Stop listening (Esc)' : 'Speak to assistant (Spacebar)'}
            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-glow transition-all duration-300 ${
              isListening
                ? 'bg-danger-500 shadow-[0_0_35px_rgba(239,68,68,0.7)] animate-pulse'
                : 'bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-500 hover:shadow-glow-accent'
            }`}
          >
            {isListening ? <FiSquare className="text-white" /> : <FiMic className="text-white" />}
          </motion.button>
        </div>

        {/* Status Text & Controls */}
        {isListening ? (
          <div className="flex flex-col items-center space-y-2 w-full max-w-md">
            <span className="text-base sm:text-lg font-mono font-extrabold text-danger-500 bg-danger-500/10 px-4 py-1 rounded-full border border-danger-500/20 animate-pulse">
              🔴 Listening with Barge-In Active
            </span>
            <button
              onClick={cancelVoice}
              className="text-xs font-bold text-gray-400 hover:text-danger-500 flex items-center gap-1 mt-1"
            >
              <FiX /> Cancel Listening
            </button>
          </div>
        ) : (
          <div>
            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white mt-1">
              Tap Mic Orb or Press Spacebar
            </h3>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Earcons Active • Say "Stop" or press Esc anytime to interrupt
            </p>
          </div>
        )}

        {/* Live Speech Recognition Transcript Card */}
        {fullTranscript && (
          <div className="mt-4 w-full max-w-md p-3.5 rounded-2xl glass-card bg-slate-900 text-white border border-accent-500/40 text-left">
            <span className="text-[10px] font-bold text-accent-400 uppercase tracking-wider block mb-1">
              Live Speech Transcript:
            </span>
            <p className="text-sm font-medium italic text-gray-200">
              "{fullTranscript}"
            </p>
          </div>
        )}
      </div>

      {/* Suggestion Chips */}
      <div className="mb-6">
        <span className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-2.5 block">
          AI Voice Suggestions — Tap to Ask:
        </span>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((sug, idx) => (
            <button
              key={idx}
              onClick={() => processCommand(sug)}
              className="px-3.5 py-2 rounded-2xl glass-card text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-primary-500 hover:text-primary-500 transition-all flex items-center gap-1.5 active:scale-95"
            >
              <FiZap className="text-accent-500" /> {sug}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Thread Bubbles */}
      <div className="glass-card p-4 sm:p-6 rounded-3xl mb-6 space-y-4 max-h-[360px] overflow-y-auto">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-2 mb-1 px-1">
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1">
                  {msg.sender === 'user' ? <FiUser /> : <FiZap className="text-primary-500" />}
                  {msg.sender === 'user' ? 'You' : 'VisionMate AI'}
                </span>
                <span className="text-[10px] text-gray-400">{msg.time}</span>
              </div>
              
              <div
                className={`p-4 rounded-2xl max-w-md text-sm md:text-base leading-relaxed shadow-sm relative group ${
                  msg.sender === 'user'
                    ? 'bg-primary-500 text-white rounded-br-none font-medium'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-bl-none border border-gray-200 dark:border-gray-700'
                }`}
              >
                {msg.text}
                
                {msg.sender === 'assistant' && (
                  <div className="mt-2.5 pt-2 border-t border-gray-200/50 dark:border-gray-700/50 flex items-center gap-2">
                    <button
                      onClick={() => speakWithAssistant(msg.text, 'assertive', true)}
                      aria-label="Replay speech audio"
                      className="inline-flex items-center text-xs font-bold text-primary-500 hover:underline gap-1"
                    >
                      <FiPlay className="text-xs" /> Replay Speech
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Text Input Fallback Bar */}
      <form onSubmit={handleSendText} className="flex items-center gap-2">
        <ReusableInput
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Speak naturally or type a question (Spacebar to talk)..."
          className="mb-0"
        />
        <IconButton
          type="submit"
          icon={FiSend}
          variant="primary"
          ariaLabel="Send message to assistant"
          disabled={isProcessing}
        />
      </form>
    </PageContainer>
  );
};

export default VoiceAssistant;
