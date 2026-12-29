import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { buttonTap } from '../../animations/variants';

export const PrimaryButton = ({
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
        'inline-flex items-center justify-center font-semibold rounded-2xl text-white bg-primary-500 hover:bg-primary-600 active:bg-primary-700 shadow-glow transition-all duration-200 focus-visible:ring-4 focus-visible:ring-primary-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none select-none',
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className
      )}
      {...props}
    >
      {Icon && <Icon className="mr-2.5 text-xl flex-shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </motion.button>
  );
};

export default PrimaryButton;
