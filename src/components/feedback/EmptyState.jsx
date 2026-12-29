import React from 'react';
import { FiInbox } from 'react-icons/fi';
import PrimaryButton from '../ui/PrimaryButton';
import { cn } from '../../utils/cn';

export const EmptyState = ({
  icon: Icon = FiInbox,
  title = 'No items found',
  description = 'There is no data to display right now.',
  actionLabel,
  onAction,
  className,
}) => {
  return (
    <div className={cn('flex flex-col items-center justify-center p-8 text-center glass-card rounded-3xl my-6', className)}>
      <div className="p-4 rounded-3xl bg-primary-500/10 text-primary-500 mb-4 border border-primary-500/20">
        <Icon className="text-4xl" aria-hidden="true" />
      </div>
      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
        {title}
      </h3>
      <p className="text-sm md:text-base text-gray-500 dark:text-gray-400 max-w-sm mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <PrimaryButton onClick={onAction} size="md">
          {actionLabel}
        </PrimaryButton>
      )}
    </div>
  );
};

export default EmptyState;
