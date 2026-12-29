"""
AI Router Service for VisionMate AI (Python)
Implements the 5-Tier Decision Cascade:
Tier 1: In-Memory AI Cache
Tier 2: Recent Camera Context
Tier 3: Smart Long-Term Memory
Tier 4: Conversation History
Tier 5: Gemini Multimodal Vision API
"""

import time
from typing import Dict, Any, Optional

from services.ai_cache_service import ai_cache_service
from services.gemini_service import analyze_with_gemini, classify_intent_with_gemini
from services.memory_storage import memory_storage
from services.local_vision import detect_objects_locally
from services.object_detector import object_detector
from prompts import SYSTEM_PROMPTS


class AIRouter:
    async def process_request(
        self,
        request_type: str = "CAMERA",  # 'CAMERA' | 'OCR' | 'VOICE' | 'MEMORY'
        image: Optional[str] = None,
        transcript: str = "",
        context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        start_time = time.time()
        context = context or {}
        cleaned_transcript = transcript.strip().lower()

        # Real-time Local YOLO Object Detection (0 Cloud Requests)
        if request_type == "OBJECT" and image:
            res = object_detector.detect_objects(
                base64_image=image,
                confidence_threshold=context.get("confidence", 0.45),
                target_label=context.get("target"),
            )
            return {
                **res,
                "spokenResponse": res.get("spoken_summary", ""),
                "responseSource": "Local YOLOv8n Engine",
                "requestsSent": 0,
                "responseTime": int((time.time() - start_time) * 1000),
            }

        # Tier 1: Check In-Memory Query/Image Cache (0 Gemini Requests)
        if request_type == "VOICE" and cleaned_transcript:
            cached_query = ai_cache_service.get_cached_query_result(cleaned_transcript)
            if cached_query:
                return {
                    "success": True,
                    **cached_query,
                    "cacheHit": True,
                    "responseSource": "Local Cache",
                    "requestsSent": 0,
                    "responseTime": int((time.time() - start_time) * 1000),
                }

        if image:
            cached_img = ai_cache_service.get_cached_image_result(image)
            if cached_img:
                return {
                    "success": True,
                    **cached_img,
                    "cacheHit": True,
                    "responseSource": "Local Image Cache",
                    "requestsSent": 0,
                    "responseTime": int((time.time() - start_time) * 1000),
                }

        # Tier 2: Check Recent Camera Context
        recent_analyses = ai_cache_service.get_recent_analyses()
        if request_type == "VOICE" and cleaned_transcript and recent_analyses:
            latest = recent_analyses[0]
            # Simple keyword matching for context hit
            for obj in latest.get("objects", []):
                if obj.lower() in cleaned_transcript:
                    return {
                        "success": True,
                        "spokenResponse": f"Yes, I saw {obj} in the recent camera view.",
                        "summary": f"Identified {obj} from recent camera frame.",
                        "contextHit": True,
                        "requestsSent": 0,
                        "responseSource": "Recent Camera Buffer",
                        "responseTime": int((time.time() - start_time) * 1000),
                    }

        # Tier 3: Check Smart Long-Term Memory
        if request_type in ["VOICE", "MEMORY"] and cleaned_transcript:
            memory_matches = memory_storage.search_memories(cleaned_transcript)
            if memory_matches:
                match = memory_matches[0]
                return {
                    "success": True,
                    "spokenResponse": f"In your memory: {match.get('name')}. {match.get('summary')}",
                    "summary": match.get("summary"),
                    "memoryHit": True,
                    "matchedMemory": match,
                    "requestsSent": 0,
                    "responseSource": "Smart Long-Term Memory",
                    "responseTime": int((time.time() - start_time) * 1000),
                }

        # Tier 4 & 5: Invoke Gemini API
        prompt = SYSTEM_PROMPTS.get("UNIFIED_COMPANION")
        if request_type == "OCR":
            prompt = SYSTEM_PROMPTS.get("OCR_MODE")
        elif request_type == "VOICE" and not image:
            # Voice intent classification or dialogue
            intent_res = await classify_intent_with_gemini(transcript)
            return {
                "success": True,
                "spokenResponse": f"Understood. Classified as {intent_res.get('intent')}.",
                "intent": intent_res,
                "requestsSent": 1,
                "responseSource": "Gemini Intent Engine",
                "responseTime": int((time.time() - start_time) * 1000),
            }

        result = await analyze_with_gemini(
            base64_image=image,
            prompt=prompt,
        )

        # Cache voice queries if applicable
        if cleaned_transcript and result.get("success"):
            ai_cache_service.cache_query_result(cleaned_transcript, result)

        return {
            **result,
            "responseTime": int((time.time() - start_time) * 1000),
        }


ai_router = AIRouter()
