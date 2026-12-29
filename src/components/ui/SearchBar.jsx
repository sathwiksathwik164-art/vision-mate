import React from 'react';
import { FiSearch, FiX, FiMic } from 'react-icons/fi';
import { cn } from '../../utils/cn';

export const SearchBar = ({
  value,
  onChange,
  onClear,
  onVoiceClick,
  placeholder = 'Search features, memory, or command...',
  className,
  ariaLabel = 'Search application',
}) => {
  return (
    <div className={cn('relative w-full', className)}>
      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400">
        <FiSearch className="text-xl" aria-hidden="true" />
      </div>
      <input
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full pl-11 pr-20 py-3.5 min-h-[50px] text-base rounded-2xl bg-white dark:bg-gray-800/90 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700/80 shadow-sm focus:border-primary-500 focus:ring-4 focus:ring-primary-500/20 transition-all outline-none placeholder:text-gray-400"
      />
      <div className="absolute inset-y-0 right-0 pr-3 flex items-center gap-1.5">
        {value && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search text"
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            <FiX className="text-lg" />
          </button>
        )}
        {onVoiceClick && (
          <button
            type="button"
            onClick={onVoiceClick}
            aria-label="Search using voice"
            className="p-2 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 hover:bg-primary-500/20 focus-visible:ring-2 focus-visible:ring-primary-500 transition-colors"
          >
            <FiMic className="text-lg" />
          </button>
        )}
      </div>
    </div>
  );
};

export default SearchBar;
