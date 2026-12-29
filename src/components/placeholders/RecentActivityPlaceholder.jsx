import React, { useState, useEffect } from 'react';
import { FiClock, FiFileText, FiCamera, FiMic, FiChevronRight, FiAlertTriangle, FiCompass } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import SectionCard from '../ui/SectionCard';
import { memoryStorage } from '../../services/memoryStorage';
import { ROUTES } from '../../constants/routes';

export const RecentActivityPlaceholder = () => {
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    const memories = memoryStorage.getMemories();
    const recent = memories.slice(0, 4).map((m) => {
      let icon = FiCamera;
      let tag = 'Vision';

      if (m.type === 'Document' || m.type === 'OCR') {
        icon = FiFileText;
        tag = 'Text Read';
      } else if (m.type === 'Hazard' || (m.safetyAlerts && m.safetyAlerts.length > 0)) {
        icon = FiAlertTriangle;
        tag = 'Safety';
      } else if (m.type === 'Object') {
        icon = FiCompass;
        tag = 'Object';
      } else if (m.type === 'Conversation') {
        icon = FiMic;
        tag = 'Assistant';
      }

      return {
        id: m.id,
        title: m.userQuestion ? `Query: "${m.userQuestion}"` : m.name || m.title || 'Vision Analysis',
        time: getRelativeTime(m.timestamp),
        icon,
        tag,
      };
    });
    setActivities(recent);
  }, []);

  return (
    <SectionCard
      title="Recent Activity"
      subtitle="History of your intelligent vision interactions"
      action={
        <button
          onClick={() => navigate(ROUTES.MEMORY)}
          className="text-xs font-bold text-primary-500 hover:text-primary-600 flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-primary-500 rounded-md p-1"
          aria-label="View all recent activities in Smart Memory"
        >
          View All <FiChevronRight />
        </button>
      }
    >
      {activities.length > 0 ? (
        <div className="space-y-3">
          {activities.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => navigate(ROUTES.MEMORY)}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="p-2.5 rounded-xl bg-primary-500/10 text-primary-500">
                    <Icon className="text-lg" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">
                      {item.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <FiClock className="text-xs" /> {item.time}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                        {item.tag}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 text-center space-y-2 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-200 dark:border-gray-700">
          <p className="text-sm font-bold text-gray-600 dark:text-gray-300">No recent interactions yet.</p>
          <p className="text-xs text-gray-400">
            Your camera, OCR, and voice interactions will appear here after you use VisionMate.
          </p>
        </div>
      )}
    </SectionCard>
  );
};

function getRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays} days ago`;
}

export default RecentActivityPlaceholder;
