from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import shutil, json

from models.whisper_model import transcribe
from services.field_detector import detect_field
from services.option_matcher import match_option

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

with open("form_schema.json") as f:
    form = json.load(f)

responses = {}

@app.post("/voice")
async def voice_response(file: UploadFile = File(...)):


    audio_path = "temp.wav"
    with open(audio_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    text = transcribe(audio_path)

    field = detect_field(text, form["fields"])

    if field["type"] == "text":
        responses[field["id"]] = text

    else:
        matched = match_option(text, field["options"])
        responses[field["id"]] = matched

    return {
        "transcription": text,
        "detected_field": field["id"],
        "stored_data": responses
    }
