import React from 'react';
import { motion } from 'framer-motion';
import { FiCamera } from 'react-icons/fi';
import { useVoiceAnnouncement } from '../../hooks/useVoiceAnnouncement';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';

export const CameraButtonPlaceholder = ({ className }) => {
  const { speak } = useVoiceAnnouncement();
  const navigate = useNavigate();

  const handleClick = () => {
    speak('Opening Camera Vision Mode');
    navigate(ROUTES.CAMERA);
  };

  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      onClick={handleClick}
      aria-label="Open Camera Vision Scanner"
      className="w-full relative overflow-hidden rounded-3xl p-6 bg-gradient-to-r from-primary-600 to-accent-600 text-white shadow-glow hover:shadow-glow-accent transition-all duration-300 flex items-center justify-between group focus-visible:ring-4 focus-visible:ring-primary-500 min-h-[80px]"
    >
      <div className="flex items-center gap-4">
        <div className="p-3.5 rounded-2xl bg-white/20 backdrop-blur-md text-white group-hover:scale-110 transition-transform">
          <FiCamera className="text-3xl" />
        </div>
        <div className="text-left">
          <span className="text-xs uppercase font-bold tracking-wider text-accent-100">Quick Scan</span>
          <h3 className="text-xl font-extrabold">Instant Scene & Object Vision</h3>
        </div>
      </div>
      <div className="hidden sm:flex items-center gap-2 font-semibold text-sm bg-white/10 px-4 py-2 rounded-xl backdrop-blur-sm group-hover:bg-white/20 transition-colors">
        Open Viewfinder →
      </div>
    </motion.button>
  );
};

export default CameraButtonPlaceholder;
