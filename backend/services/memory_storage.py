"""
Smart Long-Term Memory Storage Service for VisionMate AI (Python)
Stores visual encounters, OCR documents, objects, and hazard warnings persistently in JSON.
"""

import json
import os
import time
from typing import List, Dict, Any, Optional

MEMORY_FILE_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "memories.json")
MAX_ITEMS = 100


class MemoryStorage:
    def __init__(self, file_path: str = MEMORY_FILE_PATH):
        self.file_path = file_path
        self._ensure_storage()

    def _ensure_storage(self) -> None:
        if not os.path.exists(self.file_path):
            with open(self.file_path, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)

    def get_memories(self) -> List[Dict[str, Any]]:
        """Get all indexed smart memories."""
        try:
            with open(self.file_path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []

    def save_memory(
        self,
        name: str = "",
        location: str = "Camera Vision Viewfinder",
        text: str = "",
        summary: str = "",
        user_question: str = "",
        mem_type: str = "Scene",
        detected_objects: Optional[List[str]] = None,
        safety_alerts: Optional[List[str]] = None,
        thumbnail: Optional[str] = None,
        language: str = "English",
    ) -> Dict[str, Any]:
        """Save a new memory entry."""
        memories = self.get_memories()
        now = time.time()
        detected_objects = detected_objects or []
        safety_alerts = safety_alerts or []

        normalized_type = mem_type
        if safety_alerts:
            normalized_type = "Hazard"
        elif mem_type == "OCR" or len(text) > 30:
            normalized_type = "Document"
        elif mem_type == "Object" or detected_objects:
            normalized_type = "Object"

        title = name or (f"Safety Hazard Alert" if normalized_type == "Hazard" else f"{normalized_type} Memory")
        summary_text = summary or text or user_question or "Visual interaction indexed in Smart Memory."

        entry = {
            "id": str(int(now * 1000)),
            "name": title,
            "title": title,
            "type": normalized_type,
            "category": normalized_type,
            "timestamp": int(now * 1000),
            "dateFormatted": time.strftime("%b %d, %Y - %I:%M %p", time.localtime(now)),
            "location": location,
            "detectedObjects": detected_objects,
            "safetyAlerts": safety_alerts,
            "extractedText": text,
            "summary": summary_text,
            "userQuestion": user_question,
            "thumbnail": thumbnail,
            "language": language,
        }

        # Deduplicate or prepend
        memories.insert(0, entry)
        if len(memories) > MAX_ITEMS:
            memories = memories[:MAX_ITEMS]

        with open(self.file_path, "w", encoding="utf-8") as f:
            json.dump(memories, f, indent=2, ensure_ascii=False)

        return entry

    def search_memories(self, query: str) -> List[Dict[str, Any]]:
        """Search memories matching query words."""
        if not query:
            return self.get_memories()

        q = query.lower().strip()
        memories = self.get_memories()
        results = []

        for m in memories:
            haystack = " ".join([
                m.get("name", ""),
                m.get("summary", ""),
                m.get("extractedText", ""),
                " ".join(m.get("detectedObjects", [])),
                " ".join(m.get("safetyAlerts", [])),
                m.get("location", ""),
            ]).lower()

            if q in haystack:
                results.append(m)

        return results

    def delete_memory(self, memory_id: str) -> bool:
        """Delete memory by ID."""
        memories = self.get_memories()
        filtered = [m for m in memories if m.get("id") != memory_id]
        if len(filtered) != len(memories):
            with open(self.file_path, "w", encoding="utf-8") as f:
                json.dump(filtered, f, indent=2)
            return True
        return False

    def clear_all(self) -> None:
        """Clear all stored memories."""
        with open(self.file_path, "w", encoding="utf-8") as f:
            json.dump([], f)


memory_storage = MemoryStorage()
