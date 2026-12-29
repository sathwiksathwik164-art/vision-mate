import React from 'react';
import { FiAlertCircle, FiRefreshCw } from 'react-icons/fi';
import PrimaryButton from '../ui/PrimaryButton';
import { cn } from '../../utils/cn';

export const ErrorState = ({
  title = 'Something went wrong',
  description = 'An unexpected error occurred while loading this section. Please try again.',
  onRetry,
  className,
}) => {
  return (
    <div className={cn('flex flex-col items-center justify-center p-8 text-center glass-card rounded-3xl my-6 border border-danger-500/30', className)} role="alert">
      <div className="p-4 rounded-3xl bg-danger-500/10 text-danger-500 mb-4 border border-danger-500/20">
        <FiAlertCircle className="text-4xl" aria-hidden="true" />
      </div>
      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
        {title}
      </h3>
      <p className="text-sm md:text-base text-gray-600 dark:text-gray-300 max-w-md mb-6 leading-relaxed">
        {description}
      </p>
      {onRetry && (
        <PrimaryButton onClick={onRetry} icon={FiRefreshCw} size="md">
          Retry Action
        </PrimaryButton>
      )}
    </div>
  );
};

export default ErrorState;
