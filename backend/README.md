# VisionMate AI - Complete Python Fullstack Suite

VisionMate AI is now completely converted to **Python** (serving both the interactive web frontend and AI backend services).

## What Was Converted to Python

1. **Frontend**:
   - Modern accessible web UI served directly by Python (`FastAPI` + `Jinja2` + `Vanilla CSS` + `WebRTC & Web Speech`).
   - All screens included:
     - 🏠 **Home Dashboard**
     - 📷 **Live Camera Vision** (Webcam capture + Gemini scene analysis & hazard alerts)
     - 🎙️ **Voice Assistant** (Speech recognition + voice synthesis companion)
     - 📄 **Document OCR** (Upload/capture + read aloud)
     - 🧠 **Smart Long-Term Memory** (Search, filter, view and delete memories)
     - 🚨 **SOS Emergency Beacon** (GPS beacon + caregiver phone & email alerts)
     - ⚙️ **Accessibility Settings** (High-contrast mode, large text, caregiver info)

2. **Backend**:
   - `services/ai_cache_service.py` (In-memory hashing & sliding window cache)
   - `services/ai_router.py` (5-Tier Decision Cascade AI engine)
   - `services/gemini_service.py` (Multimodal Gemini Vision & Intent classification)
   - `services/location_service.py` (Nominatim reverse geocoding)
   - `services/memory_storage.py` (Persistent JSON smart memory indexer)

## How to Run the Python App

```bash
cd backend
python main.py
```

Open your browser at:
- **Web App**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **API Documentation (Swagger)**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

## How to Run

1. Navigate to the `backend` folder:
   ```bash
   cd backend
   ```

2. (Optional) Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Start the FastAPI development server:
   ```bash
   python main.py
   ```
   Or with Uvicorn:
   ```bash
   uvicorn main:app --reload --port 8000
   ```

4. Interactive Swagger API Docs will be available at:
   - **http://127.0.0.1:8000/docs**
   - **http://127.0.0.1:8000/redoc**
