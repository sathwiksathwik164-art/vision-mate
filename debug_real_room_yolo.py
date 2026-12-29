import cv2
import base64
import requests
import json
import time
from ultralytics import YOLO

print("==================================================")
print("REAL ROOM OBJECT DETECTION DEBUGGING")
print("==================================================")

# 1. Capture real room frame from webcam 0
cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("ERROR: Cannot open webcam 0")
    exit(1)

# Let camera adjust auto-exposure
for _ in range(5):
    ret, frame = cap.read()
    time.sleep(0.05)

ret, frame = cap.read()
cap.release()

if not ret or frame is None:
    print("ERROR: Failed to capture frame from webcam 0")
    exit(1)

h, w, c = frame.shape
print(f"[YOLO-TEST] frame: {w}x{h}")

# Encode to JPEG and base64
_, buffer = cv2.imencode('.jpg', frame)
image_bytes = len(buffer)
print(f"[YOLO-TEST] image bytes: {image_bytes}")
b64_str = base64.b64encode(buffer).decode('utf-8')
data_uri = f"data:image/jpeg;base64,{b64_str}"

# Save real frame as proof
cv2.imwrite("real_room_camera_frame.jpg", frame)
print("[YOLO-TEST] saved real room frame to real_room_camera_frame.jpg")

# 2. Test YOLO model directly with ultralytics
print("\n--- Direct ultralytics YOLO inference ---")
model = YOLO("yolov8n.pt")
print(f"Loaded model: yolov8n.pt")

# Run inference at 0.30
print("[YOLO-TEST] inference started (conf=0.30)")
t0 = time.time()
results_030 = model(frame, conf=0.30, verbose=False)
t_inf_030 = (time.time() - t0) * 1000
print(f"[YOLO-TEST] inference finished: {t_inf_030:.1f} ms")

# Run inference at 0.40
results_040 = model(frame, conf=0.40, verbose=False)

boxes_030 = results_030[0].boxes
boxes_040 = results_040[0].boxes

print(f"\n[YOLO-TEST] detections at 0.30: {len(boxes_030)}")
print(f"[YOLO-TEST] detections at 0.40: {len(boxes_040)}")

print("\nRAW YOLO DETECTIONS AT 0.30:")
raw_list_030 = []
for b in boxes_030:
    cls_id = int(b.cls[0])
    lbl = model.names.get(cls_id, str(cls_id))
    conf = float(b.conf[0])
    xyxy = b.xyxy[0].tolist()
    x_c = ((xyxy[0] + xyxy[2]) / 2) / w
    pos = "left" if x_c < 0.33 else ("center" if x_c <= 0.66 else "right")
    raw_list_030.append(f"{lbl} {conf:.2f} {pos}")
    print(f"[YOLO] {lbl} confidence={conf:.2f} (pos={pos})")

print("\nRAW YOLO RESULT (0.30):")
print("[\n" + ",\n".join(f"  {item}" for item in raw_list_030) + "\n]")

print("\nRAW YOLO DETECTIONS AT 0.40:")
raw_list_040 = []
for b in boxes_040:
    cls_id = int(b.cls[0])
    lbl = model.names.get(cls_id, str(cls_id))
    conf = float(b.conf[0])
    xyxy = b.xyxy[0].tolist()
    x_c = ((xyxy[0] + xyxy[2]) / 2) / w
    pos = "left" if x_c < 0.33 else ("center" if x_c <= 0.66 else "right")
    raw_list_040.append(f"{lbl} {conf:.2f} {pos}")
    print(f"[YOLO] {lbl} confidence={conf:.2f} (pos={pos})")

print("\nRAW YOLO RESULT (0.40):")
print("[\n" + ",\n".join(f"  {item}" for item in raw_list_040) + "\n]")

# 3. Test FastAPI Backend /api/vision/detect with this EXACT real room frame
print("\n--- Testing Backend /api/vision/detect Endpoint ---")
try:
    resp = requests.post(
        "http://127.0.0.1:8000/api/vision/detect",
        json={"image": data_uri, "confidence": 0.30},
        timeout=10
    )
    print("Backend Status Code:", resp.status_code)
    data = resp.json()
    print("Backend Response Success:", data.get("success"))
    print("Backend Spoken Summary:", data.get("spoken_summary"))
    print("Backend Count:", data.get("count"))
    print("Backend Detections at 0.30:", data.get("detections_at_030"))
    print("Backend Detections at 0.40:", data.get("detections_at_040"))
except Exception as e:
    print("Backend API Error:", e)

# 4. Target Search Test with Phone
print("\n--- Testing Target Search (target='phone') ---")
try:
    resp_phone = requests.post(
        "http://127.0.0.1:8000/api/vision/detect",
        json={"image": data_uri, "confidence": 0.30, "target": "phone"},
        timeout=10
    )
    data_phone = resp_phone.json()
    print("Phone Target Found:", data_phone.get("target_found"))
    print("Phone Spoken Summary:", data_phone.get("spoken_summary"))
    if data_phone.get("target_detection"):
        print("Phone Detection:", data_phone.get("target_detection"))
except Exception as e:
    print("Backend API Error for Target Search:", e)
