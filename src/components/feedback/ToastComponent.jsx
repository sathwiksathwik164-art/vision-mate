import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiCheckCircle, FiAlertTriangle, FiInfo, FiXCircle, FiX } from 'react-icons/fi';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';

export const ToastComponent = () => {
  const { toasts, removeToast } = useToast();

  const iconMap = {
    success: <FiCheckCircle className="text-xl text-success-500 flex-shrink-0" />,
    warning: <FiAlertTriangle className="text-xl text-warning-500 flex-shrink-0" />,
    danger: <FiXCircle className="text-xl text-danger-500 flex-shrink-0" />,
    info: <FiInfo className="text-xl text-primary-500 flex-shrink-0" />,
  };

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-5 right-5 left-5 md:left-auto md:w-96 z-50 flex flex-col gap-3 pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className={cn(
              'pointer-events-auto flex items-center justify-between gap-3 p-4 rounded-2xl glass-panel shadow-lg border-l-4',
              toast.type === 'success' ? 'border-l-success-500' :
              toast.type === 'warning' ? 'border-l-warning-500' :
              toast.type === 'danger' ? 'border-l-danger-500' : 'border-l-primary-500'
            )}
            role="status"
          >
            <div className="flex items-center gap-3">
              {iconMap[toast.type] || iconMap.info}
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              aria-label="Close notification"
              className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <FiX className="text-lg" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export default ToastComponent;
