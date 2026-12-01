"""
FastAPI backend for F1 Race Data Dashboard.
Run with: python -m backend.main
"""
from typing import Optional

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .f1_service import f1_service

load_dotenv()

app = FastAPI(
    title="F1 Race Data Dashboard API",
    description="Real-time & cached Formula 1 telemetry, lap, tire, and track evolution API powered by FastF1.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "demoMode": f1_service.demo_mode,
        "loadedSession": f1_service.session_key,
    }


@app.get("/api/sessions")
def list_sessions(year: int = Query(2023, ge=2018, le=2025)):
    events = f1_service.get_events(year)
    return {"year": year, "events": events}


@app.get("/api/load")
def load_session(
    year: int = Query(2023, ge=2018, le=2025),
    event: str = Query("Austrian Grand Prix"),
    session: str = Query("Q"),
    demo: bool = Query(False),
):
    return f1_service.ensure_loaded(year=year, event=event, session_type=session, force_demo=demo)


@app.get("/api/drivers")
def get_drivers():
    return {
        "demoMode": f1_service.demo_mode,
        "drivers": f1_service.get_drivers(),
    }


@app.get("/api/telemetry")
def get_telemetry(
    driver: str = Query("VER"),
    lap: Optional[str] = Query("fastest"),
):
    try:
        return f1_service.get_telemetry(driver=driver, lap=lap)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/telemetry/compare")
def get_telemetry_compare(
    driver1: str = Query("VER"),
    lap1: Optional[str] = Query("fastest"),
    driver2: str = Query("HAM"),
    lap2: Optional[str] = Query("fastest"),
):
    try:
        return f1_service.get_telemetry_comparison(
            driver1=driver1,
            lap1=lap1,
            driver2=driver2,
            lap2=lap2,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/laps")
def get_laps(driver: str = Query("VER")):
    try:
        return f1_service.get_laps(driver=driver)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/tires")
def get_tires(driver: str = Query("VER")):
    try:
        return f1_service.get_tires(driver=driver)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/weather")
def get_weather():
    return {
        "demoMode": f1_service.demo_mode,
        **f1_service.get_weather(),
    }


@app.get("/api/comparison")
def get_comparison(
    driver1: str = Query("VER"),
    driver2: str = Query("HAM"),
):
    try:
        return f1_service.get_comparison(driver1=driver1, driver2=driver2)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=False)
