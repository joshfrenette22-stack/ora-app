#!/usr/bin/env python3
"""A small voice server for Prayer Warrior: the Kokoro speech model behind the
OpenAI speech API (POST /v1/audio/speech), which src/lib/kokoro.ts calls.

Setup, on the computer that will make the audio:
    pip install kokoro-onnx soundfile
    curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
    curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
    KOKORO_TTS_KEY=<a long random word> python3 kokoro-server.py

It needs ffmpeg on the PATH to make MP3s. Give the app this server's public
address as KOKORO_TTS_URL and the same KOKORO_TTS_KEY.
"""
import json, os, re, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.environ.get("KOKORO_MODEL", os.path.join(HERE, "kokoro-v1.0.onnx"))
VOICES = os.environ.get("KOKORO_VOICES", os.path.join(HERE, "voices-v1.0.bin"))
KEY = os.environ.get("KOKORO_TTS_KEY", "")
PORT = int(os.environ.get("PORT", "8880"))
PAUSE = {".": 0.55, "!": 0.55, "?": 0.55, ":": 0.4, ";": 0.4, "\n": 0.7}

kokoro = Kokoro(MODEL, VOICES)
one_at_a_time = threading.Lock()


def phrases(text):
    """Sentences, each with the silence that follows it: the model reads best a sentence at a time."""
    for part in re.findall(r"[^.!?:;\n]+[.!?:;\n]*\s*", text):
        words = part.strip()
        if re.search(r"\w", words):
            yield words, PAUSE.get(words[-1], 0.25) + (0.3 if part.endswith("\n") else 0)


def speak(text, voice, speed):
    rate, sound = 24000, []
    for words, rest in phrases(text):
        with one_at_a_time:
            samples, rate = kokoro.create(words, voice=voice, speed=speed, lang="en-gb" if voice.startswith("b") else "en-us")
        loud = np.where(np.abs(samples) > 0.01)[0]
        if len(loud):
            samples = samples[max(0, loud[0] - 600): loud[-1] + 1800]
        sound += [samples, np.zeros(int(rest * rate), dtype=samples.dtype)]
    pcm = (np.clip(np.concatenate(sound), -1, 1) * 32767).astype("<i2").tobytes()
    made = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "pipe:0",
         "-b:a", "64k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "pipe:1"],
        input=pcm, capture_output=True, check=True)
    return made.stdout


class Handler(BaseHTTPRequestHandler):
    def answer(self, status, body, kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.answer(200, b'{"ok":true}')

    def do_POST(self):
        if self.path.rstrip("/") != "/v1/audio/speech":
            return self.answer(404, b'{"error":"not found"}')
        if KEY and self.headers.get("Authorization") != f"Bearer {KEY}":
            return self.answer(401, b'{"error":"wrong key"}')
        try:
            ask = json.loads(self.rfile.read(int(self.headers.get("Content-Length", "0"))))
            text, voice = str(ask["input"]), str(ask.get("voice", "am_michael"))
            if voice not in kokoro.get_voices():
                return self.answer(400, b'{"error":"no such voice"}')
            speed = min(2.0, max(0.5, float(ask.get("speed", 1))))
            self.answer(200, speak(text, voice, speed), "audio/mpeg")
        except Exception as err:  # the app then has its stand-in voice read the clip
            self.answer(500, json.dumps({"error": str(err)}).encode())


if __name__ == "__main__":
    print(f"Kokoro voice server on port {PORT}" + ("" if KEY else " (no KOKORO_TTS_KEY set: anyone who can reach it can use it)"))
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
