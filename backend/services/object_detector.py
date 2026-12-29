"""
Real-Time YOLO Object Detection Service for VisionMate AI (Phase 5)
Uses ultralytics YOLOv8n on CPU for fast, privacy-preserving, local common-object detection.
Converts bounding boxes into accessibility-focused spatial language for blind users.
"""

import os
import time
import base64
import io
from typing import List, Dict, Any, Optional
from collections import Counter
import numpy as np
from PIL import Image

try:
    from ultralytics import YOLO
    ULTRALYTICS_AVAILABLE = True
except ImportError:
    ULTRALYTICS_AVAILABLE = False


# Synonyms mapping user spoken terms to standard COCO 80 classes
LABEL_SYNONYMS = {
    "phone": "cell phone",
    "mobile": "cell phone",
    "cellphone": "cell phone",
    "smartphone": "cell phone",
    "bottle": "bottle",
    "water bottle": "bottle",
    "flask": "bottle",
    "chair": "chair",
    "seat": "chair",
    "armchair": "chair",
    "table": "dining table",
    "desk": "dining table",
    "dining table": "dining table",
    "cup": "cup",
    "mug": "cup",
    "glass": "cup",
    "person": "person",
    "someone": "person",
    "people": "person",
    "human": "person",
    "anybody": "person",
    "laptop": "laptop",
    "computer": "laptop",
    "notebook": "laptop",
    "backpack": "backpack",
    "bag": "backpack",
    "handbag": "handbag",
    "suitcase": "suitcase",
    "tv": "tv",
    "television": "tv",
    "monitor": "tv",
    "screen": "tv",
    "book": "book",
    "keyboard": "keyboard",
    "mouse": "mouse",
    "remote": "remote",
    "couch": "couch",
    "sofa": "couch",
    "bed": "bed",
    "clock": "clock",
    "watch": "clock",
    "scissors": "scissors",
    "umbrella": "umbrella",
}

# COCO object priorities: 1: people, 2: hazards/traffic, 3: vehicles, 4: furniture, 5: handheld/useful, 6: others
CATEGORY_PRIORITY = {
    "person": 1,
    "stop sign": 2, "traffic light": 2, "fire hydrant": 2,
    "bicycle": 3, "car": 3, "motorcycle": 3, "airplane": 3, "bus": 3, "train": 3, "truck": 3, "boat": 3,
    "chair": 4, "couch": 4, "bed": 4, "dining table": 4, "toilet": 4, "tv": 4, "bench": 4,
    "bottle": 5, "cup": 5, "cell phone": 5, "laptop": 5, "mouse": 5, "keyboard": 5, "remote": 5,
    "book": 5, "backpack": 5, "handbag": 5, "suitcase": 5, "umbrella": 5, "scissors": 5, "clock": 5,
    "wine glass": 5, "fork": 5, "knife": 5, "spoon": 5, "bowl": 5, "microwave": 5, "oven": 5, "refrigerator": 5,
    "potted plant": 5, "vase": 5, "sink": 5,
}

NUMBER_WORDS = {
    1: "one", 2: "two", 3: "three", 4: "four", 5: "five",
    6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten"
}


def clean_display_label(label: str) -> str:
    """Standardizes COCO class names to friendly natural speech (e.g. dining table -> table)."""
    if label == "dining table":
        return "table"
    elif label == "cell phone":
        return "phone"
    elif label == "couch":
        return "couch"
    return label


def pluralize_label(label: str, count: int) -> str:
    """Returns properly pluralized label with count phrase."""
    clean = clean_display_label(label)
    if count == 1:
        prefix = "an" if clean[0] in "aeiou" else "a"
        return f"{prefix} {clean}"

    count_word = NUMBER_WORDS.get(count, str(count))
    if clean == "person":
        plural = "people"
    elif clean in ["couch", "sandwich"]:
        plural = f"{clean}es"
    elif clean == "scissors":
        plural = "scissors"
    else:
        plural = f"{clean}s"
    return f"{count_word} {plural}"


class ObjectDetectorService:
    def __init__(self, model_name: str = "yolov8n.pt", default_conf: float = 0.30):
        self.model_name = model_name
        self.default_conf = default_conf
        self.model = None
        self.is_loaded = False
        self.load_error = None
        self._init_model()

    def _init_model(self):
        """Initializes YOLO model once at startup."""
        if not ULTRALYTICS_AVAILABLE:
            self.load_error = "Ultralytics package is not installed."
            print("[ObjectDetector Error]: Ultralytics package is not installed.")
            return

        try:
            self.model = YOLO(self.model_name)
            # Run one warm-up pass
            dummy = np.zeros((320, 320, 3), dtype=np.uint8)
            self.model(dummy, verbose=False)
            self.is_loaded = True
            print(f"[ObjectDetector] Successfully loaded {self.model_name} on CPU.")
        except Exception as e:
            self.load_error = str(e)
            print(f"[ObjectDetector Error]: Failed to load {self.model_name}: {e}")

    def calculate_position(self, x_center: float, y_center: float) -> str:
        """
        Calculate horizontal position based strictly on normalized bounding-box center:
        x < 0.33        -> left
        0.33 <= x <= 0.66 -> center
        x > 0.66        -> right
        """
        if x_center < 0.33:
            return "left"
        elif x_center <= 0.66:
            return "center"
        else:
            return "right"

    def detect_objects(
        self,
        base64_image: str,
        confidence_threshold: Optional[float] = None,
        target_label: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Processes a single camera frame and returns structured detections.
        """
        if not self.is_loaded or self.model is None:
            return {
                "success": False,
                "error": self.load_error or "Object detection model is not loaded.",
                "objects": [],
                "count": 0,
                "spoken_summary": "Local object detection is unavailable right now.",
                "target_found": False,
                "model": self.model_name,
                "confidence_threshold": confidence_threshold or self.default_conf,
            }

        conf = float(confidence_threshold) if confidence_threshold is not None else self.default_conf
        start_time = time.time()

        try:
            # Clean and decode base64
            clean_b64 = base64_image.split(",")[1] if "," in base64_image else base64_image
            image_bytes = base64.b64decode(clean_b64)
            img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            w, h = img.size

            # Log Section 1, 2, 9 Telemetry
            print(f"[YOLO-TEST] frame: {w}x{h}")
            print(f"[YOLO-TEST] image bytes: {len(image_bytes)}")
            print(f"[YOLO-TEST] original width: {w}")
            print(f"[YOLO-TEST] original height: {h}")
            print(f"[YOLO-TEST] inference width: {w}")
            print(f"[YOLO-TEST] inference height: {h}")
            print(f"[YOLO-TEST] crop coordinates: None (full frame)")
            print(f"[YOLO-TEST] inference started")

            # Run YOLO inference on FULL frame with requested confidence (using PIL Image for RGB accuracy)
            eval_conf = min(conf, 0.30)
            results = self.model(img, conf=eval_conf, verbose=False)
            inference_time_ms = round((time.time() - start_time) * 1000, 1)

            print(f"[YOLO-TEST] inference finished: {inference_time_ms} ms")

            detections: List[Dict[str, Any]] = []
            target_match: Optional[Dict[str, Any]] = None

            # Standardize requested target label
            norm_target = None
            if target_label:
                cleaned_target = target_label.strip().lower()
                norm_target = LABEL_SYNONYMS.get(cleaned_target, cleaned_target)

            count_at_030 = 0
            count_at_040 = 0

            if results and len(results) > 0:
                boxes = results[0].boxes
                for box in boxes:
                    score = float(box.conf[0])
                    if score >= 0.30:
                        count_at_030 += 1
                    if score >= 0.40:
                        count_at_040 += 1

                    # Only include in detections if score >= requested conf
                    if score < conf:
                        continue

                    cls_id = int(box.cls[0])
                    label = self.model.names.get(cls_id, f"object_{cls_id}")

                    # Bounding box in xyxy
                    xyxy = box.xyxy[0].tolist()
                    x1, y1, x2, y2 = xyxy

                    # Normalize coordinates 0.0 .. 1.0 based on full frame dimensions
                    x_center = round(((x1 + x2) / 2) / w, 3)
                    y_center = round(((y1 + y2) / 2) / h, 3)
                    box_w = round((x2 - x1) / w, 3)
                    box_h = round((y2 - y1) / h, 3)

                    position = self.calculate_position(x_center, y_center)

                    item = {
                        "label": label,
                        "confidence": round(score, 2),
                        "x_center": x_center,
                        "y_center": y_center,
                        "width": box_w,
                        "height": box_h,
                        "position": position,
                    }
                    detections.append(item)

                    # Check target match (supports exact or synonym match)
                    if norm_target:
                        clean_lbl = label.lower()
                        if clean_lbl == norm_target or clean_lbl in norm_target or norm_target in clean_lbl:
                            if target_match is None or item["confidence"] > target_match["confidence"]:
                                target_match = item

            # Sort detections by category priority, then size (prominence), then confidence
            detections.sort(
                key=lambda d: (
                    CATEGORY_PRIORITY.get(d["label"], 6),
                    -(d["width"] * d["height"]),
                    -d["confidence"]
                )
            )

            # Debug logging as required by section 1 & 4
            print(f"[YOLO-TEST] detections at 0.30: {count_at_030}")
            print(f"[YOLO-TEST] detections at 0.40: {count_at_040}")
            print(f"[YOLO-TEST] detection count: {len(detections)}")
            for d in detections:
                print(f"[YOLO] {d['label']} confidence={d['confidence']:.2f}")

            # Build natural accessibility spoken summary
            spoken_summary = self._generate_spoken_summary(detections, target_label, norm_target, target_match)

            return {
                "success": True,
                "objects": detections,
                "count": len(detections),
                "inference_time_ms": inference_time_ms,
                "spoken_summary": spoken_summary,
                "target_found": target_match is not None,
                "target_detection": target_match,
                "model": self.model_name,
                "confidence_threshold": conf,
                "detections_at_030": count_at_030,
                "detections_at_040": count_at_040,
                "original_width": w,
                "original_height": h,
                "crop_coordinates": "None (full frame)",
            }

        except Exception as e:
            print(f"[YOLO Error]: {e}")
            return {
                "success": False,
                "error": str(e),
                "objects": [],
                "count": 0,
                "spoken_summary": "I couldn't detect any supported objects in the current view.",
                "target_found": False,
                "model": self.model_name,
                "confidence_threshold": conf,
            }

    def _generate_spoken_summary(
        self,
        detections: List[Dict[str, Any]],
        raw_target_label: Optional[str] = None,
        norm_target: Optional[str] = None,
        target_match: Optional[Dict[str, Any]] = None,
    ) -> str:
        """
        Converts detections into concise, natural spoken guidance for blind users.
        Preserves counts for multiple items of the same class (e.g. "two people and three chairs").
        If YOLO returns zero objects: "I couldn't detect any supported objects in the current view."
        """
        # 1. Targeted search case (Section 9 & 12)
        if raw_target_label or norm_target:
            disp_target = raw_target_label or norm_target
            if target_match:
                pos = target_match["position"]
                pos_str = "in the center" if pos == "center" else f"on your {pos}"
                clean_lbl = clean_display_label(target_match["label"])
                return f"I see a {clean_lbl} {pos_str}."
            else:
                return f"I can't see a {disp_target} right now."

        # 2. General scene objects case - Section 7 requirement
        if not detections:
            return "I couldn't detect any supported objects in the current view."

        # Group and count items
        label_counts = Counter(d["label"] for d in detections)

        # When 1 object
        if len(detections) == 1:
            d = detections[0]
            clean_lbl = clean_display_label(d["label"])
            pos_str = "in the center" if d["position"] == "center" else f"on the {d['position']}"
            return f"I can see a {clean_lbl} {pos_str}."

        # Multiple objects: List all distinct detected classes with natural counts (Section 8)
        items_phrased = []
        handled_labels = set()

        for d in detections:
            lbl = d["label"]
            if lbl in handled_labels:
                continue
            handled_labels.add(lbl)
            cnt = label_counts[lbl]
            phrase = pluralize_label(lbl, cnt)
            items_phrased.append(phrase)

        if len(items_phrased) == 1:
            return f"I can see {items_phrased[0]}."
        elif len(items_phrased) == 2:
            return f"I can see {items_phrased[0]} and {items_phrased[1]}."
        else:
            return f"I can see {', '.join(items_phrased[:-1])}, and {items_phrased[-1]}."


# Singleton instance
object_detector = ObjectDetectorService()
