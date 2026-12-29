import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

export const FeatureCard = ({
  title,
  description,
  icon: Icon,
  badgeText,
  onClick,
  className,
  colorScheme = 'primary',
}) => {
  const schemeClasses = {
    primary: 'bg-primary-500/10 text-primary-600 dark:text-primary-400 border-primary-500/20',
    accent: 'bg-accent-500/10 text-accent-600 dark:text-accent-400 border-accent-500/20',
    success: 'bg-success-500/10 text-success-600 dark:text-success-400 border-success-500/20',
    warning: 'bg-warning-500/10 text-warning-600 dark:text-warning-400 border-warning-500/20',
    danger: 'bg-danger-500/10 text-danger-600 dark:text-danger-400 border-danger-500/20',
  };

  return (
    <motion.div
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `${title}. ${description || ''}` : undefined}
      className={cn(
        'glass-card rounded-3xl p-5 md:p-6 flex flex-col justify-between cursor-pointer border hover:border-primary-500/40 transition-all duration-300 group focus-visible:ring-4 focus-visible:ring-primary-500/50',
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between mb-4">
          {Icon && (
            <div className={cn('p-3.5 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-110 duration-300', schemeClasses[colorScheme])}>
              <Icon className="text-2xl md:text-3xl" aria-hidden="true" />
            </div>
          )}
          {badgeText && (
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
              {badgeText}
            </span>
          )}
        </div>
        <h3 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-2 group-hover:text-primary-500 transition-colors">
          {title}
        </h3>
        {description && (
          <p className="text-sm md:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </motion.div>
  );
};

export default FeatureCard;
