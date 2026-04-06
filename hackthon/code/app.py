from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from datetime import datetime, timedelta
import uuid, jwt, hashlib
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps

app = Flask(__name__)
CORS(app)

app.config['SECRET_KEY'] = 'secret123'

client = MongoClient("mongodb://127.0.0.1:27017/")
db = client["campus_health"]

users = db["users"]
moods = db["moods"]
chat = db["chat"]
appointments = db["appointments"]
emergency = db["emergency"]

# ---------- AUTH ----------

def token_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization")

        if not token:
            return jsonify({"msg": "Token missing"}), 401

        try:
            token = token.split(" ")[1]
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=["HS256"])
            user = users.find_one({"_id": data["id"]})
        except:
            return jsonify({"msg": "Invalid token"}), 401

        return f(user, *args, **kwargs)
    return wrapper

# ---------- REGISTER ----------

@app.route("/register", methods=["POST"])
def register():
    data = request.json

    if users.find_one({"email": data["email"]}):
        return jsonify({"msg": "User exists"})

    uid = str(uuid.uuid4())

    users.insert_one({
        "_id": uid,
        "email": data["email"],
        "password": generate_password_hash(data["password"]),
        "role": data.get("role", "student"),  # Default to student if not provided
        "anon": hashlib.sha256(uid.encode()).hexdigest()[:10]
    })

    return jsonify({"msg": "Registered successfully"})

# ---------- LOGIN ----------

@app.route("/login", methods=["POST"])
def login():
    data = request.json
    user = users.find_one({"email": data["email"]})

    if user and check_password_hash(user["password"], data["password"]):
        token = jwt.encode({
            "id": user["_id"],
            "exp": datetime.utcnow() + timedelta(hours=24)
        }, app.config['SECRET_KEY'], algorithm="HS256")

        return jsonify({"token": token})

    return jsonify({"msg": "Invalid credentials"}), 401

# ---------- CHECKIN (Pulse Based) ----------

@app.route("/checkin", methods=["POST"])
@token_required
def checkin(user):
    data = request.json
    pulse = int(data["pulse"])

    if pulse < 60:
        mood = "Low Energy 😴"
        risk = "low"
    elif pulse <= 80:
        mood = "Normal 🙂"
        risk = "low"
    elif pulse <= 100:
        mood = "Slight Stress 😐"
        risk = "moderate"
    elif pulse <= 120:
        mood = "High Stress 😟"
        risk = "high"
    else:
        mood = "Critical 😨"
        risk = "critical"

    moods.insert_one({
        "user": user["_id"],
        "pulse": pulse,
        "mood": mood,
        "risk": risk,
        "time": datetime.utcnow()
    })

    return jsonify({"pulse": pulse, "mood": mood, "risk": risk})

# ---------- PANIC ----------

@app.route("/panic", methods=["POST"])
@token_required
def panic(user):
    emergency.insert_one({
        "user": user["_id"],
        "time": datetime.utcnow()
    })
    return jsonify({"msg": "Emergency alert sent"})

# ---------- CHAT ----------

@app.route("/chat", methods=["POST"])
@token_required
def send_chat(user):
    chat.insert_one({
        "message": request.json["message"],
        "time": datetime.utcnow()
    })
    return jsonify({"msg": "Message sent"})

@app.route("/chat", methods=["GET"])
@token_required
def get_chat(user):
    data = list(chat.find().sort("time", -1).limit(20))
    for d in data:
        d["_id"] = str(d["_id"])
    return jsonify(data)

# ---------- APPOINTMENT ----------

@app.route("/appointment", methods=["POST"])
@token_required
def book(user):
    appointments.insert_one({
        "user": user["_id"],
        "time": datetime.utcnow()
    })
    return jsonify({"msg": "Appointment booked"})

# ---------- SAFE SPACES ----------

@app.route("/safe-spaces", methods=["GET"])
@token_required
def safe_spaces(user):
    return jsonify([
        {"name": "Library Quiet Room"},
        {"name": "Meditation Hall"},
        {"name": "Campus Garden"}
    ])

# ---------- COUNSELOR DASHBOARD ----------

@app.route("/counselor/high-risk", methods=["GET"])
@token_required
def high_risk(user):
    if user.get("role") != "counselor":
        return jsonify({"msg": "Access denied"}), 403
    data = list(moods.find({"risk": {"$in": ["high", "critical"]}}).sort("time", -1).limit(20))
    for d in data:
        d["_id"] = str(d["_id"])
    return jsonify(data)

@app.route("/counselor/emergencies", methods=["GET"])
@token_required
def emergencies(user):
    if user.get("role") != "counselor":
        return jsonify({"msg": "Access denied"}), 403
    data = list(emergency.find().sort("time", -1).limit(20))
    for d in data:
        d["_id"] = str(d["_id"])
    return jsonify(data)

@app.route("/counselor/all-moods", methods=["GET"])
@token_required
def all_moods(user):
    if user.get("role") != "counselor":
        return jsonify({"msg": "Access denied"}), 403
    data = list(moods.find().sort("time", -1).limit(30))
    for d in data:
        d["_id"] = str(d["_id"])
    return jsonify(data)

@app.route("/me", methods=["GET"])
@token_required
def me(user):
    return jsonify({"email": user["email"], "role": user["role"]})

if __name__ == "__main__":
    app.run(debug=True)