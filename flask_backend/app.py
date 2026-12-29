"""
SageSpace Flask Backend
AI endpoints for facial emotion recognition using DeepFace.
Run:  python app.py
"""
from flask import Flask, request, jsonify
from flask_cors import CORS

import base64
import io
import numpy as np
import os
import subprocess
import traceback

from PIL import Image
import librosa

import firebase_admin
from firebase_admin import credentials, firestore, auth

from datetime import datetime, timezone
# Suppress TensorFlow/DeepFace verbose logs
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"

app = Flask(__name__)

CORS(
    app,
    resources={r"/*": {"origins": "*"}},
    methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"]
)
# Firebase connection
import json

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SERVICE_ACCOUNT_PATH = os.path.join(
    BASE_DIR, "firebase-service-account.json"
)

if not firebase_admin._apps:
    firebase_credentials = os.environ.get("FIREBASE_SERVICE_ACCOUNT")

    if firebase_credentials:
        cred = credentials.Certificate(json.loads(firebase_credentials))
    else:
        cred = credentials.Certificate(SERVICE_ACCOUNT_PATH)

    firebase_admin.initialize_app(cred)

db = firestore.client()
print("Firebase Firestore connected successfully!")
# Lazy-load DeepFace so the app starts quickly even if model downloads on first use
deepface = None


def get_deepface():
    global deepface
    if deepface is None:
        from deepface import DeepFace
        deepface = DeepFace
    return deepface


@app.route("/", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "SageSpace AI Backend"})


@app.route("/analyze-emotion", methods=["POST"])
def analyze_emotion():
    print(">>> EMOTION REQUEST RECEIVED <<<", flush=True)

    try:
        data = request.get_json(force=True)
        image_b64 = data.get("image", "")

        if not image_b64:
            return jsonify({
                "success": False,
                "message": "No image provided"
            }), 400

        if "," in image_b64:
            image_b64 = image_b64.split(",", 1)[1]

        image_bytes = base64.b64decode(image_b64)
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_array = np.array(image)[:, :, ::-1].copy()

        image.save("webcam_test.jpg")

        DeepFace = get_deepface()

        from deepface.modules.exceptions import FaceNotDetected

        try:
            print(">>> STARTING DEEPFACE ANALYSIS <<<", flush=True)

            result = DeepFace.analyze(
    img_array,
    actions=["emotion"],
    enforce_detection=True,
    detector_backend="opencv",
    align=True,
    expand_percentage=20,
    silent=True,
)

            print(">>> DEEPFACE ANALYSIS COMPLETED <<<", flush=True)

        except FaceNotDetected:
            return jsonify({
                "success": False,
                "message": "Unable to analyse this frame."
            }), 200

        if isinstance(result, list):
            if not result:
                return jsonify({
                "success": False,
                "message": "Unable to analyse this frame."
            }), 200

            result = result[0]

        emotion_scores = result.get("emotion", {})

        all_emotions = {
            key: float(value)
            for key, value in emotion_scores.items()
        }

        dominant_emotion = result.get("dominant_emotion", "neutral")

        top_emotions = sorted(
            all_emotions.items(),
            key=lambda item: item[1],
            reverse=True
        )
        

        confidence = float(
            all_emotions.get(dominant_emotion, 0.0)
        )

        print("\n========== FACIAL EMOTION RESULTS ==========", flush=True)

        for emotion, score in sorted(
            all_emotions.items(),
            key=lambda item: item[1],
            reverse=True
):
             print(f"{emotion}: {score:.2f}%", flush=True)

        print("Dominant emotion:", dominant_emotion, flush=True)
        print("============================================\n", flush=True)

        return jsonify({
            "success": True,
            "emotion": dominant_emotion,
            "confidence": confidence,
            "all_emotions": all_emotions,
        })

    except Exception as e:
        traceback.print_exc()

        return jsonify({
            "success": False,
            "message": str(e),
        }), 500

    
@app.route("/analyze-voice", methods=["POST"])
def analyze_voice():
    """
    Analyse ambient sound intensity from recorded audio.
    Measures average and maximum RMS energy and estimated dBFS.
    """

    try:
        if "audio" not in request.files:
            return jsonify({
                "success": False,
                "message": "No audio file received."
            }), 400

        audio_file = request.files["audio"]
        audio_bytes = audio_file.read()

        if not audio_bytes:
            return jsonify({
                "success": False,
                "message": "The audio file is empty."
            }), 400

               # Convert browser WebM audio into mono WAV using FFmpeg.
        conversion = subprocess.run(
            [
                "ffmpeg",
                "-i", "pipe:0",
                "-f", "wav",
                "-ac", "1",
                "-ar", "22050",
                "pipe:1"
            ],
            input=audio_bytes,
            capture_output=True,
            check=False
        )

        if conversion.returncode != 0:
            print(
                "FFmpeg decoding error:",
                conversion.stderr.decode(errors="replace")
            )
            raise ValueError("Could not decode the recorded audio.")
        
        # Load converted audio.
        audio, sample_rate = librosa.load(
            io.BytesIO(conversion.stdout),
            sr=22050,
            mono=True
        )

        if len(audio) < 2048:
            return jsonify({
                "success": False,
                "message": "Audio recording is too short."
            }), 400

        duration = len(audio) / sample_rate

        # Calculate RMS sound energy.
        rms_values = librosa.feature.rms(
            y=audio,
            frame_length=2048,
            hop_length=512
        )[0]

        average_energy = float(np.mean(rms_values))
        maximum_energy = float(np.max(rms_values))

        # Calculate estimated digital sound intensity.
        intensity_dbfs = float(
            20 * np.log10(max(average_energy, 1e-10))
        )

        sound_analysis = {
            "duration_seconds": round(duration, 2),
            "average_energy": round(average_energy, 5),
            "maximum_energy": round(maximum_energy, 5),
            "estimated_sound_level_dbfs": round(intensity_dbfs, 2),
            "analysis_type": "Ambient sound intensity monitoring"
        }

        print("Sound intensity analysis:", sound_analysis)

        return jsonify({
            "success": True,
            "sound_analysis": sound_analysis
        })

    except Exception as e:
        traceback.print_exc()

        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

@app.route("/analyze-fusion", methods=["POST"])
def analyze_fusion():
    """
    Combine facial emotion observations and voice acoustic features.
    This is a rule-based multimodal observation, not a clinical diagnosis.
    """
    try:
        data = request.get_json()

        if not data:
            return jsonify({
                "success": False,
                "message": "No fusion data received."
            }), 400

        facial_emotions = data.get("facial_emotions", {})
        voice_result = data.get("voice_result", {})

        if not isinstance(facial_emotions, dict) or not isinstance(voice_result, dict):
            return jsonify({
                "success": False,
                "message": "Invalid facial or voice data format."
            }), 400

        total_observations = sum(
            count for count in facial_emotions.values()
            if isinstance(count, (int, float)) and count >= 0
        )

        if total_observations == 0:
            return jsonify({
                "success": False,
                "message": "No facial emotion observations available."
            }), 400

        tension_emotions = ["sad", "angry", "fear", "disgust"]
        positive_emotions = ["happy"]

        tension_count = sum(
            facial_emotions.get(emotion, 0)
            for emotion in tension_emotions
        )

        positive_count = sum(
            facial_emotions.get(emotion, 0)
            for emotion in positive_emotions
        )

        facial_tension_ratio = round(
            (tension_count / total_observations) * 100, 2
        )

        facial_positive_ratio = round(
            (positive_count / total_observations) * 100, 2
        )

        voice_features = {
            "average_pitch_hz": voice_result.get("average_pitch_hz"),
            "pitch_variation_hz": voice_result.get("pitch_variation_hz"),
            "average_energy": voice_result.get("average_energy"),
            "average_intensity_dbfs": voice_result.get("average_intensity_dbfs"),
            "silence_ratio_percent": voice_result.get("silence_ratio_percent"),
            "pause_count": voice_result.get("pause_count")
        }

        fusion_result = {
            "facial_observations": facial_emotions,
            "total_facial_observations": total_observations,
            "facial_tension_ratio_percent": facial_tension_ratio,
            "facial_positive_ratio_percent": facial_positive_ratio,
            "voice_acoustic_features": voice_features,
            "fusion_method": "Rule-based multimodal feature integration",
            "interpretation": (
                "Facial emotion observations and voice acoustic "
                "measurements have been successfully combined."
            )
        }

        print("Multimodal fusion result:", fusion_result)

        return jsonify({
            "success": True,
            "fusion_result": fusion_result
        })

    except Exception as e:
        traceback.print_exc()

        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

# Currently authenticated student
active_student_uid = None


@app.route("/set-active-student", methods=["POST"])
def set_active_student():
    global active_student_uid

    try:
        token = request.headers.get("Authorization", "").replace("Bearer ", "")

        if not token:
            return jsonify({"success": False, "message": "Missing token"}), 401

        decoded_token = auth.verify_id_token(token)
        active_student_uid = decoded_token["uid"]

        return jsonify({
            "success": True,
            "message": "Student session activated"
        }), 200

    except Exception:
        return jsonify({"success": False, "message": "Authentication failed"}), 401



# =========================================
# STUDENT ENVIRONMENTAL PREFERENCES
# =========================================

@app.route("/environment-preferences", methods=["GET", "POST"])
def environment_preferences():
    try:
        if not active_student_uid:
            return jsonify({
                "success": False,
                "message": "No authenticated student session"
            }), 401

        preferences_ref = (
            db.collection("students")
            .document(active_student_uid)
            .collection("environment_preferences")
            .document("current")
        )

        # Retrieve saved preferences
        if request.method == "GET":
            preferences = preferences_ref.get()

            if not preferences.exists:
                return jsonify({
                    "success": True,
                    "configured": False,
                    "message": "No preferences configured yet"
                }), 200

            return jsonify({
                "success": True,
                "configured": True,
                "data": preferences.to_dict()
            }), 200

        # Save student preferences
        data = request.get_json(silent=True) or {}
        print("RECEIVED ESP32 DATA:", data)

        min_temperature = float(data["min_temperature"])
        max_temperature = float(data["max_temperature"])
        min_light = float(data["min_light"])
        max_light = float(data["max_light"])

        if min_temperature >= max_temperature:
            return jsonify({
                "success": False,
                "message": "Minimum temperature must be lower than maximum"
            }), 400

        if min_light >= max_light:
            return jsonify({
                "success": False,
                "message": "Minimum lighting must be lower than maximum"
            }), 400

        preferences = {
            "min_temperature": min_temperature,
            "max_temperature": max_temperature,
            "min_light": min_light,
            "max_light": max_light,
            "updated_at": datetime.now(timezone.utc)
        }

        preferences_ref.set(preferences)

        return jsonify({
            "success": True,
            "message": "Environmental preferences saved successfully",
            "data": preferences
        }), 200

    except (ValueError, TypeError, KeyError):
        return jsonify({
            "success": False,
            "message": "Please provide valid environmental preferences"
        }), 400

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

@app.route("/environmental-data", methods=["POST"])
def receive_environmental_data():
    try:
        if not active_student_uid:
            return jsonify({
                "success": False,
                "message": "No authenticated student session"
            }), 401

        data = request.get_json(silent=True)
        print("RECEIVED ESP32 DATA:", data)

        temperature = float(data["temperature"])
        humidity = float(data["humidity"])
        light_intensity = float(data["light_intensity"])

        reading = {
            "temperature": temperature,
            "humidity": humidity,
            "light_intensity": light_intensity,
            "timestamp": datetime.now(timezone.utc)
        }

        db.collection("students") \
          .document(active_student_uid) \
          .collection("environmental_readings") \
          .add(reading)

        print("Environmental data saved to Firestore:", reading)

        return jsonify({
            "success": True,
            "message": "Environmental data saved successfully"
        }), 200

    except (ValueError, TypeError, KeyError):
        return jsonify({
            "success": False,
            "message": "Invalid or missing sensor values"
        }), 400

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

@app.route("/get-environmental-data", methods=["GET"])
def get_environmental_data():
    try:
        if not active_student_uid:
            return jsonify({
                "success": False,
                "message": "No authenticated student session"
            }), 401

        readings = (
            db.collection("students")
            .document(active_student_uid)
            .collection("environmental_readings")
            .order_by("timestamp", direction=firestore.Query.DESCENDING)
            .limit(1)
            .stream()
        )

        latest_reading = None

        for doc in readings:
            latest_reading = doc.to_dict()
            break

        if latest_reading is None:
            return jsonify({
                "success": False,
                "message": "No environmental readings found"
            }), 404

        latest_reading["timestamp"] = (
            latest_reading["timestamp"].isoformat()
        )

        return jsonify({
            "success": True,
            "data": latest_reading
        }), 200

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


if __name__ == "__main__":
    print("Starting SageSpace AI backend...")
    app.run(host="0.0.0.0", port=5001, debug=True, use_reloader=False)
