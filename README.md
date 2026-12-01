# Shamba-Hai

**Shamba-Hai** is a Progressive Web Application (PWA) and FastAPI + LangGraph backend for smallholder farm registration, zero-trust cryptographic field observation logging, and plot-grounded AI agronomy advisories.

## Prerequisites

- **Git** (2.30+)
- **Python 3.11+**
- **Node.js 20+** and **npm**

## Backend Setup (`backend/`)

1. Navigate into `backend/` and create a virtual environment:

```bash
cd backend
python -m venv .venv
```

2. Activate the virtual environment:

- **Windows (Command Prompt / PowerShell):**
  ```bat
  .venv\Scripts\activate
  ```
- **Linux / macOS:**
  ```bash
  source .venv/bin/activate
  ```

3. Install pure-Python wheel dependencies:

```bash
pip install -r requirements.txt
```

4. Configure `backend/.env`:

Copy `backend/.env.example` to `backend/.env`, add your `LLM_API_KEY`, and generate a cryptographically secure `JWT_SECRET`:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Paste the output into `JWT_SECRET=` inside `backend/.env`.

5. Start the FastAPI server on port `8000`:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Frontend Setup (`frontend/`)

1. In a second terminal, install dependencies and run the Vite PWA on port `3000`:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser (or `http://<YOUR_LAN_IP>:3000` from a phone on the same Wi-Fi network).

## Troubleshooting

| Issue | Likely Cause | Resolution |
| :--- | :--- | :--- |
| `python` or `uvicorn` not found | Virtual environment not activated or Python not on `PATH` | Run `.venv\Scripts\activate` (Windows) or `source .venv/bin/activate` (Linux/macOS), or use `python3 -m uvicorn main:app --reload --host 0.0.0.0 --port 8000`. |
| Port `8000` already in use | Another process or stale reloader is bound to port `8000` | Stop the existing process (`lsof -i :8000` / Task Manager) or launch on an alternate port and update the frontend proxy target. |
| Phone on same Wi-Fi cannot connect | OS firewall blocks inbound LAN traffic on ports `3000` / `8000` | Allow inbound TCP `3000` and `8000` on private networks in Windows Defender Firewall or `ufw`, and confirm both devices share the same subnet. |
| `.env` shows up in `git status` | File was staged/tracked before `.gitignore` rules applied | Confirm `.env` is listed in `.gitignore`; if previously tracked, run `git rm --cached backend/.env` without deleting the local file. |
