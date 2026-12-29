const STORAGE_KEY = 'visionmate_smart_memories';
const MAX_LOCAL_ITEMS = 40;

/**
 * Creates a tiny lightweight thumbnail (~2-4KB max) to avoid LocalStorage QuotaExceededError
 */

function createTinyThumbnail(base64Str) {
  if (!base64Str || typeof window === 'undefined') return null;
  // If already tiny or not a data URL, return as is or limit length
  if (base64Str.length < 5000) return base64Str;

  try {
    const img = new Image();
    img.src = base64Str;
    const canvas = document.createElement('canvas');
    const maxDim = 100;
    let width = img.width || 100;
    let height = img.height || 100;

    if (width > height) {
      if (width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      }
    } else {
      if (height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.4);
  } catch (e) {
    return null;
  }
}

/**
 * AI Long-Term Memory Storage Service
 * Automatically indexes visual meanings, spatial object locations, OCR documents, and hazard alerts.
 * Protected with quota-resilient storage management.
 */
export const memoryStorage = {
  /**
   * Get all indexed Smart Memories
   */
  getMemories: () => {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return getInitialDefaultMemories();
      return JSON.parse(data);
    } catch (e) {
      console.warn('[Smart Memory Read Warning]:', e);
      return getInitialDefaultMemories();
    }
  },

  /**
   * Automatically save & index a new AI memory entry with QuotaExceededError protection
   */
  saveMemory: ({
    name = '',
    location = 'Camera Vision Viewfinder',
    text = '',
    summary = '',
    userQuestion = '',
    type = 'Scene',
    detectedObjects = [],
    safetyAlerts = [],
    thumbnail = null,
    language = 'English',
  }) => {
    try {
      const existing = memoryStorage.getMemories();
      const now = new Date();
      const timestamp = now.getTime();

      // Normalize Type for UI Category Filtering
      let memoryType = type;
      if (safetyAlerts && safetyAlerts.length > 0) memoryType = 'Hazard';
      else if (type === 'OCR' || text.length > 30) memoryType = 'Document';
      else if (type === 'Object' || (detectedObjects && detectedObjects.length > 0)) memoryType = 'Object';
      else if (type === 'Scene') memoryType = 'Scene';
      else if (type === 'Mixed') memoryType = 'Mixed';

      const titleName = name || (memoryType === 'Hazard' ? 'Safety Hazard Alert' : `${memoryType} Memory`);
      const summaryText = summary || text || userQuestion || 'Visual interaction indexed in Smart Memory.';

      // Compress thumbnail to ultra-lightweight string (~2-4KB)
      const tinyThumb = thumbnail ? createTinyThumbnail(thumbnail) : null;

      const newEntry = {
        id: Date.now().toString(),
        name: titleName,
        title: titleName,
        location,
        text,
        summary: summaryText,
        userQuestion,
        type: memoryType,
        detectedObjects: detectedObjects.length > 0 ? detectedObjects : ['Visual Item'],
        safetyAlerts,
        thumbnail: tinyThumb,
        language,
        isFavorite: false,
        timeGroup: 'Today',
        savedAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' today',
        timestamp,
      };

      let updated = [newEntry, ...existing];

      // Limit memory stack to MAX_LOCAL_ITEMS
      if (updated.length > MAX_LOCAL_ITEMS) {
        updated = updated.slice(0, MAX_LOCAL_ITEMS);
      }

      // Safely persist to LocalStorage with quota retry handler
      safeSetItem(STORAGE_KEY, updated);
      return newEntry;
    } catch (e) {
      console.warn('[Smart Memory Save Notice]: Safe quota handler intercepted error:', e);
      return null;
    }
  },

  /**
   * Toggle Favorite Star state for a memory entry
   */
  toggleFavorite: (id) => {
    try {
      const existing = memoryStorage.getMemories();
      const updated = existing.map((item) => {
        if (item.id === id) {
          return { ...item, isFavorite: !item.isFavorite };
        }
        return item;
      });
      safeSetItem(STORAGE_KEY, updated);
      return updated;
    } catch (e) {
      console.warn('Failed to toggle favorite:', e);
      return [];
    }
  },

  /**
   * Delete a Smart Memory entry by ID
   */
  deleteMemory: (id) => {
    try {
      const existing = memoryStorage.getMemories();
      const updated = existing.filter((item) => item.id !== id);
      safeSetItem(STORAGE_KEY, updated);
      return updated;
    } catch (e) {
      console.warn('Failed to delete Smart Memory:', e);
      return [];
    }
  },

  /**
   * Clear all indexed memories
   */
  clearAll: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return [];
    } catch (e) {
      return [];
    }
  },
};

/**
 * Safely persists JSON payload to LocalStorage, automatically pruning older non-favorites on QuotaExceededError
 */
function safeSetItem(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (e) {
    if (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) {
      console.warn('[LocalStorage QuotaExceededError Caught]: Pruning oldest non-favorite memories...');
      // Strip thumbnails from all non-favorite items
      const pruned = items.map((item) => {
        if (!item.isFavorite) {
          return { ...item, thumbnail: null };
        }
        return item;
      }).slice(0, 20); // Keep max 20 items

      try {
        localStorage.setItem(key, JSON.stringify(pruned));
      } catch (retryErr) {
        // Last fallback: save top 10 items without thumbnails
        const minimal = pruned.slice(0, 10).map((i) => ({ ...i, thumbnail: null }));
        localStorage.setItem(key, JSON.stringify(minimal));
      }
    }
  }
}

/**
 * Initial Default AI Memories for First-Time Users
 */
function getInitialDefaultMemories() {
  const now = Date.now();
  return [
    {
      id: 'm1',
      name: 'Reading Glasses Case',
      title: 'Reading Glasses Case',
      location: 'Nightstand next to lamp (Bedroom)',
      text: 'Your reading glasses case was detected on the right side of the desk next to the desk lamp.',
      summary: 'Your reading glasses case was detected on the right side of the desk next to the desk lamp.',
      userQuestion: 'Where are my glasses?',
      type: 'Object',
      detectedObjects: ['Glasses Case', 'Desk Lamp', 'Nightstand'],
      safetyAlerts: [],
      thumbnail: null,
      language: 'English',
      isFavorite: true,
      timeGroup: 'Today',
      savedAt: 'Today at 09:15 AM',
      timestamp: now - 3600000,
    },
    {
      id: 'm2',
      name: 'Descending Staircase Alert',
      title: 'Descending Staircase Alert',
      location: 'Main Hallway Threshold',
      text: 'Warning. Open descending staircase 1.5 meters ahead. Please proceed slowly and hold the handrail.',
      summary: 'Warning. Open descending staircase 1.5 meters ahead. Please proceed slowly and hold the handrail.',
      userQuestion: 'Scan environment for obstacles',
      type: 'Hazard',
      detectedObjects: ['Staircase', 'Handrail'],
      safetyAlerts: ['Open descending staircase 1.5m ahead'],
      thumbnail: null,
      language: 'English',
      isFavorite: true,
      timeGroup: 'Today',
      savedAt: 'Today at 08:30 AM',
      timestamp: now - 7200000,
    },
    {
      id: 'm3',
      name: 'Amoxicillin Prescription Label',
      title: 'Amoxicillin Prescription Label',
      location: 'Medicine Cabinet Shelf 2',
      text: 'Prescription Label Readout: Amoxicillin 500mg. Take 1 capsule daily after meals with water.',
      summary: 'Prescription Label Readout: Amoxicillin 500mg. Take 1 capsule daily after meals with water.',
      userQuestion: 'Read this medicine label',
      type: 'Document',
      detectedObjects: ['Prescription Bottle', 'Label'],
      safetyAlerts: [],
      thumbnail: null,
      language: 'English',
      isFavorite: false,
      timeGroup: 'Yesterday',
      savedAt: 'Yesterday at 10:30 PM',
      timestamp: now - 86400000,
    },
    {
      id: 'm4',
      name: 'Classroom & Exit Door',
      title: 'Classroom & Exit Door',
      location: 'Building A Room 102',
      text: 'You are inside a classroom. Students are seated around you. The exit door is on your right.',
      summary: 'You are inside a classroom. Students are seated around you. The exit door is on your right.',
      userQuestion: 'Describe classroom',
      type: 'Scene',
      detectedObjects: ['Chairs', 'Desks', 'Projector', 'Exit Door'],
      safetyAlerts: [],
      thumbnail: null,
      language: 'English',
      isFavorite: false,
      timeGroup: 'Earlier',
      savedAt: '2 days ago',
      timestamp: now - 172800000,
    },
  ];
}
