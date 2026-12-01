<div align="center">
  <img src="docs/assets/logo.jpg" alt="F1 Race Data Dashboard Logo" width="420" />

  <h1>F1 Race Data Dashboard</h1>

  <p>
    <strong>Pro-level Formula 1 PitWall telemetry, timing, tire degradation, and track evolution analytics powered by real FastF1 data.</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.11" />
    <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
    <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Vercel-Ready-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel Ready" />
  </p>
</div>

---

## Overview

Pick any **Year (2021–2024)**, **Grand Prix**, **Session (`FP1`, `FP2`, `FP3`, `Q`, `R`)**, and **two drivers** to inspect real F1 timing, synchronized car telemetry, tire degradation curves, track grip evolution, and corner-by-corner speed advantages in a dark Formula 1 PitWall interface.

- **Two-tier caching:** Raw FastF1 streams cache locally in `backend/cache/`, and processed JSON bundles save to `backend/cache/processed/` for millisecond reloads.
- **Resilient Demo Mode fallback:** If live timing data is unavailable, the dashboard surfaces a clear banner and falls back to cached 2023 Austrian GP Qualifying sample data (`VER` vs `HAM`).

---

## Architecture & Data Flow

<div align="center">
  <img src="docs/assets/architecture.jpg" alt="F1 Race Data Dashboard Architecture Flow Diagram" width="100%" />
</div>

---

## Dashboard Pages

| Page | Capabilities |
| :--- | :--- |
| **Overview** | Circuit & track length cards, air/track temperature, humidity, wind, session fastest lap hero card, full driver classification table, and speed-colored GPS track map with corner markers. |
| **Telemetry** | 4 synced distance charts (**Speed**, **Throttle**, **Brake**, **Gear + DRS**) for both drivers, interactive hover delta tooltip, channel visibility toggles, per-driver lap selectors, X-axis corner markers (`T1`, `T2`, ...), and **Time Gained/Lost per Corner** bar chart. |
| **Lap-by-Lap** | Sector & lap timing table with **purple** (session fastest) and **green** (personal best) highlights, tire compound/age, pit indicators, and Lap Time vs Lap Number comparison chart. |
| **Tire Degradation** | Lap Time vs Tire Age chart colored by Pirelli compound with pit stop markers, stint breakdown table, and linear regression wear rate (`+s/lap`). |
| **Track Evolution** | Fastest Lap Time vs Session Time progression, total track improvement readout, and Track vs Air Temperature timeline. |
| **Driver Comparison** | Side-by-side driver stat cards (Top Speed, Avg Speed, Fastest Lap, Best S1/S2/S3, Laps, Total Distance) and corner-by-corner Entry / Min / Exit speed analysis table. |

---

## Backend API Endpoints

| Endpoint | Description |
| :--- | :--- |
| `GET /api/sessions?year=2023` | List Grand Prix events for the selected season |
| `GET /api/load?year=2023&event=Austrian%20GP&session=Q` | Load, process, and cache session data |
| `GET /api/drivers` | List session drivers with team colors and valid laps |
| `GET /api/telemetry?driver=VER&lap=12` | Speed, throttle, brake, gear, DRS, and distance trace |
| `GET /api/telemetry/compare?driver1=VER&lap1=fastest&driver2=HAM&lap2=fastest` | Distance-synced dual telemetry, delta, and corner analysis |
| `GET /api/laps?driver=VER` | All laps with sector times, status colors, and compounds |
| `GET /api/tires?driver=VER` | Tire stints, pit stops, and degradation slope |
| `GET /api/weather` | Session weather timeline and track evolution data |
| `GET /api/comparison?driver1=VER&driver2=HAM` | Head-to-head driver stats and corner speed breakdown |

---

## Project Structure

```text
f1-race-data-dashboard/
├── api/
│   └── index.py              # Vercel serverless FastAPI entrypoint
├── backend/
│   ├── main.py               # FastAPI server & API routes
│   ├── f1_service.py         # FastF1 loader, two-tier caching & telemetry processing
│   ├── fast_math.py          # Pure-Python interpolation & regression helpers
│   ├── demo_data.py          # Fallback 2023 Austrian GP Qualifying dataset
│   └── cache/                # Local FastF1 & processed JSON cache
├── docs/
│   └── assets/               # README logo & architecture flow diagram
├── frontend/
│   ├── src/
│   │   ├── components/       # TopBar.jsx, ChartCard.jsx, DriverCard.jsx
│   │   ├── pages/            # Overview, Telemetry, Laps, Tires, TrackEvolution, Comparison
│   │   ├── api.js
│   │   └── App.jsx
│   └── package.json
├── .env.example
├── .gitignore
├── requirements.txt
├── vercel.json
└── README.md
```

---

## Local Setup & Run

### 1. Optional F1 Credentials

Create a `.env` file from `.env.example` (never commit `.env`):

```env
F1_USERNAME=your_f1_account_email@example.com
F1_PASSWORD=your_f1_account_password
```

### 2. Start Backend (`http://localhost:8000`)

```bash
pip install -r requirements.txt
python -m backend.main
```

### 3. Start Frontend (`http://localhost:5173`)

```bash
cd frontend && npm install && npm run dev
```

---

## Deploying to Vercel

1. Import this GitHub repository in **Vercel** (`Root Directory`: `.`, `Framework Preset`: **Other**).
2. `vercel.json` builds `frontend/dist`, bundles `backend/**`, and routes `/api/*` to `api/index.py`.
3. Add `F1_USERNAME` and `F1_PASSWORD` (and `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` if needed for Python scientific packages) under **Project Settings → Environment Variables**.
4. Deploy.
