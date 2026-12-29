/**
 * Vision Combiner Utility for VisionMate AI
 * Combines Google Gemini multimodal scene analysis with local YOLOv8 spatial object detection
 * into concise, natural, accessibility-friendly spoken descriptions for blind and visually impaired users.
 */

const LABEL_SYNONYMS = {
  'dining table': 'table',
  'desk': 'table',
  'cell phone': 'phone',
  'mobile': 'phone',
  'smartphone': 'phone',
  'couch': 'couch',
  'sofa': 'couch',
  'potted plant': 'plant',
  'wine glass': 'glass',
  'coffee mug': 'mug',
};

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

/**
 * Standardizes object labels for clear natural speech
 */
export function cleanDisplayLabel(label) {
  if (!label || typeof label !== 'string') return '';
  const lower = label.toLowerCase().trim();
  return LABEL_SYNONYMS[lower] || lower;
}

/**
 * Converts bounding-box coordinates or position tags into natural spatial direction
 */
export function getSpatialPositionText(detection) {
  const x = detection.x_center ?? detection.xCenter;
  if (typeof x === 'number' && !Number.isNaN(x)) {
    if (x < 0.28) return 'on your left';
    if (x < 0.42) return 'slightly to your left';
    if (x <= 0.58) return 'in front of you';
    if (x <= 0.72) return 'slightly to your right';
    return 'on your right';
  }

  const pos = (detection.position || 'center').toLowerCase().trim();
  if (pos === 'left' || pos.includes('left')) {
    return pos.includes('slight') ? 'slightly to your left' : 'on your left';
  }
  if (pos === 'right' || pos.includes('right')) {
    return pos.includes('slight') ? 'slightly to your right' : 'on your right';
  }
  return 'in front of you';
}

/**
 * Returns correct indefinite article ('a' or 'an')
 */
export function getArticle(word) {
  if (!word) return 'a';
  return VOWELS.has(word[0].toLowerCase()) ? 'an' : 'a';
}

/**
 * Builds a natural, concise spatial object summary from YOLO detections
 * e.g. "I can see a person slightly to your left, a chair in front of you, and a table on your right."
 */
export function buildSpatialSummaryFromDetections(detections) {
  if (!detections || !Array.isArray(detections) || detections.length === 0) {
    return '';
  }

  // Group detections by normalized label and spatial position
  const groups = new Map();
  for (const d of detections) {
    if (!d || !d.label) continue;
    const cleanLbl = cleanDisplayLabel(d.label);
    const pos = getSpatialPositionText(d);
    const key = `${cleanLbl}|${pos}`;

    if (!groups.has(key)) {
      groups.set(key, {
        label: cleanLbl,
        position: pos,
        count: 0,
        confidence: d.confidence || 0.5,
      });
    }
    const item = groups.get(key);
    item.count += 1;
    item.confidence = Math.max(item.confidence, d.confidence || 0.5);
  }

  // Sort groups: people first, then prominence/confidence
  const sortedGroups = Array.from(groups.values()).sort((a, b) => {
    if (a.label === 'person' && b.label !== 'person') return -1;
    if (b.label === 'person' && a.label !== 'person') return 1;
    return b.confidence - a.confidence;
  });

  // Limit to at most 3-4 primary spatial object groups to keep speech concise
  const itemsPhrased = [];
  for (const g of sortedGroups.slice(0, 4)) {
    if (g.count === 1) {
      const article = getArticle(g.label);
      itemsPhrased.push(`${article} ${g.label} ${g.position}`);
    } else {
      const countWord = g.count === 2 ? 'two' : g.count === 3 ? 'three' : `${g.count}`;
      const pluralLabel = g.label.endsWith('s') ? g.label : `${g.label}s`;
      itemsPhrased.push(`${countWord} ${pluralLabel} ${g.position}`);
    }
  }

  if (itemsPhrased.length === 0) {
    return '';
  }

  if (itemsPhrased.length === 1) {
    return `I can see ${itemsPhrased[0]}.`;
  }
  if (itemsPhrased.length === 2) {
    return `I can see ${itemsPhrased[0]}, and ${itemsPhrased[1]}.`;
  }
  return `I can see ${itemsPhrased.slice(0, -1).join(', ')}, and ${itemsPhrased[itemsPhrased.length - 1]}.`;
}

/**
 * Combines Gemini multimodal analysis and YOLO object detection results
 * according to the VisionMate accessibility requirements:
 * - If Gemini fails but YOLO succeeds -> speak YOLO result
 * - If YOLO fails but Gemini succeeds -> speak Gemini result
 * - If both succeed -> combine useful spatial detections and safety alerts
 * - If both fail -> speak concise error
 */
export function combineVisionResults(geminiResult, yoloResult) {
  const geminiSuccess = Boolean(geminiResult && geminiResult.success);
  const yoloObjects = Array.isArray(yoloResult?.objects) ? yoloResult.objects : [];
  const yoloSuccess = Boolean(yoloResult && yoloResult.success && yoloObjects.length > 0);

  // Case 1: Both failed
  if (!geminiSuccess && !yoloSuccess) {
    return {
      success: false,
      spokenResponse: "I couldn't analyze the view right now. Please try again.",
      objects: [],
      hazards: [],
      scene: '',
      source: 'none',
      yoloDetections: [],
    };
  }

  // Case 2: Gemini failed, but YOLO succeeded
  if (!geminiSuccess && yoloSuccess) {
    const yoloSummary = buildSpatialSummaryFromDetections(yoloObjects) || yoloResult.spoken_summary || 'Objects detected.';
    return {
      success: true,
      spokenResponse: yoloSummary,
      objects: yoloObjects.map((o) => cleanDisplayLabel(o.label)),
      hazards: [],
      scene: '',
      source: 'YOLO',
      yoloDetections: yoloObjects,
    };
  }

  // Case 3: YOLO failed or found no objects, but Gemini succeeded
  if (geminiSuccess && !yoloSuccess) {
    const geminiSpoken = geminiResult.spokenResponse || geminiResult.summary || geminiResult.scene || 'Analysis complete.';
    return {
      success: true,
      spokenResponse: geminiSpoken,
      objects: geminiResult.objects || [],
      hazards: geminiResult.hazards || [],
      scene: geminiResult.scene || geminiSpoken,
      source: 'Gemini',
      yoloDetections: [],
    };
  }

  // Case 4: Both succeeded
  const spatialSummary = buildSpatialSummaryFromDetections(yoloObjects);
  let finalSpoken = spatialSummary;

  // If spatial summary was generated, use it as primary spatial orientation
  if (!finalSpoken) {
    finalSpoken = geminiResult.spokenResponse || geminiResult.summary || 'Analysis complete.';
  }

  // If Gemini detected safety hazards, always prepend safety alerts!
  if (geminiResult.hazards && geminiResult.hazards.length > 0) {
    const hazardPrefix = `Warning: ${geminiResult.hazards.join('. ')}. `;
    finalSpoken = `${hazardPrefix}${finalSpoken}`;
  }

  // Combine unique detected objects from both engines
  const allObjects = Array.from(new Set([
    ...yoloObjects.map((o) => cleanDisplayLabel(o.label)),
    ...(geminiResult.objects || []),
  ]));

  return {
    success: true,
    spokenResponse: finalSpoken,
    scene: geminiResult.scene || geminiResult.spokenResponse || '',
    objects: allObjects,
    hazards: geminiResult.hazards || [],
    source: 'Gemini+YOLO',
    yoloDetections: yoloObjects,
  };
}
