import React from 'react';
import { cn } from '../../utils/cn';

export const Divider = ({ className, label }) => {
  if (label) {
    return (
      <div className={cn('relative my-6 flex items-center', className)}>
        <div className="flex-grow border-t border-gray-200 dark:border-gray-800" />
        <span className="flex-shrink mx-4 text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
          {label}
        </span>
        <div className="flex-grow border-t border-gray-200 dark:border-gray-800" />
      </div>
    );
  }

  return (
    <hr className={cn('my-6 border-t border-gray-200 dark:border-gray-800', className)} />
  );
};

export default Divider;
