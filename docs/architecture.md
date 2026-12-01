# Shamba-Hai System Architecture & Zero-Trust Verification

## 1. End-to-End System Flow

```text
[Mobile / Desktop PWA (Port 3000)]
        │
        │  HTTPS / HTTP + Authorization: Bearer <HS256 JWT>
        ▼
[API Layer (FastAPI on Port 8000 / Express Gateway)]
        │
        ├──► Auth Boundary: PBKDF2 / scrypt password hash + HS256 JWT verification
        ├──► Ownership Gate: Enforces user_id == plot.user_id on every query/mutation
        │
        ├──► Zero-Trust Observation Ledger (SQLite)
        │      1. Canonicalize observation payload + image SHA-256 digest
        │      2. Fetch latest plot record_hash (or 64x '0' genesis)
        │      3. record_hash = SHA-256(prev_hash | canonical_json)
        │      4. attestation_sig = HMAC-SHA256(JWT_SECRET, record_hash | user_id | plot_id)
        │
        └──► LangGraph Agronomy Workflow
               load_plot_context ─► run_agronomy_llm ─► persist_sealed_advisory
```

## 2. Zero-Trust Verification Model

1. **No Implicit Trust in Stored Rows**: `GET /api/plots/{plot_id}/verify-chain` never trusts cached status flags. On every verification request, the server reads the plot's full observation sequence in ascending `id` order from SQLite.
2. **Deterministic Re-Serialization**: Each observation is serialized into a deterministic JSON canonical payload (`plot_id`, `user_id`, `recorded_at`, `growth_stage`, `soil_moisture_pct`, `rainfall_mm`, `input_applied`, `notes`, `latitude`, `longitude`, `image_sha256`).
3. **Link & Attestation Audit**:
   - Verifies `row.prev_hash == expected_prev` (starting from `0000...0000` at genesis).
   - Recomputes `SHA-256(expected_prev + "|" + canonical_json)` and compares against `row.record_hash` using constant-time comparison.
   - Recomputes `HMAC-SHA256(JWT_SECRET, recomputed_hash + "|" + user_id + "|" + plot_id)` and compares against `row.attestation_sig`.
4. **Media Fingerprinting**: Any field photo attached to an observation is hashed (`SHA-256`) at ingestion time and folded into the signed observation payload.
5. **Memory-Held Bearer Tokens**: The PWA holds the JWT strictly in React runtime memory (`Authorization: Bearer ...`) rather than `localStorage`, preventing token persistence exposure across shared devices.
6. **PWA Offline Scope**: The Service Worker caches static application shell assets for offline loading while keeping `/api/*` network-only so stale ledger or verification states are never falsely presented as live server truth.
