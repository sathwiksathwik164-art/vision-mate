import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { buttonTap } from '../../animations/variants';

export const SecondaryButton = ({
  children,
  onClick,
  icon: Icon,
  className,
  disabled = false,
  fullWidth = false,
  type = 'button',
  ariaLabel,
  size = 'md',
  ...props
}) => {
  const sizeClasses = {
    sm: 'px-3 py-2 text-sm min-h-[40px]',
    md: 'px-5 py-3 text-base min-h-[48px]',
    lg: 'px-6 py-4 text-lg min-h-[56px]',
  };

  return (
    <motion.button
      whileHover={disabled ? undefined : buttonTap.hover}
      whileTap={disabled ? undefined : buttonTap.tap}
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center justify-center font-semibold rounded-2xl text-gray-800 dark:text-gray-100 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 active:bg-gray-300 dark:active:bg-gray-600 border border-gray-200 dark:border-gray-700 transition-all duration-200 focus-visible:ring-4 focus-visible:ring-primary-500/50 disabled:opacity-50 disabled:cursor-not-allowed select-none',
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className
      )}
      {...props}
    >
      {Icon && <Icon className="mr-2.5 text-xl flex-shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />}
      <span>{children}</span>
    </motion.button>
  );
};

export default SecondaryButton;
