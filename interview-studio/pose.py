"""Opt-in local YOLO pose visualization; NOT a candidate assessment."""
import io
import math
import os
import threading

MODEL_NAME = os.getenv("YOLO_POSE_MODEL", "yolo26n-pose.pt")
_model = None
_lock = threading.Lock()

def measurements(points, width, height):
    # COCO keypoints 5/6 are shoulders; avoid drawing conclusions about posture/ability.
    if len(points) < 17 or width <= 0 or height <= 0:
        return {"status": "unavailable", "message": "No usable keypoints."}
    visible = [i for i, p in enumerate(points) if len(p) >= 3 and p[2] >= 0.5]
    if 5 not in visible or 6 not in visible:
        return {"status": "limited", "message": "Shoulders not clearly visible. Adjust framing if desired.",
                "visible_points": len(visible)}
    a, b = points[5], points[6]
    if math.hypot(a[0]-b[0], a[1]-b[1]) < 10:
        return {"status": "limited", "message": "Shoulder points too close for a reliable measurement.",
                "visible_points": len(visible)}
    angle = math.degrees(math.atan2(abs(a[1]-b[1]), abs(a[0]-b[0])))
    return {"status": "measured", "visible_points": len(visible),
            "shoulder_angle_deg": round(angle, 1),
            "message": "Relative shoulder-line angle in the camera image. Not a health, honesty or hiring measure."}

def analyze_jpeg(raw):
    from PIL import Image
    from ultralytics import YOLO
    global _model
    # A single in-memory frame; no saving or transmission outside this local service.
    with Image.open(io.BytesIO(raw)) as img:
        if img.format != "JPEG" or img.width * img.height > 2_000_000:
            raise ValueError("Expected a JPEG image up to 2 megapixels")
        frame = img.convert("RGB")
    with _lock:
        if _model is None:
            _model = YOLO(MODEL_NAME)
        result = _model.predict(frame, imgsz=640, max_det=2, verbose=False, save=False)[0]
    if result.keypoints is None or len(result.keypoints.data) != 1:
        return {"status": "unavailable", "message": "Exactly one visible participant is required."}
    points = result.keypoints.data[0].cpu().tolist()
    if any(len(p) < 3 for p in points):
        return {"status": "unavailable", "message": "Keypoint confidence unavailable."}
    data = measurements(points, frame.width, frame.height)
    data["keypoints"] = [{"index": i, "x": round(p[0]/frame.width, 4),
                         "y": round(p[1]/frame.height, 4), "confidence": round(p[2], 3)}
                        for i,p in enumerate(points) if p[2] >= 0.5]
    return data
