# F1 Race Data Dashboard (`f1-race-data-dashboard`)

A pro-level Formula 1 PitWall telemetry, timing, tire degradation, and track evolution dashboard powered by **FastF1**, **FastAPI**, **React**, **Tailwind CSS**, and **Recharts**.

## Features

- **Top Controls Bar (Every Page):** Year (`2021–2024`), Grand Prix event picker, Session (`FP1`, `FP2`, `FP3`, `Q`, `R`), Driver 1 & Driver 2 pickers with team colors, loading state (`Loading telemetry...`), and automatic Demo Mode fallback.
- **Overview:** Session info cards (circuit, track length, air/track temp, humidity, wind), fastest lap hero card, full driver classification table, and speed-colored circuit racing line map with corner markers.
- **Telemetry (Main):** 4 synced interactive traces (`Speed`, `Throttle`, `Brake`, `Gear + DRS`) vs Distance with hover comparison tooltip, channel toggles, per-driver lap selectors, X-axis corner markers (`T1`, `T2`, ...), and time gained/lost per corner delta bar chart.
- **Lap-by-Lap Comparison:** Sector & lap timing table (purple = session fastest, green = personal best) with compound, tire age, pit flags, and Lap Time vs Lap Number chart.
- **Tire Degradation:** Lap Time vs Tire Age chart with pit stop markers, stint breakdown table, and estimated degradation per lap (`+s/lap`).
- **Track Evolution:** Fastest Lap Time vs Session Time progression, total improvement readout, and Track/Air Temperature timeline.
- **Driver Comparison:** Side-by-side driver stat cards (`Top Speed`, `Avg Speed`, `Fastest Lap`, `Best S1/S2/S3`, `Laps`, `Total Distance`) and corner-by-corner Entry / Min / Exit speed analysis table.

## Setup & Run

### 1. Backend (Python 3.11 + FastAPI + FastF1)

```bash
pip install -r requirements.txt
python -m backend.main
```

Backend runs on `http://localhost:8000` and caches FastF1 data locally in `backend/cache/`.

> **Note on FastF1 Authentication:** Recent F1 Live Timing endpoints may require `F1_USERNAME` and `F1_PASSWORD` in a `.env` file. If live timing cannot be fetched, the dashboard automatically displays a clear notice and activates **Demo Mode** with cached 2023 Austrian GP Qualifying sample data (`VER` vs `HAM`).

### 2. Frontend (React + Vite + Tailwind + Recharts)

```bash
cd frontend && npm install && npm run dev
```

Frontend runs on `http://localhost:5173`.

## Deploying to Vercel via GitHub

1. **Push to GitHub:**
   - `.gitignore` excludes `.env`, `node_modules/`, `dist/`, and the large raw FastF1 binary cache (`backend/cache/*`) while keeping the lightweight pre-processed JSON cache (`backend/cache/processed/`).
   - Never commit `.env` (use `.env.example` as a template).
2. **Import into Vercel:**
   - Connect your GitHub repository in the Vercel dashboard (Framework Preset: **Other**, Root Directory: `.`).
   - `vercel.json` builds `frontend/dist` and routes `/api/*` to the FastAPI entrypoint in `api/index.py`.
   - In **Vercel Project Settings -> Environment Variables**, optionally add:
     - `F1_USERNAME` and `F1_PASSWORD` (for fetching uncached sessions via FastF1)
     - `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` (if needed for Python scientific dependency bundle size)

