import React from 'react';
import { FiFileText, FiCompass, FiAlertOctagon, FiMic } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { useVoiceAnnouncement } from '../../hooks/useVoiceAnnouncement';

export const QuickActions = () => {
  const navigate = useNavigate();
  const { speak } = useVoiceAnnouncement();

  const actions = [
    {
      id: 'ocr',
      label: 'Read Document',
      desc: 'OCR Text Reader',
      icon: FiFileText,
      color: 'bg-primary-500/10 text-primary-600 dark:text-primary-400 border-primary-500/20',
      route: ROUTES.OCR,
    },
    {
      id: 'voice',
      label: 'Voice Command',
      desc: 'Ask AI Assistant',
      icon: FiMic,
      color: 'bg-accent-500/10 text-accent-600 dark:text-accent-400 border-accent-500/20',
      route: ROUTES.VOICE,
    },
    {
      id: 'memory',
      label: 'Smart Memory',
      desc: 'Remember Objects',
      icon: FiCompass,
      color: 'bg-success-500/10 text-success-600 dark:text-success-400 border-success-500/20',
      route: ROUTES.MEMORY,
    },
    {
      id: 'emergency',
      label: 'SOS Emergency',
      desc: 'Quick Assistance',
      icon: FiAlertOctagon,
      color: 'bg-danger-500/10 text-danger-600 dark:text-danger-400 border-danger-500/20',
      route: ROUTES.EMERGENCY,
    },
  ];

  const handleAction = (action) => {
    speak(`Navigating to ${action.label}`);
    navigate(action.route);
  };

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:gap-4 my-6">
      {actions.map((act) => {
        const Icon = act.icon;
        return (
          <button
            key={act.id}
            onClick={() => handleAction(act)}
            aria-label={`${act.label}. ${act.desc}`}
            className="glass-card p-4 sm:p-5 rounded-3xl flex flex-col items-start text-left hover:border-primary-500/40 transition-all duration-300 group focus-visible:ring-4 focus-visible:ring-primary-500 min-h-[110px] justify-between"
          >
            <div className={`p-3 rounded-2xl border ${act.color} group-hover:scale-110 transition-transform duration-300`}>
              <Icon className="text-xl sm:text-2xl" />
            </div>
            <div>
              <h4 className="text-base font-bold text-gray-900 dark:text-white group-hover:text-primary-500 transition-colors">
                {act.label}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {act.desc}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default QuickActions;
