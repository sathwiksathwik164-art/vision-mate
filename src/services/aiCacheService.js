/**
 * In-Memory AI Cache Service for VisionMate AI
 * Caches image analysis results and voice query responses to prevent duplicate Gemini API requests.
 */

class AICacheService {
  constructor() {
    this.imageCache = new Map(); // Image Hash -> Gemini Result Payload
    this.queryCache = new Map(); // Query String -> Response Payload
    this.recentAnalyses = [];    // Sliding window of latest 10 camera analyses
  }

  /**
   * 
   * Fast 32-bit string hashing algorithm for base64 images and text queries
   */
  hashString(str) {
    if (!str) return '0';
    let hash = 0;
    const len = str.length;
    // Sample string if base64 is large for high performance
    const step = len > 2000 ? Math.floor(len / 1000) : 1;
    for (let i = 0; i < len; i += step) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0; // Convert to 32bit integer
    }
    return hash.toString(36);
  }

  /**
   * Get cached result for an image
   */
  getCachedImageResult(base64Image) {
    if (!base64Image) return null;
    const key = this.hashString(base64Image);
    return this.imageCache.get(key) || null;
  }

  /**
   * Store analyzed result for an image
   */
  cacheImageResult(base64Image, result) {
    if (!base64Image || !result) return;
    const key = this.hashString(base64Image);
    this.imageCache.set(key, result);

    // Push to sliding window of latest 10 camera analyses
    this.recentAnalyses.unshift({
      timestamp: Date.now(),
      ...result,
    });
    if (this.recentAnalyses.length > 10) {
      this.recentAnalyses.pop();
    }
  }

  /**
   * Get cached result for a voice query
   */
  getCachedQueryResult(query) {
    if (!query) return null;
    const key = query.toLowerCase().trim();
    return this.queryCache.get(key) || null;
  }

  /**
   * Store response for a voice query
   */
  cacheQueryResult(query, result) {
    if (!query || !result) return;
    const key = query.toLowerCase().trim();
    this.queryCache.set(key, result);
  }

  /**
   * Get sliding window of recent camera analyses
   */
  getRecentAnalyses() {
    return this.recentAnalyses;
  }

  /**
   * Clear all in-memory caches
   */
  clearCache() {
    this.imageCache.clear();
    this.queryCache.clear();
    this.recentAnalyses = [];
  }
}

export const aiCacheService = new AICacheService();
export default aiCacheService;
