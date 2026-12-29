import React from 'react';
import { cn } from '../../utils/cn';

export const PageTitle = ({ title, subtitle, className, action }) => {
  return (
    <div className={cn('mb-6 md:mb-8', className)}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white">
          {title}
        </h1>
        {action && <div>{action}</div>}
      </div>
      {subtitle && (
        <p className="mt-2 text-base md:text-lg text-gray-600 dark:text-gray-300 max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );
};

export default PageTitle;
