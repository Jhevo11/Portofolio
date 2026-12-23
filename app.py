
from datetime import datetime, timezone
import json
import re
import html
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from flask import Flask, jsonify, render_template, request


# ==========================================
# CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

MESSAGES_FILE = DATA_DIR / "messages.json"
PROJECTS_FILE = DATA_DIR / "projects.json"

TRANSLATION_CACHE = {}
MAX_CACHE_SIZE = 2000
    
app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 32 * 1024
app.config["TEMPLATES_AUTO_RELOAD"] = True


# ==========================================
# JSON HELPERS
# ==========================================

def read_json(path: Path, fallback):
    try:
        with path.open("r", encoding="utf-8") as file:
            return json.load(file)
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return fallback


def write_json(path: Path, value):
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    temporary_path = path.with_suffix(
        path.suffix + ".tmp"
    )

    with temporary_path.open("w", encoding="utf-8") as file:
        json.dump(
            value,
            file,
            ensure_ascii=False,
            indent=2
        )

    temporary_path.replace(path)


# ==========================================
# MAIN PAGE
# ==========================================

@app.get("/")
def home():
    return render_template("index.html")


# ==========================================
# TRANSLATION HELPERS
# ==========================================

def split_translation_text(text, max_bytes=450):
    """Split text into API-safe chunks."""

    words = text.split()
    chunks = []
    current = ""

    for word in words:
        candidate = f"{current} {word}".strip()

        if len(candidate.encode("utf-8")) <= max_bytes:
            current = candidate
            continue

        if current:
            chunks.append(current)

        current = ""

        piece = ""

        for character in word:
            if len(
                (piece + character).encode("utf-8")
            ) > max_bytes:

                if piece:
                    chunks.append(piece)

                piece = character

            else:
                piece += character

        current = piece

    if current:
        chunks.append(current)

    return chunks


def translate_chunk(text, source, target):
    """Translate one chunk using Google Translate."""

    cache_key = (source, target, text)

    if cache_key in TRANSLATION_CACHE:
        return TRANSLATION_CACHE[cache_key]

    params = urllib.parse.urlencode({
        "client": "gtx",
        "sl": source,
        "tl": target,
        "dt": "t",
        "q": text
    })

    url = (
        "https://translate.googleapis.com/"
        "translate_a/single?"
        + params
    )

    api_request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0",
            "Accept": "application/json"
        }
    )

    with urllib.request.urlopen(
        api_request,
        timeout=20
    ) as response:

        payload = json.loads(
            response.read().decode("utf-8")
        )

    if not isinstance(payload, list) or not payload:
        raise RuntimeError(
            "Invalid Google Translate response."
        )

    translated_parts = []

    for segment in payload[0]:

        if (
            isinstance(segment, list)
            and segment
            and isinstance(segment[0], str)
        ):
            translated_parts.append(segment[0])

    result = "".join(translated_parts).strip()

    if not result:
        raise RuntimeError(
            "Google Translate returned empty text."
        )

    if len(TRANSLATION_CACHE) >= MAX_CACHE_SIZE:
        TRANSLATION_CACHE.clear()

    TRANSLATION_CACHE[cache_key] = result

    return result


def translate_with_google(text, source, target):
    """Translate complete text in smaller chunks."""

    chunks = split_translation_text(text)

    translated_chunks = []

    for chunk in chunks:
        translated = translate_chunk(
            chunk,
            source,
            target
        )

        translated_chunks.append(translated)

    return " ".join(translated_chunks)


# ==========================================
# TRANSLATION API
# ==========================================

@app.post("/api/translate")
def translate_text():

    payload = request.get_json(silent=True)

    if not isinstance(payload, dict):
        return jsonify(
            success=False,
            message="Format permintaan tidak valid."
        ), 400

    text = str(
        payload.get("text", "")
    ).strip()

    source = str(
        payload.get("source", "id")
    ).lower()

    target = str(
        payload.get("target", "en")
    ).lower()

    if not text:
        return jsonify(
            success=False,
            message="Teks yang akan diterjemahkan kosong."
        ), 400

    if len(text) > 4000:
        return jsonify(
            success=False,
            message="Teks terlalu panjang."
        ), 400

    if (
        source not in {"id", "en"}
        or target not in {"id", "en"}
    ):
        return jsonify(
            success=False,
            message="Pasangan bahasa tidak didukung."
        ), 400

    if source == target:
        return jsonify(
            success=True,
            translatedText=text
        )

    try:
        translated = translate_with_google(
            text,
            source,
            target
        )

        return jsonify(
            success=True,
            translatedText=translated
        )

    except (
        urllib.error.URLError,
        urllib.error.HTTPError,
        TimeoutError,
        json.JSONDecodeError,
        UnicodeDecodeError,
        RuntimeError
    ) as error:

        app.logger.exception(
            "Google Translate error: %s",
            error
        )

        return jsonify(
            success=False,
            message=(
                "Google Translate sedang tidak tersedia. "
                "Silakan coba lagi."
            )
        ), 502


# ==========================================
# CONTACT API
# ==========================================

@app.post("/api/contact")
def create_contact():

    payload = request.get_json(silent=True)

    if not isinstance(payload, dict):
        payload = request.form

    name = str(
        payload.get("name", "")
    ).strip()

    email = str(
        payload.get("email", "")
    ).strip()

    subject = str(
        payload.get("subject", "")
    ).strip()

    message = str(
        payload.get("message", "")
    ).strip()

    if not all((name, email, subject, message)):
        return jsonify(
            success=False,
            message="Semua field wajib diisi."
        ), 400

    if (
        len(name) > 100
        or len(subject) > 150
        or len(message) > 5000
    ):
        return jsonify(
            success=False,
            message="Ada input yang melebihi batas karakter."
        ), 400

    if (
        len(email) > 254
        or not re.fullmatch(
            r"[^\s@]+@[^\s@]+\.[^\s@]+",
            email
        )
    ):
        return jsonify(
            success=False,
            message="Format email tidak valid."
        ), 400

    messages = read_json(
        MESSAGES_FILE,
        []
    )

    if not isinstance(messages, list):
        messages = []

    messages.append({
        "name": name,
        "email": email,
        "subject": subject,
        "message": message,
        "created_at": datetime.now(
            timezone.utc
        ).isoformat()
    })

    write_json(
        MESSAGES_FILE,
        messages
    )

    return jsonify(
        success=True,
        message="Pesan berhasil dikirim. Terima kasih!"
    )


# ==========================================
# STATISTICS API
# ==========================================

@app.get("/api/stats")
def get_stats():

    messages = read_json(
        MESSAGES_FILE,
        []
    )

    projects = read_json(
        PROJECTS_FILE,
        []
    )

    return jsonify(
        projects=(
            len(projects)
            if isinstance(projects, list)
            else 0
        ),
        messages=(
            len(messages)
            if isinstance(messages, list)
            else 0
        )
    )


# ==========================================
# RUN SERVER
# ==========================================

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
