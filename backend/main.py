import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional, TypedDict

import httpx
import jwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).resolve().parent / ".env")

DB_PATH = Path(__file__).resolve().parent / "shamba_hai.db"
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
_RAW_JWT_SECRET = os.getenv("JWT_SECRET", "").strip()
JWT_SECRET = _RAW_JWT_SECRET if len(_RAW_JWT_SECRET) >= 16 else secrets.token_hex(32)
JWT_ALGORITHM = "HS256"
JWT_TTL_HOURS = 24


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                identifier TEXT NOT NULL UNIQUE,
                region TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS plots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                crop_type TEXT NOT NULL,
                soil_type TEXT NOT NULL,
                acreage REAL NOT NULL,
                region TEXT NOT NULL,
                planting_date TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS observations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                plot_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                recorded_at TEXT NOT NULL,
                growth_stage TEXT NOT NULL,
                soil_moisture_pct REAL NOT NULL,
                rainfall_mm REAL NOT NULL,
                input_applied TEXT NOT NULL,
                notes TEXT NOT NULL,
                latitude REAL,
                longitude REAL,
                image_sha256 TEXT NOT NULL,
                prev_hash TEXT NOT NULL,
                record_hash TEXT NOT NULL,
                attestation_sig TEXT NOT NULL,
                FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS advisories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                plot_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                anchored_hash TEXT NOT NULL,
                health_status TEXT NOT NULL,
                summary TEXT NOT NULL,
                irrigation_guidance TEXT NOT NULL,
                soil_nutrition TEXT NOT NULL,
                pest_watch TEXT NOT NULL,
                action_plan_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 200_000)
    return f"{salt}:{derived.hex()}"


def verify_password(password: str, stored: str) -> bool:
    parts = stored.split(":")
    if len(parts) != 2:
        return False
    salt, expected_hex = parts
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 200_000)
    return hmac.compare_digest(derived.hex(), expected_hex)


def create_access_token(user_id: int, identifier: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "identifier": identifier,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_TTL_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def canonical_observation_payload(
    plot_id: int,
    user_id: int,
    recorded_at: str,
    growth_stage: string_or_str,
    soil_moisture_pct: float,
    rainfall_mm: float,
    input_applied: str,
    notes: str,
    latitude: Optional[float],
    longitude: Optional[float],
    image_sha256: str,
) -> str:
    payload = {
        "plot_id": plot_id,
        "user_id": user_id,
        "recorded_at": recorded_at,
        "growth_stage": growth_stage,
        "soil_moisture_pct": float(soil_moisture_pct),
        "rainfall_mm": float(rainfall_mm),
        "input_applied": input_applied,
        "notes": notes,
        "latitude": None if latitude is None else float(latitude),
        "longitude": None if longitude is None else float(longitude),
        "image_sha256": image_sha256,
    }
    return json.dumps(payload, separators=(",", ":"))


string_or_str = str


def compute_record_hash(prev_hash: str, canonical_json: str) -> str:
    return hashlib.sha256(f"{prev_hash}|{canonical_json}".encode("utf-8")).hexdigest()


def compute_attestation_sig(record_hash: str, user_id: int, plot_id: int) -> str:
    return hmac.new(
        JWT_SECRET.encode("utf-8"),
        f"{record_hash}|{user_id}|{plot_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    identifier: str = Field(min_length=3, max_length=120)
    region: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class CreatePlotRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    crop_type: str = Field(min_length=1, max_length=80)
    soil_type: str = Field(min_length=1, max_length=80)
    acreage: float = Field(gt=0, le=10000)
    region: str = Field(min_length=1, max_length=120)
    planting_date: str = Field(min_length=4, max_length=40)


class CreateObservationRequest(BaseModel):
    growth_stage: str = Field(min_length=1, max_length=80)
    soil_moisture_pct: float = Field(ge=0, le=100)
    rainfall_mm: float = Field(ge=0, le=2000)
    input_applied: str = Field(min_length=1, max_length=240)
    notes: str = Field(min_length=1, max_length=2000)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    image_base64: str = Field(default="")


class AdvisoryRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1200)
    image_base64: Optional[str] = None
    image_mime: Optional[str] = None


def require_auth(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    token = authorization[7:].strip()
    try:
        decoded = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
        ) from exc

    user_id = decoded.get("sub")
    if not isinstance(user_id, int):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject.")

    with get_db() as conn:
        row = conn.execute(
            "SELECT id, full_name, identifier, region FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")
    return dict(row)


class AgronomyGraphState(TypedDict):
    plot_id: int
    user_id: int
    question: str
    image_base64: Optional[str]
    image_mime: Optional[str]
    plot_context: dict[str, Any]
    recent_observations: list[dict[str, Any]]
    head_hash: str
    advisory_output: dict[str, Any]
    saved_advisory: dict[str, Any]


def node_load_plot_context(state: AgronomyGraphState) -> dict[str, Any]:
    with get_db() as conn:
        plot = conn.execute(
            "SELECT * FROM plots WHERE id = ? AND user_id = ?",
            (state["plot_id"], state["user_id"]),
        ).fetchone()
        if plot is None:
            raise HTTPException(status_code=404, detail="Plot not found.")
        obs_rows = conn.execute(
            "SELECT * FROM observations WHERE plot_id = ? AND user_id = ? ORDER BY id DESC LIMIT 5",
            (state["plot_id"], state["user_id"]),
        ).fetchall()

    observations = [dict(r) for r in obs_rows]
    head_hash = observations[0]["record_hash"] if observations else ("0" * 64)
    return {
        "plot_context": dict(plot),
        "recent_observations": observations,
        "head_hash": head_hash,
    }


def node_run_agronomy_llm(state: AgronomyGraphState) -> dict[str, Any]:
    if not LLM_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="LLM_API_KEY is not configured in backend/.env.",
        )

    plot = state["plot_context"]
    obs_summary = [
        {
            "recorded_at": o["recorded_at"],
            "growth_stage": o["growth_stage"],
            "soil_moisture_pct": o["soil_moisture_pct"],
            "rainfall_mm": o["rainfall_mm"],
            "input_applied": o["input_applied"],
            "notes": o["notes"],
        }
        for o in state["recent_observations"]
    ]

    prompt_text = (
        f"Plot Name: {plot['name']}\n"
        f"Crop Type: {plot['crop_type']}\n"
        f"Soil Type: {plot['soil_type']}\n"
        f"Acreage: {plot['acreage']} acres\n"
        f"Region: {plot['region']}\n"
        f"Planting Date: {plot['planting_date']}\n"
        f"Recent Verified Observations: {json.dumps(obs_summary)}\n"
        f"Farmer Question: {state['question']}\n"
        "Return strict JSON with keys: health_status (Optimal|Watch|Action Needed), "
        "summary, irrigation_guidance, soil_nutrition, pest_watch, action_plan (array of 3-5 strings)."
    )

    parts: list[dict[str, Any]] = [{"text": prompt_text}]
    if state.get("image_base64") and state.get("image_mime") in {"image/jpeg", "image/png", "image/webp"}:
        raw_b64 = state["image_base64"] or ""
        clean_b64 = raw_b64.split(",", 1)[1] if "," in raw_b64 else raw_b64
        parts.append({"inlineData": {"mimeType": state["image_mime"], "data": clean_b64}})

    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.5-flash:generateContent?key={LLM_API_KEY}"
    )
    payload = {
        "systemInstruction": {
            "parts": [
                {
                    "text": (
                        "You are an expert East African field agronomist for Shamba-Hai. "
                        "Provide concise, grounded agronomic guidance based strictly on the plot data."
                    )
                }
            ]
        },
        "contents": [{"parts": parts}],
        "generationConfig": {"responseMimeType": "application/json"},
    }

    with httpx.Client(timeout=45.0) as client:
        resp = client.post(endpoint, json=payload)
        if resp.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Upstream LLM request failed ({resp.status_code}).",
            )
        data = resp.json()

    text = data["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)
    return {"advisory_output": parsed}


def node_persist_sealed_advisory(state: AgronomyGraphState) -> dict[str, Any]:
    out = state["advisory_output"]
    allowed = {"Optimal", "Watch", "Action Needed"}
    health_status = out.get("health_status") if out.get("health_status") in allowed else "Watch"
    action_plan = out.get("action_plan") if isinstance(out.get("action_plan"), list) else []
    created_at = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO advisories
              (plot_id, user_id, anchored_hash, health_status, summary, irrigation_guidance, soil_nutrition, pest_watch, action_plan_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                state["plot_id"],
                state["user_id"],
                state["head_hash"],
                health_status,
                str(out.get("summary", "")),
                str(out.get("irrigation_guidance", "")),
                str(out.get("soil_nutrition", "")),
                str(out.get("pest_watch", "")),
                json.dumps(action_plan[:6]),
                created_at,
            ),
        )
        row = conn.execute("SELECT * FROM advisories WHERE id = ?", (cur.lastrowid,)).fetchone()

    saved = dict(row)
    saved["action_plan"] = action_plan[:6]
    return {"saved_advisory": saved}


graph_builder = StateGraph(AgronomyGraphState)
graph_builder.add_node("load_plot_context", node_load_plot_context)
graph_builder.add_node("run_agronomy_llm", node_run_agronomy_llm)
graph_builder.add_node("persist_sealed_advisory", node_persist_sealed_advisory)
graph_builder.add_edge(START, "load_plot_context")
graph_builder.add_edge("load_plot_context", "run_agronomy_llm")
graph_builder.add_edge("run_agronomy_llm", "persist_sealed_advisory")
graph_builder.add_edge("persist_sealed_advisory", END)
agronomy_graph = graph_builder.compile()

init_db()

app = FastAPI(title="Shamba-Hai API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "shamba-hai",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/auth/register", status_code=201)
def register(req: RegisterRequest) -> dict[str, Any]:
    clean_id = req.identifier.strip().lower()
    created_at = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM users WHERE identifier = ?", (clean_id,)).fetchone()
        if existing is not None:
            raise HTTPException(status_code=409, detail="An account with this identifier already exists.")
        cur = conn.execute(
            "INSERT INTO users (full_name, identifier, region, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
            (req.full_name.strip(), clean_id, req.region.strip(), hash_password(req.password), created_at),
        )
        user_id = int(cur.lastrowid)

    token = create_access_token(user_id, clean_id)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "full_name": req.full_name.strip(),
            "identifier": clean_id,
            "region": req.region.strip(),
        },
    }


@app.post("/api/auth/login")
def login(req: LoginRequest) -> dict[str, Any]:
    clean_id = req.identifier.strip().lower()
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, full_name, identifier, region, password_hash FROM users WHERE identifier = ?",
            (clean_id,),
        ).fetchone()
    if row is None or not verify_password(req.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    token = create_access_token(int(row["id"]), row["identifier"])
    return {
        "token": token,
        "user": {
            "id": row["id"],
            "full_name": row["full_name"],
            "identifier": row["identifier"],
            "region": row["region"],
        },
    }


@app.get("/api/auth/me")
def me(user: dict[str, Any] = Depends(require_auth)) -> dict[str, Any]:
    return {"user": user}


@app.get("/api/plots")
def list_plots(user: dict[str, Any] = Depends(require_auth)) -> dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT p.*,
              (SELECT COUNT(*) FROM observations o WHERE o.plot_id = p.id) AS observation_count,
              (SELECT o.record_hash FROM observations o WHERE o.plot_id = p.id ORDER BY o.id DESC LIMIT 1) AS head_hash,
              (SELECT o.recorded_at FROM observations o WHERE o.plot_id = p.id ORDER BY o.id DESC LIMIT 1) AS last_observed_at
            FROM plots p
            WHERE p.user_id = ?
            ORDER BY p.id DESC
            """,
            (user["id"],),
        ).fetchall()
    return {"plots": [dict(r) for r in rows]}


@app.post("/api/plots", status_code=201)
def create_plot(req: CreatePlotRequest, user: dict[str, Any] = Depends(require_auth)) -> dict[str, Any]:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO plots (user_id, name, crop_type, soil_type, acreage, region, planting_date, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user["id"],
                req.name.strip(),
                req.crop_type.strip(),
                req.soil_type.strip(),
                req.acreage,
                req.region.strip(),
                req.planting_date.strip(),
                created_at,
            ),
        )
        row = conn.execute("SELECT * FROM plots WHERE id = ?", (cur.lastrowid,)).fetchone()
    plot = dict(row)
    plot["observation_count"] = 0
    plot["head_hash"] = None
    plot["last_observed_at"] = None
    return {"plot": plot}


@app.get("/api/plots/{plot_id}/observations")
def list_observations(plot_id: int, user: dict[str, Any] = Depends(require_auth)) -> dict[str, Any]:
    with get_db() as conn:
        plot = conn.execute(
            "SELECT id FROM plots WHERE id = ? AND user_id = ?",
            (plot_id, user["id"]),
        ).fetchone()
        if plot is None:
            raise HTTPException(status_code=404, detail="Plot not found.")
        rows = conn.execute(
            "SELECT * FROM observations WHERE plot_id = ? AND user_id = ? ORDER BY id DESC",
            (plot_id, user["id"]),
        ).fetchall()
    return {"observations": [dict(r) for r in rows]}


@app.post("/api/plots/{plot_id}/observations", status_code=201)
def create_observation(
    plot_id: int,
    req: CreateObservationRequest,
    user: dict[str, Any] = Depends(require_auth),
) -> dict[str, Any]:
    with get_db() as conn:
        plot = conn.execute(
            "SELECT id FROM plots WHERE id = ? AND user_id = ?",
            (plot_id, user["id"]),
        ).fetchone()
        if plot is None:
            raise HTTPException(status_code=404, detail="Plot not found.")

        latest = conn.execute(
            "SELECT record_hash FROM observations WHERE plot_id = ? ORDER BY id DESC LIMIT 1",
            (plot_id,),
        ).fetchone()

        prev_hash = latest["record_hash"] if latest else ("0" * 64)
        recorded_at = datetime.now(timezone.utc).isoformat()
        image_sha256 = (
            hashlib.sha256(req.image_base64.encode("utf-8")).hexdigest()
            if req.image_base64.strip()
            else "none"
        )

        canonical = canonical_observation_payload(
            plot_id=plot_id,
            user_id=user["id"],
            recorded_at=recorded_at,
            growth_stage=req.growth_stage.strip(),
            soil_moisture_pct=req.soil_moisture_pct,
            rainfall_mm=req.rainfall_mm,
            input_applied=req.input_applied.strip(),
            notes=req.notes.strip(),
            latitude=req.latitude,
            longitude=req.longitude,
            image_sha256=image_sha256,
        )
        record_hash = compute_record_hash(prev_hash, canonical)
        attestation_sig = compute_attestation_sig(record_hash, user["id"], plot_id)

        cur = conn.execute(
            """
            INSERT INTO observations
              (plot_id, user_id, recorded_at, growth_stage, soil_moisture_pct, rainfall_mm, input_applied, notes, latitude, longitude, image_sha256, prev_hash, record_hash, attestation_sig)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                plot_id,
                user["id"],
                recorded_at,
                req.growth_stage.strip(),
                req.soil_moisture_pct,
                req.rainfall_mm,
                req.input_applied.strip(),
                req.notes.strip(),
                req.latitude,
                req.longitude,
                image_sha256,
                prev_hash,
                record_hash,
                attestation_sig,
            ),
        )
        row = conn.execute("SELECT * FROM observations WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {"observation": dict(row)}


@app.get("/api/plots/{plot_id}/verify-chain")
def verify_chain(plot_id: int, user: dict[str, Any] = Depends(require_auth)) -> dict[str, Any]:
    with get_db() as conn:
        plot = conn.execute(
            "SELECT id, name FROM plots WHERE id = ? AND user_id = ?",
            (plot_id, user["id"]),
        ).fetchone()
        if plot is None:
            raise HTTPException(status_code=404, detail="Plot not found.")
        rows = conn.execute(
            "SELECT * FROM observations WHERE plot_id = ? AND user_id = ? ORDER BY id ASC",
            (plot_id, user["id"]),
        ).fetchall()

    expected_prev = "0" * 64
    valid = True
    broken_at_id: Optional[int] = None
    links = []

    for row in rows:
        canonical = canonical_observation_payload(
            plot_id=row["plot_id"],
            user_id=row["user_id"],
            recorded_at=row["recorded_at"],
            growth_stage=row["growth_stage"],
            soil_moisture_pct=row["soil_moisture_pct"],
            rainfall_mm=row["rainfall_mm"],
            input_applied=row["input_applied"],
            notes=row["notes"],
            latitude=row["latitude"],
            longitude=row["longitude"],
            image_sha256=row["image_sha256"],
        )
        recomputed_hash = compute_record_hash(expected_prev, canonical)
        expected_sig = compute_attestation_sig(recomputed_hash, row["user_id"], row["plot_id"])
        verified = (
            row["prev_hash"] == expected_prev
            and hmac.compare_digest(row["record_hash"], recomputed_hash)
            and hmac.compare_digest(row["attestation_sig"], expected_sig)
        )
        if not verified and valid:
            valid = False
            broken_at_id = row["id"]
        expected_prev = row["record_hash"]
        links.append(
            {
                "observation_id": row["id"],
                "recorded_at": row["recorded_at"],
                "prev_hash": row["prev_hash"],
                "record_hash": row["record_hash"],
                "verified": verified,
            }
        )

    return {
        "plot_id": plot["id"],
        "plot_name": plot["name"],
        "valid": valid,
        "verified_count": len(rows),
        "broken_at_id": broken_at_id,
        "genesis_hash": rows[0]["prev_hash"] if rows else ("0" * 64),
        "head_hash": rows[-1]["record_hash"] if rows else None,
        "verified_at": datetime.now(timezone.utc).isoformat(),
        "links": links,
    }


@app.get("/api/plots/{plot_id}/advisories")
def list_advisories(plot_id: int, user: dict[str, Any] = Depends(require_auth)) -> dict[str, Any]:
    with get_db() as conn:
        plot = conn.execute(
            "SELECT id FROM plots WHERE id = ? AND user_id = ?",
            (plot_id, user["id"]),
        ).fetchone()
        if plot is None:
            raise HTTPException(status_code=404, detail="Plot not found.")
        rows = conn.execute(
            "SELECT * FROM advisories WHERE plot_id = ? AND user_id = ? ORDER BY id DESC",
            (plot_id, user["id"]),
        ).fetchall()

    advisories = []
    for r in rows:
        item = dict(r)
        item["action_plan"] = json.loads(item.get("action_plan_json") or "[]")
        advisories.append(item)
    return {"advisories": advisories}


@app.post("/api/plots/{plot_id}/advisory", status_code=201)
def run_advisory(
    plot_id: int,
    req: AdvisoryRequest,
    user: dict[str, Any] = Depends(require_auth),
) -> dict[str, Any]:
    result = agronomy_graph.invoke(
        {
            "plot_id": plot_id,
            "user_id": user["id"],
            "question": req.question.strip(),
            "image_base64": req.image_base64,
            "image_mime": req.image_mime,
        }
    )
    return {"advisory": result["saved_advisory"]}
