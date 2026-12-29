"""
FastAPI Backend Application for VisionMate AI
Exposes RESTful endpoints for Vision, OCR, Memory, and Geolocation.
"""

import os
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from dotenv import load_dotenv

from services.ai_cache_service import ai_cache_service
from services.gemini_service import analyze_with_gemini, classify_intent_with_gemini
from services.memory_storage import memory_storage
from services.location_service import location_service
from services.ai_router import ai_router
from services.object_detector import object_detector

load_dotenv()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")
STATIC_DIR = os.path.join(BASE_DIR, "static")

app = FastAPI(
    title="VisionMate AI Backend",
    version="1.0.0",
    description="Python FastAPI backend converted from VisionMate AI client services."
)

# Mount static files and templates
if os.path.exists(STATIC_DIR):
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

templates = Jinja2Templates(directory=TEMPLATES_DIR)

# Enable CORS for the React/Vite development server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# Pydantic Request & Response Schemas
# ==========================================
class AnalyzeRequest(BaseModel):
    image: Optional[str] = Field(None, description="Base64 encoded image string")
    transcript: Optional[str] = Field("", description="Spoken voice transcript or question")
    type: Optional[str] = Field("CAMERA", description="Type: CAMERA | OCR | VOICE | MEMORY")
    context: Optional[Dict[str, Any]] = None


class DetectObjectsRequest(BaseModel):
    image: str = Field(..., description="Base64 encoded image frame")
    confidence: Optional[float] = Field(0.40, description="Confidence threshold between 0.0 and 1.0")
    target: Optional[str] = Field(None, description="Target object class to search for")


class SaveMemoryRequest(BaseModel):
    name: Optional[str] = ""
    location: Optional[str] = "Camera Vision Viewfinder"
    text: Optional[str] = ""
    summary: Optional[str] = ""
    userQuestion: Optional[str] = ""
    type: Optional[str] = "Scene"
    detectedObjects: Optional[List[str]] = []
    safetyAlerts: Optional[List[str]] = []
    thumbnail: Optional[str] = None
    language: Optional[str] = "English"


# ==========================================
# Frontend Page & API Health Endpoints
# ==========================================
@app.get("/")
def serve_frontend(request: Request):
    """Serves the Python VisionMate AI Web Frontend"""
    return templates.TemplateResponse(request, "index.html")


@app.get("/api/health")
def api_health():
    """Health status endpoint"""
    return {
        "status": "online",
        "service": "VisionMate AI Python Fullstack Suite",
        "version": "1.0.0",
        "yolo_model": object_detector.model_name,
        "yolo_ready": object_detector.is_loaded,
    }


@app.post("/api/vision/detect")
@app.post("/v1/vision/detect")
def detect_objects_endpoint(req: DetectObjectsRequest):
    """Real-Time Local YOLO Object Detection Endpoint (Phase 5)"""
    if not req.image:
        raise HTTPException(status_code=400, detail="Image base64 payload is required")
    result = object_detector.detect_objects(
        base64_image=req.image,
        confidence_threshold=req.confidence,
        target_label=req.target,
    )
    return result


@app.post("/v1/ai/process")
async def process_ai(req: AnalyzeRequest):
    """5-Tier Decision Cascade AI Processing Endpoint"""
    result = await ai_router.process_request(
        request_type=req.type,
        image=req.image,
        transcript=req.transcript,
        context=req.context,
    )
    return result


@app.post("/v1/vision/analyze")
async def analyze_vision(req: AnalyzeRequest):
    """Direct Multimodal Gemini Vision Analysis with In-Memory Caching"""
    if not req.image:
        raise HTTPException(status_code=400, detail="Image base64 payload is required")
    result = await analyze_with_gemini(base64_image=req.image)
    return result


@app.post("/v1/ai/classify-intent")
async def classify_intent(payload: Dict[str, str]):
    """Classifies user intent from a voice transcript"""
    transcript = payload.get("transcript", "")
    if not transcript:
        raise HTTPException(status_code=400, detail="Transcript is required")
    result = await classify_intent_with_gemini(transcript)
    return result


@app.get("/v1/memory")
def get_memories(search: Optional[str] = None):
    """Get all saved memories or filter by search query"""
    if search:
        return memory_storage.search_memories(search)
    return memory_storage.get_memories()


@app.post("/v1/memory")
def save_memory(entry: SaveMemoryRequest):
    """Save a new memory entry"""
    saved = memory_storage.save_memory(
        name=entry.name,
        location=entry.location,
        text=entry.text,
        summary=entry.summary,
        user_question=entry.userQuestion,
        mem_type=entry.type,
        detected_objects=entry.detectedObjects,
        safety_alerts=entry.safetyAlerts,
        thumbnail=entry.thumbnail,
        language=entry.language,
    )
    return {"success": True, "memory": saved}


@app.delete("/v1/memory/{memory_id}")
def delete_memory(memory_id: str):
    """Delete a memory entry by ID"""
    success = memory_storage.delete_memory(memory_id)
    if not success:
        raise HTTPException(status_code=404, detail="Memory not found")
    return {"success": True, "deletedId": memory_id}


@app.get("/v1/location/reverse-geocode")
async def reverse_geocode(lat: float = Query(...), lon: float = Query(...)):
    """Reverse geocode GPS coordinates to human-readable address"""
    address = await location_service.get_reverse_geocode(lat, lon)
    return {"latitude": lat, "longitude": lon, "address": address or "GPS coordinates"}


@app.get("/v1/cache/recent")
def get_recent_analyses():
    """Retrieve the recent analysis sliding buffer"""
    return {"analyses": ai_cache_service.get_recent_analyses()}


@app.post("/v1/cache/clear")
def clear_cache():
    """Clear all in-memory caches"""
    ai_cache_service.clear_cache()
    return {"success": True, "message": "In-memory AI cache cleared"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
