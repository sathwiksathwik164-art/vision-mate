import React from 'react';
import { cn } from '../../utils/cn';

export const SectionCard = ({
  children,
  title,
  subtitle,
  action,
  className,
}) => {
  return (
    <section className={cn('glass-card rounded-3xl p-5 md:p-6 mb-6', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100 dark:border-gray-700/60">
          <div>
            {title && (
              <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
};

export default SectionCard;
