#add ENV variable to connect with MONGODB!
import os
import re
import sys
import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo import MongoClient, DESCENDING


# Połączenie z MongoDB z automatycznym trybem lokalnym (fallback do mongomock)
try:
    client = MongoClient(
        os.getenv("MONGO_URL", "mongodb://localhost:27017"),
        serverSelectionTimeoutMS=1500,
        tz_aware=True,
    )
    client.admin.command("ping")
    print("Połączono z MongoDB.")
except Exception:
    import mongomock
    print("Brak lokalnego MongoDB - używam bazy tymczasowej w RAM (mongomock).")
    client = mongomock.MongoClient(tz_aware=True)

db = client[os.getenv("MONGO_DB", "sentineliot")]
devices = db["devices"]
readings = db["readings"]

app = FastAPI(title="SentinelIoT", version="1.0")

origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:3000,http://127.0.0.1:3000",
).split(",")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])


# Dane, które przyjmuje API.
Kind = Literal["temperature", "humidity", "multi_sensor"]
Status = Literal["online", "offline", "warning"]


class NewDevice(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    location: str = Field(min_length=1, max_length=100)
    kind: Kind = "temperature"
    status: Status = "online"


class EditDevice(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    location: str | None = Field(default=None, min_length=1, max_length=100)
    kind: Kind | None = None
    status: Status | None = None


class NewReading(BaseModel):
    temperature_c: float | None = Field(default=None, ge=-40, le=125)
    humidity_pct: float | None = Field(default=None, ge=0, le=100)


# W MongoDB identyfikator jest w polu _id, w API pokazujemy go jako id.
def as_json(document):
    document["id"] = document.pop("_id")
    return document


def find_device(device_id):
    device = devices.find_one({"_id": device_id})
    if device is None:
        raise HTTPException(status_code=404, detail="Device not found")
    return device


@app.get("/api/health")
def health():
    try:
        db.command("ping")
        return {"status": "ok"}
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")


# --- Urządzenia ---
@app.get("/api/devices")
def get_devices(status: Status | None = None, kind: Kind | None = None, search: str | None = None):
    filters = {}
    if status:
        filters["status"] = status
    if kind:
        filters["kind"] = kind
    if search:
        filters["$or"] = [
            {"name": {"$regex": re.escape(search[:100]), "$options": "i"}},
            {"location": {"$regex": re.escape(search[:100]), "$options": "i"}},
        ]
    return [as_json(d) for d in devices.find(filters).sort("name", 1)]


@app.get("/api/devices/{device_id}")
def get_device(device_id: str):
    return as_json(find_device(device_id))


@app.post("/api/devices", status_code=201)
def add_device(data: NewDevice):
    device = data.model_dump()
    device["_id"] = "sensor-" + uuid.uuid4().hex[:12]
    device["created_at"] = datetime.now(timezone.utc)
    devices.insert_one(device)
    return as_json(device)


@app.patch("/api/devices/{device_id}")
def edit_device(device_id: str, data: EditDevice):
    find_device(device_id)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if changes:
        devices.update_one({"_id": device_id}, {"$set": changes})
    return as_json(find_device(device_id))


@app.delete("/api/devices/{device_id}", status_code=204)
def remove_device(device_id: str):
    find_device(device_id)
    devices.delete_one({"_id": device_id})
    readings.delete_many({"device_id": device_id})


# --- Pomiary ---
@app.get("/api/telemetry")
def get_telemetry(device_id: str | None = None, limit: int = Query(50, ge=1, le=500)):
    filters = {"device_id": device_id} if device_id else {}
    newest = list(readings.find(filters).sort("recorded_at", DESCENDING).limit(limit))
    return [as_json(r) for r in reversed(newest)]


@app.get("/api/devices/{device_id}/telemetry")
def device_telemetry(device_id: str, limit: int = Query(50, ge=1, le=500)):
    find_device(device_id)
    return get_telemetry(device_id, limit)


@app.post("/api/devices/{device_id}/telemetry", status_code=201)
def add_telemetry(device_id: str, data: NewReading):
    device = find_device(device_id)
    if data.temperature_c is None and data.humidity_pct is None:
        raise HTTPException(status_code=422, detail="Provide at least one measurement")
    if device["kind"] == "temperature" and data.humidity_pct is not None:
        raise HTTPException(status_code=422, detail="This device only measures temperature")
    if device["kind"] == "humidity" and data.temperature_c is not None:
        raise HTTPException(status_code=422, detail="This device only measures humidity")

    reading = {
        "_id": str(uuid.uuid4()),
        "device_id": device_id,
        **data.model_dump(),
        "recorded_at": datetime.now(timezone.utc),
    }
    readings.insert_one(reading)
    return as_json(reading)


# --- Dashboard ---
@app.get("/api/dashboard/summary")
def dashboard():
    all_devices = list(devices.find())
    latest = []
    for device in all_devices:
        reading = readings.find_one({"device_id": device["_id"]}, sort=[("recorded_at", -1)])
        if reading:
            latest.append(as_json(reading))
    latest.sort(key=lambda r: r["recorded_at"], reverse=True)

    return {
        "total_devices": len(all_devices),
        "online_devices": sum(d["status"] == "online" for d in all_devices),
        "offline_devices": sum(d["status"] == "offline" for d in all_devices),
        "warning_devices": sum(d["status"] == "warning" for d in all_devices),
        "total_readings": readings.count_documents({}),
        "latest_readings": latest,
    }


# Jednorazowe dane do pokazania projektu: python main.py --seed
def seed_demo():
    if devices.count_documents({}) > 0:
        print("Devices already exist; skipping demo data.")
        return

    now = datetime.now(timezone.utc)
    examples = [
        ("sensor-temp-01", "Temperature Sensor 01", "temperature", "Server room", "online"),
        ("sensor-hum-01", "Humidity Sensor 01", "humidity", "Warehouse", "offline"),
        ("sensor-multi-01", "Multi Sensor 01", "multi_sensor", "Office", "online"),
        ("sensor-multi-02", "Multi Sensor 02", "multi_sensor", "Laboratory", "warning"),
    ]
    for device_id, name, kind, location, status in examples:
        devices.insert_one({
            "_id": device_id, "name": name, "kind": kind, "location": location,
            "status": status, "created_at": now,
        })

    for i in range(54):
        device_id, _, kind, _, _ = examples[i % 4]
        reading = {
            "_id": str(uuid.uuid4()),
            "device_id": device_id,
            "temperature_c": round(21 + (i % 9) * 0.4, 1) if kind != "humidity" else None,
            "humidity_pct": 40 + (i % 13) if kind != "temperature" else None,
            "recorded_at": now - timedelta(minutes=(54 - i) * 5),
        }
        readings.insert_one(reading)
    print("Added 4 devices and 54 readings.")


if __name__ == "__main__":
    seed_demo()
    if "--seed" not in sys.argv:
        import uvicorn
        uvicorn.run(app, host="0.0.0.0", port=8000)
