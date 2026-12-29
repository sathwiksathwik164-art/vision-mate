import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { buttonTap } from '../../animations/variants';

export const IconButton = ({
  icon: Icon,
  onClick,
  ariaLabel,
  className,
  variant = 'secondary',
  disabled = false,
  size = 'md',
  ...props
}) => {
  const variantClasses = {
    primary: 'bg-primary-500 text-white hover:bg-primary-600 shadow-glow',
    secondary: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700',
    accent: 'bg-accent-500 text-white hover:bg-accent-600 shadow-glow-accent',
    danger: 'bg-danger-500 text-white hover:bg-danger-600',
    ghost: 'bg-transparent text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800',
  };

  const sizeClasses = {
    sm: 'w-10 h-10 min-w-[40px] min-h-[40px] text-lg',
    md: 'w-12 h-12 min-w-[48px] min-h-[48px] text-xl',
    lg: 'w-14 h-14 min-w-[56px] min-h-[56px] text-2xl',
  };

  return (
    <motion.button
      whileHover={disabled ? undefined : buttonTap.hover}
      whileTap={disabled ? undefined : buttonTap.tap}
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center rounded-2xl font-medium transition-all duration-200 focus-visible:ring-4 focus-visible:ring-primary-500/50 disabled:opacity-50 disabled:cursor-not-allowed select-none',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden="true" />}
    </motion.button>
  );
};

export default IconButton;
