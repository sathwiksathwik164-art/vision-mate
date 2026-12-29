import React, { useRef } from 'react';
import { FiImage, FiUploadCloud, FiX, FiRefreshCw } from 'react-icons/fi';
import PrimaryButton from './PrimaryButton';
import SecondaryButton from './SecondaryButton';
import { cn } from '../../utils/cn';

/**
 * Accessible Gallery Image Uploader Component
 */
export const GalleryUploader = ({
  imagePreview,
  onImageSelect,
  onImageRemove,
  className,
  label = 'Upload Image from Gallery',
}) => {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPEG, PNG, WEBP, GIF).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      onImageSelect(event.target.result, file);
    };
    reader.readAsDataURL(file);
  };

  const handleTriggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className={cn('w-full', className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp, image/gif"
        onChange={handleFileChange}
        className="hidden"
        aria-label={label}
      />

      {imagePreview ? (
        <div className="relative rounded-3xl overflow-hidden glass-panel border border-primary-500/40 p-3 flex flex-col items-center">
          <img
            src={imagePreview}
            alt="Gallery Upload Preview"
            className="w-full max-h-64 object-cover rounded-2xl mb-3 shadow-md"
          />

          <div className="flex items-center gap-2 w-full justify-center">
            <SecondaryButton onClick={handleTriggerFileSelect} icon={FiRefreshCw} size="sm">
              Replace Image
            </SecondaryButton>
            <SecondaryButton onClick={onImageRemove} icon={FiX} size="sm">
              Remove Image
            </SecondaryButton>
          </div>
        </div>
      ) : (
        <div
          onClick={handleTriggerFileSelect}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleTriggerFileSelect();
            }
          }}
          aria-label={label}
          className="glass-card border-2 border-dashed border-primary-500/30 hover:border-primary-500 rounded-3xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 group focus-visible:ring-4 focus-visible:ring-primary-500"
        >
          <div className="p-3.5 rounded-2xl bg-primary-500/10 text-primary-500 mb-3 group-hover:scale-110 transition-transform">
            <FiUploadCloud className="text-3xl" />
          </div>
          <h4 className="text-base font-bold text-gray-900 dark:text-white mb-1">
            {label}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Supports JPEG, PNG, WEBP, GIF files
          </p>
        </div>
      )}
    </div>
  );
};

export default GalleryUploader;
