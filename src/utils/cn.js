import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combines class names using clsx and tailwind-merge to safely apply conditional classes.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
