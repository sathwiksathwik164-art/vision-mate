"""
Gemini Multimodal Vision & Intent Classification Service for VisionMate AI (Python)
Uses httpx for high-performance async requests to Google Gemini REST API.
"""

import os
import json
import re
import asyncio
from typing import Dict, Any, Optional
import httpx
from dotenv import load_dotenv

from prompts import SYSTEM_PROMPTS
from services.ai_cache_service import ai_cache_service

load_dotenv()

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
API_KEY = os.getenv("VITE_GEMINI_API_KEY") or os.getenv("GEMINI_API_KEY", "")


def sanitize_spoken_text(text: str) -> str:
    """Removes any residual JSON syntax or curly braces from spoken text."""
    if not text:
        return ""
    sanitized = text
    if "{" in sanitized or "}" in sanitized:
        sanitized = re.sub(r"[\{\}]", "", sanitized)
        sanitized = re.sub(r'"(intent|scene|objects|text|hazards|spokenResponse)":', "", sanitized, flags=re.IGNORECASE)
        sanitized = sanitized.replace('"', "")
    return sanitized.strip()


def parse_gemini_json_response(raw_text: str) -> Dict[str, Any]:
    """Parses JSON response from Gemini internally and sanitizes spoken text."""
    clean = raw_text.strip()
    if clean.startswith("```"):
        clean = re.sub(r"^```(json)?\n?", "", clean)
        clean = re.sub(r"\n?```$", "", clean).strip()

    try:
        data = json.loads(clean)
        intent = data.get("intent", "scene")
        scene = data.get("scene", "")
        objects = [obj for obj in data.get("objects", []) if obj]
        text = data.get("text", "")
        hazards = [h for h in data.get("hazards", []) if h]

        spoken_response = sanitize_spoken_text(data.get("spokenResponse", ""))

        if hazards and not spoken_response.lower().startswith("warning"):
            spoken_response = f"Warning. {'. '.join(hazards)}. {spoken_response}"

        if not spoken_response:
            if scene:
                spoken_response = scene
            elif text:
                spoken_response = text
            elif objects:
                spoken_response = f"I see {', '.join(objects)}."
            else:
                spoken_response = "Analysis complete."

        return {
            "intent": intent,
            "scene": scene,
            "objects": objects,
            "text": text,
            "hazards": hazards,
            "spokenResponse": spoken_response,
        }
    except Exception:
        clean_spoken = sanitize_spoken_text(clean)
        is_hazard = "warning" in clean_spoken.lower() or "hazard" in clean_spoken.lower()
        return {
            "intent": "hazard" if is_hazard else "scene",
            "scene": clean_spoken,
            "objects": [],
            "text": "",
            "hazards": ["Hazard detected in view"] if is_hazard else [],
            "spokenResponse": f"Warning. {clean_spoken}" if is_hazard else clean_spoken,
        }


async def analyze_with_gemini(
    base64_image: Optional[str] = None,
    prompt: str = SYSTEM_PROMPTS["UNIFIED_COMPANION"],
    mime_type: str = "image/jpeg",
    previous_context: str = "",
) -> Dict[str, Any]:
    """
    Multimodal Gemini vision analysis with built-in caching.
    """
    api_key = os.getenv("VITE_GEMINI_API_KEY") or os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        return {
            "success": False,
            "apiKeyMissing": True,
            "error": "Gemini API Key is missing. Please set GEMINI_API_KEY in .env.",
        }

    # 1. Check in-memory image cache
    if base64_image:
        cached_result = ai_cache_service.get_cached_image_result(base64_image)
        if cached_result:
            return {
                "success": True,
                **cached_result,
                "isCached": True,
                "requestsSent": 0,
            }

    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"

    full_prompt = prompt
    if previous_context:
        full_prompt += f"\n[Previous Context]: {previous_context}"

    parts = [{"text": full_prompt}]

    if base64_image:
        clean_base64 = base64_image.split(",")[1] if "," in base64_image else base64_image
        parts.append({
            "inline_data": {
                "mime_type": mime_type,
                "data": clean_base64,
            }
        })

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 600,
            "responseMimeType": "application/json",
        },
    }

    max_attempts = 3
    retry_delays = [1.0, 2.0, 4.0]
    response = None
    attempts_made = 0

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            for attempt in range(1, max_attempts + 1):
                attempts_made = attempt
                print(f"[VISION-DEBUG] request started (attempt {attempt}/{max_attempts}): POST https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent")
                try:
                    response = await client.post(endpoint, json=payload)
                    print(f"[VISION-DEBUG] HTTP status: {response.status_code}")

                    if response.is_success:
                        break

                    # Retry on transient 503 or 5xx server errors only
                    if response.status_code >= 500 and attempt < max_attempts:
                        delay = retry_delays[attempt - 1]
                        print(f"[VISION-WARN] Gemini returned HTTP {response.status_code}. Retrying in {delay}s (attempt {attempt}/{max_attempts})...")
                        await asyncio.sleep(delay)
                        continue

                    # Don't retry 400, 401, 403, 429
                    break
                except httpx.RequestError as exc:
                    print(f"[VISION-ERROR] Network error during request: {exc}")
                    if attempt < max_attempts:
                        delay = retry_delays[attempt - 1]
                        print(f"[VISION-WARN] Retrying network failure in {delay}s (attempt {attempt}/{max_attempts})...")
                        await asyncio.sleep(delay)
                        continue
                    raise

            if not response or not response.is_success:
                error_body = response.text if response else "{}"
                status_code = response.status_code if response else 500
                print(f"[VISION-ERROR] exact error: HTTP {status_code}")
                print(f"[VISION-ERROR] HTTP status: {status_code}")
                print(f"[VISION-ERROR] response body: {error_body}")
                print(f"[VISION-ERROR] stack/context: backend gemini_service.py analyze_with_gemini")

                # Categorize error per Section 12
                user_msg = "I couldn't analyze the camera image right now."
                if status_code in [401, 403] or "api_key_invalid" in error_body.lower() or "api key not valid" in error_body.lower():
                    user_msg = "Vision analysis authentication failed."
                elif status_code == 429 or "quota" in error_body.lower():
                    user_msg = "Vision analysis is temporarily unavailable."
                elif status_code == 400 and "invalid image" in error_body.lower():
                    user_msg = "I couldn't process the camera image."
                elif status_code >= 500:
                    user_msg = "Gemini is temporarily busy. Please try again."

                return {
                    "success": False,
                    "apiKeyMissing": status_code in [400, 401] and "api key" in error_body.lower(),
                    "requestsSent": attempts_made,
                    "error": user_msg,
                    "spokenResponse": user_msg,
                    "rawError": error_body,
                    "httpStatus": status_code,
                    "errorBody": error_body,
                }

            data = response.json()
            print(f"[VISION-DEBUG] response received")
            print(f"[VISION-DEBUG] response size: {len(response.text)} chars")

            raw_text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            if not raw_text:
                raise ValueError("Gemini API returned an empty response candidate.")

            print(f"[VISION-DEBUG] parsed text: {raw_text[:120]}...")
            print(f"[VISION-DEBUG] analysis completed")
            parsed = parse_gemini_json_response(raw_text)

            # Cache result
            if base64_image:
                ai_cache_service.cache_image_result(base64_image, parsed)

            return {
                "success": True,
                **parsed,
                "isCached": False,
                "requestsSent": 1,
                "modelUsed": GEMINI_MODEL,
                "httpStatus": 200,
            }

    except Exception as exc:
        print(f"[VISION-ERROR] exact error: {exc}")
        print(f"[VISION-ERROR] HTTP status: 500")
        print(f"[VISION-ERROR] response body: {str(exc)}")
        print(f"[VISION-ERROR] stack/context: backend gemini_service.py catch block")
        return {
            "success": False,
            "apiKeyMissing": False,
            "requestsSent": 1,
            "error": "I can't reach the vision service right now.",
            "rawError": str(exc),
            "httpStatus": 500,
        }


async def classify_intent_with_gemini(transcript: str) -> Dict[str, Any]:
    """Classifies user voice speech intent using Gemini Flash."""
    api_key = os.getenv("VITE_GEMINI_API_KEY") or os.getenv("GEMINI_API_KEY", "")
    if not api_key or not transcript:
        return {"intent": "GENERAL_CONVERSATION", "confidence": 0.8}

    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"
    prompt_text = f"{SYSTEM_PROMPTS['INTENT_CLASSIFIER']}\n\n[User Transcript]: \"{transcript}\""

    payload = {
        "contents": [{"parts": [{"text": prompt_text}]}],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 200,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(endpoint, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                raw = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                if raw:
                    clean = raw.strip()
                    if clean.startswith("```"):
                        clean = re.sub(r"^```(json)?\n?", "", clean)
                        clean = re.sub(r"\n?```$", "", clean).strip()
                    parsed = json.loads(clean)
                    return {
                        "intent": parsed.get("intent", "GENERAL_CONVERSATION"),
                        "confidence": parsed.get("confidence", 0.95),
                        "targetItem": parsed.get("targetItem", ""),
                        "reason": parsed.get("reason", ""),
                    }
    except Exception:
        pass

    return {"intent": "GENERAL_CONVERSATION", "confidence": 0.8}
