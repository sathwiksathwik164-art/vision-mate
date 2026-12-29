/**
 * Resizes and compresses image Data URL / File for fast Gemini API transmission.
 * @param {string} base64Str - Data URL string (data:image/jpeg;base64,...)
 * @param {number} maxWidth - Max pixel width
 * @param {number} maxHeight - Max pixel height
 * @param {number} quality - Compression quality (0.1 to 1.0)
 * @returns {Promise<{ base64Data: string, mimeType: string, fullDataUrl: string }>}
 */
export const compressImageForGemini = (base64Str, maxWidth = 1024, maxHeight = 1024, quality = 0.8) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      if (height > maxHeight) {
        width = Math.round((width * maxHeight) / height);
        height = maxHeight;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const mimeType = 'image/jpeg';
      const fullDataUrl = canvas.toDataURL(mimeType, quality);
      const base64Data = fullDataUrl.split(',')[1];

      resolve({
        base64Data,
        mimeType,
        fullDataUrl,
      });
    };
    img.onerror = (err) => reject(err);
  });
};
