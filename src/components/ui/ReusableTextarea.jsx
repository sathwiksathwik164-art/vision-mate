import React from 'react';
import { cn } from '../../utils/cn';

export const ReusableTextarea = ({
  label,
  id,
  placeholder,
  value,
  onChange,
  rows = 4,
  error,
  helperText,
  required = false,
  className,
  ...props
}) => {
  const textareaId = id || `textarea-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className={cn('w-full mb-4', className)}>
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1.5"
        >
          {label}
          {required && <span className="text-danger-500 ml-1" aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${textareaId}-error` : helperText ? `${textareaId}-helper` : undefined}
        className={cn(
          'w-full px-4 py-3 text-base rounded-2xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 focus:border-primary-500 dark:focus:border-primary-500 focus:ring-4 focus:ring-primary-500/20 transition-all outline-none placeholder:text-gray-400 resize-y',
          error ? 'border-danger-500 focus:ring-danger-500/20' : ''
        )}
        {...props}
      />
      {error && (
        <p id={`${textareaId}-error`} className="mt-1.5 text-sm text-danger-500 font-medium">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p id={`${textareaId}-helper`} className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
          {helperText}
        </p>
      )}
    </div>
  );
};

export default ReusableTextarea;
