import cv2
import time
import base64
import requests
from ultralytics import YOLO
from PIL import Image

print("Testing camera frames over 5 seconds to scan room objects...")
cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("Cannot open webcam")
    exit(1)

model = YOLO("yolov8n.pt")

all_detected_objects_030 = {}
all_detected_objects_040 = {}

start_time = time.time()
frame_idx = 0

while time.time() - start_time < 5.0:
    ret, frame = cap.read()
    if not ret:
        continue
    frame_idx += 1
    
    # Run YOLO with conf=0.25 to see everything possible
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)
    
    results = model(pil_img, conf=0.25, verbose=False)
    boxes = results[0].boxes
    
    for b in boxes:
        cls_id = int(b.cls[0])
        lbl = model.names[cls_id]
        conf = float(b.conf[0])
        if conf >= 0.30:
            if lbl not in all_detected_objects_030 or conf > all_detected_objects_030[lbl]["conf"]:
                xyxy = b.xyxy[0].tolist()
                x_c = ((xyxy[0] + xyxy[2]) / 2) / frame.shape[1]
                pos = "left" if x_c < 0.33 else ("center" if x_c <= 0.66 else "right")
                all_detected_objects_030[lbl] = {"conf": round(conf, 2), "pos": pos, "frame": frame_idx}
        if conf >= 0.40:
            if lbl not in all_detected_objects_040 or conf > all_detected_objects_040[lbl]["conf"]:
                xyxy = b.xyxy[0].tolist()
                x_c = ((xyxy[0] + xyxy[2]) / 2) / frame.shape[1]
                pos = "left" if x_c < 0.33 else ("center" if x_c <= 0.66 else "right")
                all_detected_objects_040[lbl] = {"conf": round(conf, 2), "pos": pos, "frame": frame_idx}
    
    time.sleep(0.1)

cap.release()

print(f"\nProcessed {frame_idx} camera frames.")
print(f"\nDetections at 0.30 threshold ({len(all_detected_objects_030)} unique classes):")
for lbl, info in all_detected_objects_030.items():
    print(f"  {lbl}: confidence={info['conf']} position={info['pos']} (frame {info['frame']})")

print(f"\nDetections at 0.40 threshold ({len(all_detected_objects_040)} unique classes):")
for lbl, info in all_detected_objects_040.items():
    print(f"  {lbl}: confidence={info['conf']} position={info['pos']} (frame {info['frame']})")
