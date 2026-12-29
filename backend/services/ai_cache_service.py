"""
In-Memory AI Cache Service for VisionMate AI (Python implementation)
Caches image analysis results and voice query responses to prevent duplicate Gemini API requests.
"""

from typing import Dict, Any, Optional, List
import time


class AICacheService:
    def __init__(self):
        # image_hash -> Gemini result dict
        self.image_cache: Dict[str, Dict[str, Any]] = {}
        # query_string -> response dict
        self.query_cache: Dict[str, Dict[str, Any]] = {}
        # sliding window of latest 10 camera analyses
        self.recent_analyses: List[Dict[str, Any]] = []

    def hash_string(self, text: Optional[str]) -> str:
        """
        Fast string hashing algorithm matching the 32-bit integer logic.
        Samples string if base64 is large for high performance.
        """
        if not text:
            return "0"

        length = len(text)
        step = max(1, length // 1000) if length > 2000 else 1
        h = 0

        for i in range(0, length, step):
            code = ord(text[i])
            h = (h << 5) - h + code
            # Keep within 32-bit signed integer range (-2^31 to 2^31 - 1)
            h = (h & 0xFFFFFFFF)
            if h >= 0x80000000:
                h -= 0x100000000

        # Convert to base 36 equivalent
        return self._to_base36(h)

    def _to_base36(self, number: int) -> str:
        """Helper to convert integer to base 36 string like JS toString(36)"""
        if number == 0:
            return "0"

        is_negative = number < 0
        number = abs(number)
        chars = "0123456789abcdefghijklmnopqrstuvwxyz"
        digits = []

        while number > 0:
            digits.append(chars[number % 36])
            number //= 36

        result = "".join(reversed(digits))
        return f"-{result}" if is_negative else result

    def get_cached_image_result(self, base64_image: Optional[str]) -> Optional[Dict[str, Any]]:
        """Get cached result for an image."""
        if not base64_image:
            return None
        key = self.hash_string(base64_image)
        return self.image_cache.get(key)

    def cache_image_result(self, base64_image: Optional[str], result: Optional[Dict[str, Any]]) -> None:
        """Store analyzed result for an image."""
        if not base64_image or not result:
            return

        key = self.hash_string(base64_image)
        self.image_cache[key] = result

        # Push to sliding window of latest 10 camera analyses
        entry = {
            "timestamp": int(time.time() * 1000),
            **result,
        }
        self.recent_analyses.insert(0, entry)
        if len(self.recent_analyses) > 10:
            self.recent_analyses.pop()

    def get_cached_query_result(self, query: Optional[str]) -> Optional[Dict[str, Any]]:
        """Get cached result for a voice query."""
        if not query:
            return None
        key = query.lower().strip()
        return self.query_cache.get(key)

    def cache_query_result(self, query: Optional[str], result: Optional[Dict[str, Any]]) -> None:
        """Store response for a voice query."""
        if not query or not result:
            return
        key = query.lower().strip()
        self.query_cache[key] = result

    def get_recent_analyses(self) -> List[Dict[str, Any]]:
        """Get sliding window of recent camera analyses."""
        return self.recent_analyses

    def clear_cache(self) -> None:
        """Clear all in-memory caches."""
        self.image_cache.clear()
        self.query_cache.clear()
        self.recent_analyses.clear()


# Singleton instance
ai_cache_service = AICacheService()
