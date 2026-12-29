import React from 'react';
import { motion } from 'framer-motion';
import { slideUp } from '../animations/variants';
import { cn } from '../utils/cn';

export const PageContainer = ({ children, className, ariaLabel = 'Page Content' }) => {
  return (
    <motion.main
      variants={slideUp}
      initial="initial"
      animate="animate"
      exit="exit"
      aria-label={ariaLabel}
      className={cn(
        'w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-28 min-h-[calc(100vh-80px)]',
        className
      )}
    >
      {children}
    </motion.main>
  );
};

export default PageContainer;
