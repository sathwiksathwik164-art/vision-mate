import React from 'react';
import { cn } from '../../utils/cn';

export const SectionTitle = ({ title, subtitle, className, action }) => {
  return (
    <div className={cn('mb-4 flex items-center justify-between', className)}>
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
};

export default SectionTitle;
