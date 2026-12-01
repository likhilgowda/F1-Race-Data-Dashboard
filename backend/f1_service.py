"""
FastF1 data loading, two-tier caching (raw FastF1 + fast processed JSON),
telemetry processing, and Demo Mode fallback service.

Heavy scientific imports (fastf1, pandas, numpy) are loaded lazily ONLY when
an uncached session needs to be fetched/parsed, keeping server startup < 1s
and cached session responses < 20ms.
"""
import concurrent.futures
import json
import math
import os
import re
import threading
from typing import Any, Dict, List, Optional, Tuple

import requests
from dotenv import load_dotenv

# Ensure .env is loaded before any FastF1 import/check
load_dotenv(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".env")))

from .demo_data import (
    DEMO_DRIVERS,
    STATIC_SCHEDULES,
    generate_demo_laps,
    generate_demo_telemetry,
    get_demo_session_bundle,
)
from .fast_math import (
    derive_corners_from_telemetry,
    format_lap_time,
    linear_interp,
    linear_slope,
    linspace,
    nearest_interp,
)

BUNDLED_CACHE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "cache"))
BUNDLED_PROCESSED_DIR = os.path.join(BUNDLED_CACHE_DIR, "processed")
IS_VERCEL = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))

if IS_VERCEL:
    CACHE_DIR = "/tmp/f1_cache"
    PROCESSED_DIR = "/tmp/f1_cache/processed"
else:
    CACHE_DIR = BUNDLED_CACHE_DIR
    PROCESSED_DIR = BUNDLED_PROCESSED_DIR

try:
    os.makedirs(CACHE_DIR, exist_ok=True)
    os.makedirs(PROCESSED_DIR, exist_ok=True)
except OSError:
    CACHE_DIR = "/tmp/f1_cache"
    PROCESSED_DIR = "/tmp/f1_cache/processed"
    os.makedirs(CACHE_DIR, exist_ok=True)
    os.makedirs(PROCESSED_DIR, exist_ok=True)

TEAM_COLOR_FALLBACK = {
    "Red Bull Racing": "#3671C6",
    "Ferrari": "#F91536",
    "Mercedes": "#6CD3BF",
    "McLaren": "#F58020",
    "Aston Martin": "#358C75",
    "Alpine": "#2293D1",
    "Williams": "#37BEDD",
    "AlphaTauri": "#5E8FAA",
    "RB": "#6692FF",
    "Alfa Romeo": "#C92D4B",
    "Kick Sauber": "#52E252",
    "Haas F1 Team": "#B6BABD",
}


def _slugify(val: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", val.strip().lower()).strip("_")
    return s or "event"


def _canonical_event_name(year: int, event: str) -> str:
    ev = event.strip()
    low = ev.lower()
    # Map common short aliases like "Austrian GP" -> "Austrian Grand Prix"
    if low.endswith(" gp"):
        candidate = ev[:-3].strip() + " Grand Prix"
    else:
        candidate = ev
    known = STATIC_SCHEDULES.get(int(year), [])
    for k in known:
        if k.lower() == low or k.lower() == candidate.lower():
            return k
    return candidate


class F1Service:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._ff1_loaded = False
        self._fastf1: Any = None
        self._f1_api: Any = None
        self._np: Any = None
        self._pd: Any = None

        self.session: Any = None
        self.session_key: Optional[Tuple[int, str, str]] = None
        self.demo_mode: bool = False
        self.load_error: Optional[str] = None
        self._overview_cache: Optional[Dict[str, Any]] = None
        self._drivers_cache: Optional[List[Dict[str, Any]]] = None
        self._weather_cache: Optional[Dict[str, Any]] = None
        self._telemetry_cache: Dict[Tuple[str, str], Dict[str, Any]] = {}
        self._laps_cache: Dict[str, Dict[str, Any]] = {}
        self._events_cache: Dict[int, List[Dict[str, Any]]] = {}
        self._live_auth_error: Optional[str] = None

    def _ensure_fastf1(self) -> None:
        if self._ff1_loaded:
            return
        import fastf1
        import fastf1._api as f1_api
        import numpy as np
        import pandas as pd

        if hasattr(fastf1.Cache, "configure"):
            fastf1.Cache.configure(cache_dir=CACHE_DIR)
        else:
            fastf1.Cache.enable_cache(CACHE_DIR)

        self._fastf1 = fastf1
        self._f1_api = f1_api
        self._np = np
        self._pd = pd
        self._ff1_loaded = True

    def _session_slug(self, key: Tuple[int, str, str]) -> str:
        return f"{key[0]}_{_slugify(key[1])}_{_slugify(key[2])}"

    def _session_dir(self, key: Tuple[int, str, str]) -> str:
        return os.path.join(PROCESSED_DIR, self._session_slug(key))

    def _find_session_dirs(self, key: Tuple[int, str, str]) -> List[str]:
        slug = self._session_slug(key)
        dirs = [os.path.join(PROCESSED_DIR, slug)]
        bundled = os.path.join(BUNDLED_PROCESSED_DIR, slug)
        if bundled != dirs[0]:
            dirs.append(bundled)
        return dirs

    def _save_json(self, path: str, data: Any) -> None:
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as fh:
                json.dump(data, fh)
        except OSError:
            pass

    def _load_json(self, path: str) -> Optional[Any]:
        if not os.path.isfile(path):
            return None
        try:
            with open(path, "r", encoding="utf-8") as fh:
                return json.load(fh)
        except Exception:
            return None

    def get_events(self, year: int) -> List[Dict[str, Any]]:
        y = int(year)
        if y in self._events_cache:
            return self._events_cache[y]

        for pdir in (PROCESSED_DIR, BUNDLED_PROCESSED_DIR):
            cached = self._load_json(os.path.join(pdir, f"schedule_{y}.json"))
            if cached:
                self._events_cache[y] = cached
                return cached

        # Return instant static schedule if FastF1 isn't loaded yet (avoids 22s startup hang)
        fallback_names = STATIC_SCHEDULES.get(y, STATIC_SCHEDULES[2023])
        if not self._ff1_loaded:
            res = [
                {"round": idx + 1, "name": name, "officialName": name, "location": "", "country": "", "date": ""}
                for idx, name in enumerate(fallback_names)
            ]
            self._events_cache[y] = res
            return res

        try:
            schedule = self._fastf1.get_event_schedule(y, include_testing=False)
            events: List[Dict[str, Any]] = []
            for _, row in schedule.iterrows():
                rnd = self._safe_int(row.get("RoundNumber"))
                name = self._safe_str(row.get("EventName"))
                if not name or (rnd is not None and rnd <= 0):
                    continue
                events.append({
                    "round": rnd or len(events) + 1,
                    "name": name,
                    "officialName": self._safe_str(row.get("OfficialEventName"), name),
                    "location": self._safe_str(row.get("Location")),
                    "country": self._safe_str(row.get("Country")),
                    "date": self._safe_str(row.get("EventDate"))[:10],
                })
            if events:
                self._save_json(os.path.join(PROCESSED_DIR, f"schedule_{y}.json"), events)
                self._events_cache[y] = events
                return events
        except Exception:
            pass

        res = [
            {"round": idx + 1, "name": name, "officialName": name, "location": "", "country": "", "date": ""}
            for idx, name in enumerate(fallback_names)
        ]
        self._events_cache[y] = res
        return res

    def _year_has_cached_pkl(self, year: int) -> bool:
        ydir = os.path.join(CACHE_DIR, str(year))
        if not os.path.isdir(ydir):
            return False
        for _, _, files in os.walk(ydir):
            if any(fn.endswith(".ff1pkl") for fn in files):
                return True
        return False

    def _check_unauthenticated_access(self, year: int) -> None:
        if self._year_has_cached_pkl(year):
            return
        if os.getenv("F1_USERNAME") and os.getenv("F1_PASSWORD"):
            return
        if self._live_auth_error:
            raise PermissionError(self._live_auth_error)
        probe_url = (
            "https://livetiming.formula1.com/static/2023/"
            "2023-07-02_Austrian_Grand_Prix/2023-06-30_Qualifying/SessionInfo.jsonStream"
        )
        try:
            r = requests.get(probe_url, timeout=4)
            if r.status_code in (401, 403):
                self._live_auth_error = (
                    f"Formula 1 Live Timing API returned HTTP {r.status_code} "
                    "(set F1_USERNAME & F1_PASSWORD in .env for live FastF1 downloads)"
                )
                raise PermissionError(self._live_auth_error)
        except PermissionError:
            raise
        except requests.RequestException:
            pass

    def ensure_loaded(
        self,
        year: int = 2023,
        event: str = "Austrian Grand Prix",
        session_type: str = "Q",
        force_demo: bool = False,
    ) -> Dict[str, Any]:
        with self._lock:
            canon_event = _canonical_event_name(int(year), str(event))
            key = (int(year), canon_event, str(session_type).strip().upper())

            if (
                not force_demo
                and not self.demo_mode
                and self.session_key == key
                and self._overview_cache is not None
            ):
                return self._build_load_response()

            if force_demo:
                self._activate_demo("Demo Mode enabled by user.", key)
                return self._build_load_response()

            # 1) Fast path: load pre-processed JSON cache (< 20ms, no FastF1 import needed!)
            sess_dir = self._session_dir(key)
            bundle_path = os.path.join(sess_dir, "session.json")
            cached_bundle = None
            loaded_dir = None
            for candidate_dir in self._find_session_dirs(key):
                cached_bundle = self._load_json(os.path.join(candidate_dir, "session.json"))
                if cached_bundle:
                    loaded_dir = candidate_dir
                    break
            if cached_bundle:
                self.session = None
                self.session_key = key
                self.demo_mode = False
                self.load_error = None
                self._overview_cache = cached_bundle["overview"]
                self._drivers_cache = cached_bundle["drivers"]
                self._weather_cache = cached_bundle["weather"]
                self._laps_cache = cached_bundle.get("lapsByDriver", {})
                self._telemetry_cache.clear()
                # Load any cached telemetry files into memory
                for candidate_dir in self._find_session_dirs(key):
                    if os.path.isdir(candidate_dir):
                        for fn in os.listdir(candidate_dir):
                            if fn.startswith("tel_") and fn.endswith(".json"):
                                tdata = self._load_json(os.path.join(candidate_dir, fn))
                                if tdata:
                                    self._telemetry_cache[(tdata["driver"], str(tdata.get("cacheLapKey", "fastest")))] = tdata
                return self._build_load_response()

            # 2) Slow path: import FastF1 lazily, fetch & process, then save processed JSON cache
            try:
                self._check_unauthenticated_access(key[0])
                self._ensure_fastf1()
                sess = self._fastf1.get_session(key[0], key[1], key[2])
                sess.load(laps=True, telemetry=True, weather=True, messages=False)
                if sess.laps is None or sess.laps.empty:
                    raise ValueError("Loaded session contains no lap data.")

                self.session = sess
                self.session_key = key
                self.demo_mode = False
                self.load_error = None
                self._telemetry_cache.clear()
                self._laps_cache.clear()

                # Fetch circuit info with a strict 5s timeout so MultiViewer cannot stall loading
                circuit_info = self._get_circuit_info_fast(sess)
                drivers = self._compute_drivers(sess)
                overview = self._compute_overview(sess, key, drivers, circuit_info)
                weather = self._compute_weather_and_evolution(sess, drivers)
                laps_by_driver = self._compute_all_laps(sess, drivers)

                self._overview_cache = overview
                self._drivers_cache = drivers
                self._weather_cache = weather
                self._laps_cache = laps_by_driver

                # Persist processed session JSON
                self._save_json(bundle_path, {
                    "overview": overview,
                    "drivers": drivers,
                    "weather": weather,
                    "lapsByDriver": laps_by_driver,
                })

                # Pre-warm fastest lap telemetry for top drivers (and VER/HAM) into disk cache
                warm_codes = []
                for pref in ("VER", "HAM"):
                    if any(d["code"] == pref for d in drivers):
                        warm_codes.append(pref)
                for d in drivers[:6]:
                    if d["code"] not in warm_codes:
                        warm_codes.append(d["code"])
                for code in warm_codes:
                    try:
                        self._extract_and_cache_telemetry(sess, key, code, "fastest")
                    except Exception:
                        pass

                return self._build_load_response()

            except Exception as exc:
                self._activate_demo(f"FastF1 could not load {key[0]} {key[1]} ({key[2]}): {exc}", key)
                return self._build_load_response()

    def _activate_demo(self, error_msg: str, key: Tuple[int, str, str]) -> None:
        bundle = get_demo_session_bundle()
        self.session = None
        self.session_key = key
        self.demo_mode = True
        self.load_error = error_msg
        self._telemetry_cache.clear()
        self._laps_cache.clear()

        self._overview_cache = {
            "sessionInfo": bundle["sessionInfo"],
            "fastestLap": bundle["fastestLap"],
            "lapTable": bundle["lapTable"],
            "trackMap": bundle["trackMap"],
        }
        self._drivers_cache = [
            {
                "code": d["code"],
                "number": d["number"],
                "fullName": d["fullName"],
                "team": d["team"],
                "color": d["color"],
                "bestLapSec": d["bestLapSec"],
                "bestLapTime": format_lap_time(d["bestLapSec"]),
                "lapsCount": 16,
                "availableLaps": list(range(1, 17)),
                "fastestLapNumber": 14,
            }
            for d in DEMO_DRIVERS
        ]
        self._weather_cache = {
            "weatherSeries": bundle["weatherSeries"],
            "trackEvolution": bundle["trackEvolution"],
            "evolutionSummary": bundle["evolutionSummary"],
        }

    def _build_load_response(self) -> Dict[str, Any]:
        return {
            "status": "ok",
            "demoMode": self.demo_mode,
            "error": self.load_error,
            "overview": self._overview_cache,
            "drivers": self._drivers_cache,
            "weather": self._weather_cache,
        }

    def _ensure_default_if_empty(self) -> None:
        if self._overview_cache is None:
            self.ensure_loaded(2023, "Austrian Grand Prix", "Q")

    def _safe_float(self, val: Any, decimals: int = 3) -> Optional[float]:
        if val is None:
            return None
        try:
            if self._pd and self._pd.isna(val):
                return None
            f = float(val)
            if math.isnan(f) or math.isinf(f):
                return None
            return round(f, decimals)
        except Exception:
            return None

    def _safe_int(self, val: Any) -> Optional[int]:
        if val is None:
            return None
        try:
            if self._pd and self._pd.isna(val):
                return None
            return int(round(float(val)))
        except Exception:
            return None

    def _safe_str(self, val: Any, default: str = "") -> str:
        if val is None:
            return default
        try:
            if self._pd and self._pd.isna(val):
                return default
            s = str(val).strip()
            return s if s and s.lower() not in ("nan", "nat") else default
        except Exception:
            return default

    def _td_to_seconds(self, val: Any) -> Optional[float]:
        if val is None:
            return None
        try:
            if self._pd and self._pd.isna(val):
                return None
            sec = val.total_seconds() if hasattr(val, "total_seconds") else float(val)
            if math.isnan(sec) or math.isinf(sec) or sec <= 0:
                return None
            return round(sec, 3)
        except Exception:
            return None

    def _normalize_hex(self, color: Any, team_name: str = "") -> str:
        c = self._safe_str(color)
        if c:
            if not c.startswith("#"):
                c = f"#{c}"
            if len(c) in (4, 7):
                return c.upper()
        for k, v in TEAM_COLOR_FALLBACK.items():
            if k.lower() in team_name.lower():
                return v
        return "#E10600"

    def _get_circuit_info_fast(self, sess: Any) -> Any:
        try:
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
                fut = ex.submit(sess.get_circuit_info)
                return fut.result(timeout=5.0)
        except Exception:
            return None

    def _compute_drivers(self, sess: Any) -> List[Dict[str, Any]]:
        laps_df = sess.laps
        results_df = sess.results if hasattr(sess, "results") and sess.results is not None else self._pd.DataFrame()
        results_map: Dict[str, Any] = {}
        if not results_df.empty:
            for _, r in results_df.iterrows():
                abbr = self._safe_str(r.get("Abbreviation"))
                if abbr:
                    results_map[abbr] = r

        drivers_out: List[Dict[str, Any]] = []
        unique_codes = [self._safe_str(c) for c in laps_df["Driver"].dropna().unique() if self._safe_str(c)]

        for code in unique_codes:
            dlaps = laps_df.pick_drivers(code)
            if dlaps.empty:
                continue
            r_meta = results_map.get(code)
            is_series = r_meta is not None
            team_name = self._safe_str(r_meta.get("TeamName") if is_series else dlaps.iloc[0].get("Team"), "Unknown Team")
            full_name = self._safe_str(r_meta.get("FullName") if is_series else code, code)
            number = self._safe_str(r_meta.get("DriverNumber") if is_series else dlaps.iloc[0].get("DriverNumber"), "")
            color = self._normalize_hex(r_meta.get("TeamColor") if is_series else "", team_name)

            valid_laps = dlaps.dropna(subset=["LapTime"])
            best_sec: Optional[float] = None
            fastest_num: Optional[int] = None
            if not valid_laps.empty:
                try:
                    fl = valid_laps.pick_fastest()
                    best_sec = self._td_to_seconds(fl.get("LapTime"))
                    fastest_num = self._safe_int(fl.get("LapNumber"))
                except Exception:
                    pass

            avail_laps = sorted([
                ln for ln in (self._safe_int(x) for x in dlaps["LapNumber"].dropna().unique())
                if ln is not None
            ])
            drivers_out.append({
                "code": code,
                "number": number,
                "fullName": full_name,
                "team": team_name,
                "color": color,
                "bestLapSec": best_sec,
                "bestLapTime": format_lap_time(best_sec) if best_sec else "-",
                "lapsCount": len(dlaps),
                "availableLaps": avail_laps,
                "fastestLapNumber": fastest_num or (avail_laps[-1] if avail_laps else 1),
            })

        drivers_out.sort(key=lambda x: (x["bestLapSec"] is None, x["bestLapSec"] or 9999.0))
        return drivers_out

    def _rotate_xy(self, x: Any, y: Any, angle_deg: float) -> Tuple[Any, Any]:
        rad = math.radians(angle_deg)
        cos_a, sin_a = math.cos(rad), math.sin(rad)
        return x * cos_a - y * sin_a, x * sin_a + y * cos_a

    def _compute_overview(
        self, sess: Any, key: Tuple[int, str, str], drivers_list: List[Dict[str, Any]], circuit_info: Any
    ) -> Dict[str, Any]:
        laps_df = sess.laps
        drivers_meta = {d["code"]: d for d in drivers_list}

        fastest_lap_obj = None
        try:
            fastest_lap_obj = laps_df.pick_fastest()
        except Exception:
            pass

        track_length_km = 0.0
        track_points: List[Dict[str, Any]] = []
        corners_xy: List[Dict[str, Any]] = []
        rotation = float(getattr(circuit_info, "rotation", 0.0) or 0.0) if circuit_info else 0.0
        fastest_tel_pts: List[Dict[str, Any]] = []

        if fastest_lap_obj is not None and not self._pd.isna(fastest_lap_obj.get("LapTime")):
            try:
                tel = fastest_lap_obj.get_telemetry()
                if not tel.empty:
                    if "Distance" not in tel.columns:
                        tel = tel.add_distance()
                    max_dist = self._safe_float(tel["Distance"].max(), 1) or 0.0
                    track_length_km = round(max_dist / 1000.0, 3)

                    step_tel = max(1, len(tel) // 260)
                    for _, trow in tel.iloc[::step_tel].iterrows():
                        fastest_tel_pts.append({
                            "distance": float(trow.get("Distance", 0.0)),
                            "speed": float(trow.get("Speed", 200.0)),
                        })

                    if "X" in tel.columns and "Y" in tel.columns:
                        clean = tel.dropna(subset=["X", "Y"]).copy()
                        if not clean.empty:
                            step = max(1, len(clean) // 260)
                            sub = clean.iloc[::step]
                            rx, ry = self._rotate_xy(sub["X"].to_numpy(float), sub["Y"].to_numpy(float), rotation)
                            min_x, max_x = float(rx.min()), float(rx.max())
                            min_y, max_y = float(ry.min()), float(ry.max())
                            span = max(max_x - min_x, max_y - min_y, 1.0)
                            pad = 90.0
                            scale = (1000.0 - 2 * pad) / span
                            ox = (1000.0 - (max_x - min_x) * scale) / 2.0
                            oy = (1000.0 - (max_y - min_y) * scale) / 2.0
                            speeds = sub["Speed"].to_numpy(float) if "Speed" in sub.columns else self._np.zeros(len(sub))
                            dists = sub["Distance"].to_numpy(float) if "Distance" in sub.columns else self._np.zeros(len(sub))
                            for i in range(len(sub)):
                                track_points.append({
                                    "x": round(ox + (rx[i] - min_x) * scale, 2),
                                    "y": round(1000.0 - (oy + (ry[i] - min_y) * scale), 2),
                                    "speed": round(float(speeds[i]), 1),
                                    "distance": round(float(dists[i]), 1),
                                })

                            if circuit_info is not None and hasattr(circuit_info, "corners"):
                                cdf = circuit_info.corners
                                if cdf is not None and not cdf.empty:
                                    crx, cry = self._rotate_xy(cdf["X"].to_numpy(float), cdf["Y"].to_numpy(float), rotation)
                                    for idx, (_, crow) in enumerate(cdf.iterrows()):
                                        num = self._safe_int(crow.get("Number")) or (idx + 1)
                                        let = self._safe_str(crow.get("Letter"))
                                        corners_xy.append({
                                            "number": num,
                                            "letter": let,
                                            "label": f"T{num}{let}",
                                            "name": f"Turn {num}{let}",
                                            "distance": self._safe_float(crow.get("Distance"), 1) or 0.0,
                                            "angle": self._safe_float(crow.get("Angle"), 1) or 0.0,
                                            "x": round(ox + (crx[idx] - min_x) * scale, 2),
                                            "y": round(1000.0 - (oy + (cry[idx] - min_y) * scale), 2),
                                        })
            except Exception:
                pass

        if not corners_xy and fastest_tel_pts:
            corners_xy = derive_corners_from_telemetry(fastest_tel_pts, track_points)

        wdf = sess.weather_data if hasattr(sess, "weather_data") and sess.weather_data is not None else self._pd.DataFrame()
        air_temp = self._safe_float(wdf["AirTemp"].mean(), 1) if "AirTemp" in wdf and not wdf.empty else None
        track_temp = self._safe_float(wdf["TrackTemp"].mean(), 1) if "TrackTemp" in wdf and not wdf.empty else None
        humidity = self._safe_float(wdf["Humidity"].mean(), 1) if "Humidity" in wdf and not wdf.empty else None
        wind_speed = self._safe_float(wdf["WindSpeed"].mean(), 1) if "WindSpeed" in wdf and not wdf.empty else None
        wind_dir = self._safe_int(wdf["WindDirection"].mean()) if "WindDirection" in wdf and not wdf.empty else None
        rainfall = bool(wdf["Rainfall"].any()) if "Rainfall" in wdf and not wdf.empty else False

        lap_table: List[Dict[str, Any]] = []
        valid_best_secs = [d["bestLapSec"] for d in drivers_meta.values() if d["bestLapSec"] is not None]
        overall_best = min(valid_best_secs) if valid_best_secs else None

        for code, dmeta in drivers_meta.items():
            dlaps = laps_df.pick_drivers(code)
            best_sec = dmeta["bestLapSec"]
            compound = "UNKNOWN"
            tire_age = None
            top_speed = None
            if not dlaps.empty:
                try:
                    fl = dlaps.pick_fastest()
                    compound = self._safe_str(fl.get("Compound"), "UNKNOWN").upper()
                    tire_age = self._safe_int(fl.get("TyreLife"))
                except Exception:
                    pass
                for col in ("SpeedST", "SpeedFL", "SpeedI2", "SpeedI1"):
                    if col in dlaps.columns:
                        mx = self._safe_float(dlaps[col].max(), 1)
                        if mx is not None:
                            top_speed = max(top_speed or 0.0, mx)

            gap = round(best_sec - overall_best, 3) if (best_sec is not None and overall_best is not None) else None
            lap_table.append({
                "position": 0,
                "driver": code,
                "number": dmeta["number"],
                "fullName": dmeta["fullName"],
                "team": dmeta["team"],
                "teamColor": dmeta["color"],
                "bestLapTime": dmeta["bestLapTime"],
                "bestLapSec": best_sec,
                "gapToFastest": gap,
                "gapStr": "LEADER" if gap == 0 else (f"+{gap:.3f}s" if gap is not None else "NO TIME"),
                "compound": compound,
                "tireAge": tire_age,
                "totalLaps": dmeta["lapsCount"],
                "topSpeed": top_speed,
            })

        lap_table.sort(key=lambda r: (r["bestLapSec"] is None, r["bestLapSec"] or 9999.0))
        for idx, row in enumerate(lap_table, start=1):
            row["position"] = idx

        fastest_card = {
            "driver": "-", "fullName": "N/A", "team": "-", "teamColor": "#E10600",
            "lapTime": "-", "lapTimeSec": None, "lapNumber": None, "topSpeed": None, "compound": "-",
        }
        if fastest_lap_obj is not None and not self._pd.isna(fastest_lap_obj.get("LapTime")):
            f_code = self._safe_str(fastest_lap_obj.get("Driver"))
            f_meta = drivers_meta.get(f_code, {})
            f_sec = self._td_to_seconds(fastest_lap_obj.get("LapTime"))
            f_top = None
            try:
                cd = fastest_lap_obj.get_car_data()
                if "Speed" in cd.columns:
                    f_top = self._safe_float(cd["Speed"].max(), 1)
            except Exception:
                pass
            if f_top is None:
                f_top = next((r["topSpeed"] for r in lap_table if r["driver"] == f_code), None)
            fastest_card = {
                "driver": f_code,
                "fullName": f_meta.get("fullName", f_code),
                "team": f_meta.get("team", ""),
                "teamColor": f_meta.get("color", "#E10600"),
                "lapTime": format_lap_time(f_sec) if f_sec else "-",
                "lapTimeSec": f_sec,
                "lapNumber": self._safe_int(fastest_lap_obj.get("LapNumber")),
                "topSpeed": f_top,
                "compound": self._safe_str(fastest_lap_obj.get("Compound"), "UNKNOWN").upper(),
            }

        ev = sess.event
        return {
            "sessionInfo": {
                "year": key[0],
                "eventName": self._safe_str(ev.get("EventName"), key[1]),
                "officialName": self._safe_str(ev.get("OfficialEventName"), key[1]),
                "location": self._safe_str(ev.get("Location")),
                "country": self._safe_str(ev.get("Country")),
                "sessionName": self._safe_str(sess.name, key[2]),
                "sessionType": key[2],
                "trackLengthKm": track_length_km,
                "airTemp": air_temp,
                "trackTemp": track_temp,
                "humidity": humidity,
                "windSpeed": wind_speed,
                "windDirection": wind_dir,
                "rainfall": rainfall,
                "totalLaps": int(len(laps_df)),
                "totalCorners": len(corners_xy),
            },
            "fastestLap": fastest_card,
            "lapTable": lap_table,
            "trackMap": {"points": track_points, "corners": corners_xy},
        }

    def _compute_weather_and_evolution(self, sess: Any, drivers_list: List[Dict[str, Any]]) -> Dict[str, Any]:
        wdf = sess.weather_data if hasattr(sess, "weather_data") and sess.weather_data is not None else self._pd.DataFrame()
        weather_series: List[Dict[str, Any]] = []
        if not wdf.empty:
            t0 = wdf["Time"].iloc[0]
            step = max(1, len(wdf) // 60)
            for _, row in wdf.iloc[::step].iterrows():
                dt = row.get("Time")
                t_min = round((dt - t0).total_seconds() / 60.0, 1) if hasattr(dt, "total_seconds") and hasattr(t0, "total_seconds") else 0.0
                weather_series.append({
                    "timeMin": t_min,
                    "label": f"{int(round(t_min))}m",
                    "trackTemp": self._safe_float(row.get("TrackTemp"), 1),
                    "airTemp": self._safe_float(row.get("AirTemp"), 1),
                    "humidity": self._safe_float(row.get("Humidity"), 1),
                    "windSpeed": self._safe_float(row.get("WindSpeed"), 1),
                    "windDirection": self._safe_int(row.get("WindDirection")),
                    "pressure": self._safe_float(row.get("Pressure"), 1),
                    "rainfall": bool(row.get("Rainfall")) if self._pd.notna(row.get("Rainfall")) else False,
                })

        laps_df = sess.laps
        drivers_meta = {d["code"]: d for d in drivers_list}
        valid = laps_df.dropna(subset=["LapTime", "LapStartTime"]).copy()
        if "PitOutTime" in valid.columns:
            valid = valid[valid["PitOutTime"].isna()]
        if "PitInTime" in valid.columns:
            valid = valid[valid["PitInTime"].isna()]
        if "IsAccurate" in valid.columns:
            acc = valid[valid["IsAccurate"] == True]  # noqa: E712
            if not acc.empty:
                valid = acc
        if "Deleted" in valid.columns:
            not_del = valid[valid["Deleted"] != True]  # noqa: E712
            if not not_del.empty:
                valid = not_del

        track_evolution: List[Dict[str, Any]] = []
        if not valid.empty:
            valid["lapSec"] = valid["LapTime"].dt.total_seconds()
            min_lap = float(valid["lapSec"].min())
            valid = valid[valid["lapSec"] <= min_lap * 1.12].sort_values("LapStartTime")
            if not valid.empty:
                t_start = valid["LapStartTime"].iloc[0]
                best_so_far = float("inf")
                last_bucket = -999.0
                for _, row in valid.iterrows():
                    sec = round(float(row["lapSec"]), 3)
                    t_min = round((row["LapStartTime"] - t_start).total_seconds() / 60.0, 1)
                    improved = sec < best_so_far - 0.001
                    if improved:
                        best_so_far = sec
                    if improved or (t_min - last_bucket >= 3.0):
                        last_bucket = t_min
                        code = self._safe_str(row.get("Driver"))
                        track_evolution.append({
                            "timeMin": t_min,
                            "label": f"{int(round(t_min))}m",
                            "lapTimeSec": round(best_so_far, 3),
                            "lapTime": format_lap_time(best_so_far),
                            "sampleLapSec": sec,
                            "driver": code,
                            "teamColor": drivers_meta.get(code, {}).get("color", "#E10600"),
                            "lapNumber": self._safe_int(row.get("LapNumber")),
                            "compound": self._safe_str(row.get("Compound"), "UNKNOWN").upper(),
                        })

        start_lap = track_evolution[0]["lapTimeSec"] if track_evolution else None
        end_lap = track_evolution[-1]["lapTimeSec"] if track_evolution else None
        imp = round(start_lap - end_lap, 3) if (start_lap and end_lap) else 0.0
        start_tt = weather_series[0]["trackTemp"] if weather_series else None
        end_tt = weather_series[-1]["trackTemp"] if weather_series else None
        tt_diff = round(end_tt - start_tt, 1) if (start_tt is not None and end_tt is not None) else None

        return {
            "weatherSeries": weather_series,
            "trackEvolution": track_evolution,
            "evolutionSummary": {
                "startLapSec": start_lap,
                "endLapSec": end_lap,
                "improvementSec": imp,
                "improvementNote": f"Track improved by {imp:.3f}s from start to end" if imp > 0 else "No net fastest-lap improvement recorded",
                "startTrackTemp": start_tt,
                "endTrackTemp": end_tt,
                "tempChange": tt_diff,
            },
        }

    def _compute_all_laps(self, sess: Any, drivers_list: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
        all_laps = sess.laps
        valid_all = all_laps.dropna(subset=["LapTime"])
        if "Deleted" in valid_all.columns:
            nd = valid_all[valid_all["Deleted"] != True]  # noqa: E712
            if not nd.empty:
                valid_all = nd

        sess_best_lap = self._td_to_seconds(valid_all["LapTime"].min()) if not valid_all.empty else None
        sess_best_s1 = self._td_to_seconds(valid_all["Sector1Time"].dropna().min()) if "Sector1Time" in valid_all and not valid_all["Sector1Time"].dropna().empty else None
        sess_best_s2 = self._td_to_seconds(valid_all["Sector2Time"].dropna().min()) if "Sector2Time" in valid_all and not valid_all["Sector2Time"].dropna().empty else None
        sess_best_s3 = self._td_to_seconds(valid_all["Sector3Time"].dropna().min()) if "Sector3Time" in valid_all and not valid_all["Sector3Time"].dropna().empty else None

        def status_tag(val: Optional[float], sb: Optional[float], pb: Optional[float]) -> str:
            if val is None:
                return "normal"
            if sb is not None and abs(val - sb) <= 0.002:
                return "purple"
            if pb is not None and abs(val - pb) <= 0.002:
                return "green"
            return "normal"

        out: Dict[str, Dict[str, Any]] = {}
        for dmeta in drivers_list:
            code = dmeta["code"]
            dlaps = all_laps.pick_drivers(code).sort_values("LapNumber")
            raw_list: List[Dict[str, Any]] = []
            for _, row in dlaps.iterrows():
                lt_sec = self._td_to_seconds(row.get("LapTime"))
                s1_sec = self._td_to_seconds(row.get("Sector1Time"))
                s2_sec = self._td_to_seconds(row.get("Sector2Time"))
                s3_sec = self._td_to_seconds(row.get("Sector3Time"))
                p_out = self._pd.notna(row.get("PitOutTime"))
                p_in = self._pd.notna(row.get("PitInTime"))
                raw_list.append({
                    "lapNumber": self._safe_int(row.get("LapNumber")) or 0,
                    "lapTime": format_lap_time(lt_sec) if lt_sec else "-",
                    "lapTimeSec": lt_sec,
                    "s1": format_lap_time(s1_sec) if s1_sec else "-",
                    "s1Sec": s1_sec,
                    "s2": format_lap_time(s2_sec) if s2_sec else "-",
                    "s2Sec": s2_sec,
                    "s3": format_lap_time(s3_sec) if s3_sec else "-",
                    "s3Sec": s3_sec,
                    "compound": self._safe_str(row.get("Compound"), "UNKNOWN").upper(),
                    "tireAge": self._safe_int(row.get("TyreLife")),
                    "stint": self._safe_int(row.get("Stint")) or 1,
                    "pitOut": bool(p_out),
                    "pitIn": bool(p_in),
                    "isPit": bool(p_out or p_in),
                    "isAccurate": bool(row.get("IsAccurate")) if self._pd.notna(row.get("IsAccurate")) else True,
                    "trackStatus": self._safe_str(row.get("TrackStatus"), "1"),
                })

            pb_lap = min((l["lapTimeSec"] for l in raw_list if l["lapTimeSec"] is not None), default=None)
            pb_s1 = min((l["s1Sec"] for l in raw_list if l["s1Sec"] is not None), default=None)
            pb_s2 = min((l["s2Sec"] for l in raw_list if l["s2Sec"] is not None), default=None)
            pb_s3 = min((l["s3Sec"] for l in raw_list if l["s3Sec"] is not None), default=None)

            enriched = [
                {
                    **l,
                    "lapStatus": status_tag(l["lapTimeSec"], sess_best_lap, pb_lap),
                    "s1Status": status_tag(l["s1Sec"], sess_best_s1, pb_s1),
                    "s2Status": status_tag(l["s2Sec"], sess_best_s2, pb_s2),
                    "s3Status": status_tag(l["s3Sec"], sess_best_s3, pb_s3),
                }
                for l in raw_list
            ]
            out[code] = {
                "driver": code,
                "fullName": dmeta.get("fullName", code),
                "team": dmeta.get("team", ""),
                "teamColor": dmeta.get("color", "#E10600"),
                "sessionBest": {"lapSec": sess_best_lap, "s1Sec": sess_best_s1, "s2Sec": sess_best_s2, "s3Sec": sess_best_s3},
                "personalBest": {"lapSec": pb_lap, "s1Sec": pb_s1, "s2Sec": pb_s2, "s3Sec": pb_s3},
                "laps": enriched,
            }
        return out

    def _get_corners_list(self) -> List[Dict[str, Any]]:
        if self._overview_cache and self._overview_cache.get("trackMap", {}).get("corners"):
            return self._overview_cache["trackMap"]["corners"]
        return []

    def _extract_and_cache_telemetry(
        self, sess: Any, key: Tuple[int, str, str], driver: str, lap_key: str
    ) -> Dict[str, Any]:
        dlaps = sess.laps.pick_drivers(driver)
        if dlaps.empty:
            raise ValueError(f"No laps found for driver {driver}")

        if lap_key == "fastest":
            target_lap = dlaps.pick_fastest()
        else:
            matched = dlaps[dlaps["LapNumber"] == int(lap_key)]
            target_lap = matched.iloc[0] if not matched.empty else dlaps.pick_fastest()

        tel = target_lap.get_car_data().add_distance()
        if tel is None or tel.empty:
            raise ValueError(f"No telemetry data available for {driver} lap {lap_key}")

        dist_arr = tel["Distance"].to_numpy(float)
        speed_arr = tel["Speed"].to_numpy(float) if "Speed" in tel else self._np.zeros(len(tel))
        throt_arr = tel["Throttle"].to_numpy(float) if "Throttle" in tel else self._np.zeros(len(tel))
        if "Brake" in tel:
            raw_brake = tel["Brake"].to_numpy()
            if raw_brake.dtype == bool or float(self._np.nanmax(raw_brake.astype(float))) <= 1.5:
                brake_arr = raw_brake.astype(float) * 100.0
            else:
                brake_arr = raw_brake.astype(float)
        else:
            brake_arr = self._np.zeros(len(tel))

        gear_arr = tel["nGear"].to_numpy(int) if "nGear" in tel else self._np.ones(len(tel), dtype=int)
        drs_arr = self._np.where(tel["DRS"].to_numpy(float) >= 10, 1, 0) if "DRS" in tel else self._np.zeros(len(tel), dtype=int)
        rpm_arr = tel["RPM"].to_numpy(float) if "RPM" in tel else self._np.zeros(len(tel))
        time_arr = tel["Time"].dt.total_seconds().to_numpy(float) if "Time" in tel else self._np.zeros(len(tel))
        if len(time_arr) > 0:
            time_arr = time_arr - time_arr[0]

        step = max(1, len(tel) // 450)
        points = [
            {
                "distance": round(float(dist_arr[idx]), 1),
                "speed": round(float(speed_arr[idx]), 1),
                "throttle": round(max(0.0, min(100.0, float(throt_arr[idx]))), 1),
                "brake": round(max(0.0, min(100.0, float(brake_arr[idx]))), 1),
                "gear": int(gear_arr[idx]),
                "drs": int(drs_arr[idx]),
                "rpm": int(rpm_arr[idx]),
                "timeSec": round(float(time_arr[idx]), 4),
            }
            for idx in range(0, len(tel), step)
        ]

        lap_sec = self._td_to_seconds(target_lap.get("LapTime"))
        res = {
            "driver": driver,
            "cacheLapKey": lap_key,
            "lap": self._safe_int(target_lap.get("LapNumber")) or 1,
            "lapTime": format_lap_time(lap_sec) if lap_sec else "-",
            "lapTimeSec": lap_sec,
            "compound": self._safe_str(target_lap.get("Compound"), "UNKNOWN").upper(),
            "points": points,
            "corners": [
                {"number": c["number"], "letter": c.get("letter", ""), "label": c["label"], "name": c["name"], "distance": c["distance"]}
                for c in self._get_corners_list()
            ],
        }
        self._telemetry_cache[(driver, lap_key)] = res
        tel_path = os.path.join(self._session_dir(key), f"tel_{driver}_{lap_key}.json")
        self._save_json(tel_path, res)
        return res

    def get_drivers(self) -> List[Dict[str, Any]]:
        self._ensure_default_if_empty()
        return self._drivers_cache or []

    def get_weather(self) -> Dict[str, Any]:
        self._ensure_default_if_empty()
        return self._weather_cache or {"weatherSeries": [], "trackEvolution": [], "evolutionSummary": {}}

    def get_overview(self) -> Dict[str, Any]:
        self._ensure_default_if_empty()
        return self._overview_cache or {}

    def get_telemetry(self, driver: str, lap: Optional[str] = "fastest") -> Dict[str, Any]:
        self._ensure_default_if_empty()
        driver = str(driver).strip().upper()
        lap_key = "fastest" if (lap is None or str(lap).lower() == "fastest") else str(int(lap))
        cache_k = (driver, lap_key)
        if cache_k in self._telemetry_cache:
            return self._telemetry_cache[cache_k]

        if self.demo_mode:
            lap_num = 14 if lap_key == "fastest" else int(lap_key)
            res = generate_demo_telemetry(driver, lap_num)
            self._telemetry_cache[cache_k] = res
            return res

        # Check disk telemetry cache first
        if self.session_key:
            for candidate_dir in self._find_session_dirs(self.session_key):
                tel_path = os.path.join(candidate_dir, f"tel_{driver}_{lap_key}.json")
                disk_tel = self._load_json(tel_path)
                if disk_tel:
                    self._telemetry_cache[cache_k] = disk_tel
                    return disk_tel

        # If asking for a specific non-cached lap number, load raw session lazily once
        if self.session is None and self.session_key is not None:
            self._ensure_fastf1()
            sess = self._fastf1.get_session(self.session_key[0], self.session_key[1], self.session_key[2])
            sess.load(laps=True, telemetry=True, weather=False, messages=False)
            self.session = sess

        if self.session is None:
            lap_num = 14 if lap_key == "fastest" else int(lap_key)
            return generate_demo_telemetry(driver, lap_num)

        return self._extract_and_cache_telemetry(self.session, self.session_key, driver, lap_key)

    def get_telemetry_comparison(
        self,
        driver1: str,
        lap1: Optional[str] = "fastest",
        driver2: str = "HAM",
        lap2: Optional[str] = "fastest",
    ) -> Dict[str, Any]:
        t1 = self.get_telemetry(driver1, lap1)
        t2 = self.get_telemetry(driver2, lap2)

        pts1 = t1["points"]
        pts2 = t2["points"]
        if not pts1 or not pts2:
            raise ValueError("Missing telemetry points for comparison.")

        d1_arr = [p["distance"] for p in pts1]
        d2_arr = [p["distance"] for p in pts2]
        max_dist = min(d1_arr[-1], d2_arr[-1])
        n_grid = 420
        grid = linspace(0.0, max_dist, n_grid)

        s1 = linear_interp(grid, d1_arr, [p["speed"] for p in pts1])
        s2 = linear_interp(grid, d2_arr, [p["speed"] for p in pts2])
        th1 = linear_interp(grid, d1_arr, [p["throttle"] for p in pts1])
        th2 = linear_interp(grid, d2_arr, [p["throttle"] for p in pts2])
        b1 = linear_interp(grid, d1_arr, [p["brake"] for p in pts1])
        b2 = linear_interp(grid, d2_arr, [p["brake"] for p in pts2])
        g1 = nearest_interp(grid, d1_arr, [p["gear"] for p in pts1])
        g2 = nearest_interp(grid, d2_arr, [p["gear"] for p in pts2])
        drs1 = nearest_interp(grid, d1_arr, [p["drs"] for p in pts1])
        drs2 = nearest_interp(grid, d2_arr, [p["drs"] for p in pts2])
        tm1 = linear_interp(grid, d1_arr, [p["timeSec"] for p in pts1])
        tm2 = linear_interp(grid, d2_arr, [p["timeSec"] for p in pts2])

        delta_arr = [tm2[i] - tm1[i] for i in range(n_grid)]
        synced = [
            {
                "distance": round(grid[i], 1),
                "d1Speed": round(s1[i], 1),
                "d2Speed": round(s2[i], 1),
                "d1Throttle": round(th1[i], 1),
                "d2Throttle": round(th2[i], 1),
                "d1Brake": round(b1[i], 1),
                "d2Brake": round(b2[i], 1),
                "d1Gear": int(round(g1[i])),
                "d2Gear": int(round(g2[i])),
                "d1Drs": int(round(drs1[i])),
                "d2Drs": int(round(drs2[i])),
                "delta": round(delta_arr[i], 3),
            }
            for i in range(n_grid)
        ]

        corners = t1.get("corners") or self._get_corners_list()
        corner_analysis: List[Dict[str, Any]] = []
        for idx, c in enumerate(corners):
            cdist = float(c["distance"])
            prev_mid = (float(corners[idx - 1]["distance"]) + cdist) / 2.0 if idx > 0 else 0.0
            next_mid = (cdist + float(corners[idx + 1]["distance"])) / 2.0 if idx + 1 < len(corners) else max_dist
            start_d = max(prev_mid, cdist - 125.0, 0.0)
            end_d = min(next_mid, cdist + 125.0, max_dist)

            zone_indices = [i for i, d in enumerate(grid) if start_d <= d <= end_d]
            if not zone_indices:
                continue
            apex_indices = [i for i, d in enumerate(grid) if max(0.0, cdist - 50.0) <= d <= min(max_dist, cdist + 50.0)] or zone_indices

            i_start, i_end = zone_indices[0], zone_indices[-1]
            corner_delta = delta_arr[i_end] - delta_arr[i_start]

            entry_target = max(start_d, cdist - 70.0)
            exit_target = min(end_d, cdist + 80.0)
            entry_idx = min(range(n_grid), key=lambda i: abs(grid[i] - entry_target))
            exit_idx = min(range(n_grid), key=lambda i: abs(grid[i] - exit_target))

            d1_min = min(s1[i] for i in apex_indices)
            d2_min = min(s2[i] for i in apex_indices)
            faster = driver1 if corner_delta > 0.003 else (driver2 if corner_delta < -0.003 else "EVEN")

            corner_analysis.append({
                "corner": c["label"],
                "name": c["name"],
                "distance": round(cdist, 1),
                "deltaSec": round(corner_delta, 3),
                "d1EntrySpeed": round(s1[entry_idx], 1),
                "d1MinSpeed": round(d1_min, 1),
                "d1ExitSpeed": round(s1[exit_idx], 1),
                "d2EntrySpeed": round(s2[entry_idx], 1),
                "d2MinSpeed": round(d2_min, 1),
                "d2ExitSpeed": round(s2[exit_idx], 1),
                "faster": faster,
            })

        return {
            "driver1": {"code": t1["driver"], "lap": t1["lap"], "lapTime": t1["lapTime"], "lapTimeSec": t1["lapTimeSec"], "compound": t1["compound"]},
            "driver2": {"code": t2["driver"], "lap": t2["lap"], "lapTime": t2["lapTime"], "lapTimeSec": t2["lapTimeSec"], "compound": t2["compound"]},
            "corners": corners,
            "telemetry": synced,
            "cornerAnalysis": corner_analysis,
        }

    def get_laps(self, driver: str) -> Dict[str, Any]:
        self._ensure_default_if_empty()
        driver = str(driver).strip().upper()
        if driver in self._laps_cache:
            return self._laps_cache[driver]

        drivers_meta = {d["code"]: d for d in self.get_drivers()}
        dmeta = drivers_meta.get(driver, {"color": "#E10600", "fullName": driver, "team": ""})

        # Demo Mode fallback laps
        all_demo_laps = {d["code"]: generate_demo_laps(d["code"]) for d in DEMO_DRIVERS}
        sess_best_lap = min(l["lapTimeSec"] for laps in all_demo_laps.values() for l in laps if l["isAccurate"])
        sess_best_s1 = min(l["s1Sec"] for laps in all_demo_laps.values() for l in laps if l["isAccurate"])
        sess_best_s2 = min(l["s2Sec"] for laps in all_demo_laps.values() for l in laps if l["isAccurate"])
        sess_best_s3 = min(l["s3Sec"] for laps in all_demo_laps.values() for l in laps if l["isAccurate"])
        dlaps_raw = all_demo_laps.get(driver, generate_demo_laps(driver))

        pb_lap = min((l["lapTimeSec"] for l in dlaps_raw if l["lapTimeSec"] is not None), default=None)
        pb_s1 = min((l["s1Sec"] for l in dlaps_raw if l["s1Sec"] is not None), default=None)
        pb_s2 = min((l["s2Sec"] for l in dlaps_raw if l["s2Sec"] is not None), default=None)
        pb_s3 = min((l["s3Sec"] for l in dlaps_raw if l["s3Sec"] is not None), default=None)

        def status_tag(val: Optional[float], sb: Optional[float], pb: Optional[float]) -> str:
            if val is None:
                return "normal"
            if sb is not None and abs(val - sb) <= 0.002:
                return "purple"
            if pb is not None and abs(val - pb) <= 0.002:
                return "green"
            return "normal"

        res = {
            "driver": driver,
            "fullName": dmeta.get("fullName", driver),
            "team": dmeta.get("team", ""),
            "teamColor": dmeta.get("color", "#E10600"),
            "sessionBest": {"lapSec": sess_best_lap, "s1Sec": sess_best_s1, "s2Sec": sess_best_s2, "s3Sec": sess_best_s3},
            "personalBest": {"lapSec": pb_lap, "s1Sec": pb_s1, "s2Sec": pb_s2, "s3Sec": pb_s3},
            "laps": [
                {
                    **l,
                    "lapStatus": status_tag(l["lapTimeSec"], sess_best_lap, pb_lap),
                    "s1Status": status_tag(l["s1Sec"], sess_best_s1, pb_s1),
                    "s2Status": status_tag(l["s2Sec"], sess_best_s2, pb_s2),
                    "s3Status": status_tag(l["s3Sec"], sess_best_s3, pb_s3),
                }
                for l in dlaps_raw
            ],
        }
        self._laps_cache[driver] = res
        return res

    def get_tires(self, driver: str) -> Dict[str, Any]:
        laps_data = self.get_laps(driver)
        laps = laps_data["laps"]
        stints_map: Dict[int, List[Dict[str, Any]]] = {}
        for l in laps:
            stints_map.setdefault(l.get("stint") or 1, []).append(l)

        stints_out: List[Dict[str, Any]] = []
        pit_stops: List[Dict[str, Any]] = []
        lap_points: List[Dict[str, Any]] = []
        prev_compound = None
        slopes_weighted: List[Tuple[float, int]] = []

        for stint_num, slist in sorted(stints_map.items(), key=lambda x: x[0]):
            slist.sort(key=lambda x: x["lapNumber"])
            start_lap, end_lap = slist[0]["lapNumber"], slist[-1]["lapNumber"]
            comp = next((l["compound"] for l in slist if l["compound"] != "UNKNOWN"), "UNKNOWN")

            if prev_compound is not None:
                pit_stops.append({"lap": start_lap, "fromCompound": prev_compound, "toCompound": comp, "stint": stint_num})
            prev_compound = comp

            timed = [l for l in slist if l["lapTimeSec"] is not None]
            non_pit = [l for l in timed if not l["isPit"]]
            base_pool = non_pit if non_pit else timed
            min_t = min((l["lapTimeSec"] for l in base_pool), default=None)
            clean_laps = [l for l in base_pool if l["lapTimeSec"] <= min_t * 1.08] if min_t is not None else []
            avg_sec = round(sum(l["lapTimeSec"] for l in clean_laps) / len(clean_laps), 3) if clean_laps else None

            deg_slope = 0.0
            if len(clean_laps) >= 2:
                ages = [float(l["tireAge"] if l["tireAge"] is not None else idx + 1) for idx, l in enumerate(clean_laps)]
                times = [float(l["lapTimeSec"]) for l in clean_laps]
                deg_slope = linear_slope(ages, times)
                if deg_slope != 0.0 or len(clean_laps) >= 3:
                    slopes_weighted.append((deg_slope, len(clean_laps)))

            stints_out.append({
                "stint": stint_num, "compound": comp, "startLap": start_lap, "endLap": end_lap,
                "numLaps": len(slist), "cleanLaps": len(clean_laps),
                "avgLapTime": format_lap_time(avg_sec) if avg_sec else "-",
                "avgLapSec": avg_sec, "degradationPerLap": deg_slope,
            })

            for idx, l in enumerate(slist):
                if l["lapTimeSec"] is None:
                    continue
                is_outlier = bool(min_t is not None and l["lapTimeSec"] > min_t * 1.08)
                lap_points.append({
                    "lapNumber": l["lapNumber"],
                    "tireAge": l["tireAge"] if l["tireAge"] is not None else idx + 1,
                    "lapTimeSec": l["lapTimeSec"], "lapTime": l["lapTime"],
                    "compound": l["compound"], "stint": stint_num,
                    "isPit": l["isPit"], "isOutlier": is_outlier,
                })

        if slopes_weighted:
            total_w = sum(w for _, w in slopes_weighted)
            overall_deg = round(sum(s * w for s, w in slopes_weighted) / total_w, 3)
        else:
            clean_all = [p for p in lap_points if not p["isPit"] and not p["isOutlier"]]
            overall_deg = linear_slope([float(p["tireAge"]) for p in clean_all], [float(p["lapTimeSec"]) for p in clean_all]) if len(clean_all) >= 2 else 0.0

        return {
            "driver": laps_data["driver"], "fullName": laps_data["fullName"], "teamColor": laps_data["teamColor"],
            "stints": stints_out, "pitStops": pit_stops,
            "overallDegradationPerLap": overall_deg, "lapPoints": lap_points,
        }

    def get_comparison(self, driver1: str, driver2: str) -> Dict[str, Any]:
        self._ensure_default_if_empty()
        d1 = str(driver1).strip().upper()
        d2 = str(driver2).strip().upper()
        track_len = (self._overview_cache or {}).get("sessionInfo", {}).get("trackLengthKm", 4.318)
        tel_cmp = self.get_telemetry_comparison(d1, "fastest", d2, "fastest")
        drivers_map = {d["code"]: d for d in self.get_drivers()}

        def build_stats(code: str, speed_key: str) -> Dict[str, Any]:
            laps_info = self.get_laps(code)
            meta = drivers_map.get(code, {})
            speeds = [p[speed_key] for p in tel_cmp["telemetry"]]
            top_speed = round(max(speeds), 1) if speeds else None
            avg_speed = round(sum(speeds) / len(speeds), 1) if speeds else None
            num_laps = len(laps_info["laps"])
            pb = laps_info["personalBest"]
            return {
                "code": code, "fullName": meta.get("fullName", code), "team": meta.get("team", ""),
                "color": meta.get("color", "#E10600"), "number": meta.get("number", ""),
                "topSpeed": top_speed, "avgSpeed": avg_speed,
                "fastestLap": format_lap_time(pb["lapSec"]) if pb["lapSec"] else "-",
                "fastestLapSec": pb["lapSec"],
                "bestS1": format_lap_time(pb["s1Sec"]) if pb["s1Sec"] else "-", "bestS1Sec": pb["s1Sec"],
                "bestS2": format_lap_time(pb["s2Sec"]) if pb["s2Sec"] else "-", "bestS2Sec": pb["s2Sec"],
                "bestS3": format_lap_time(pb["s3Sec"]) if pb["s3Sec"] else "-", "bestS3Sec": pb["s3Sec"],
                "numLaps": num_laps, "totalDistanceKm": round(num_laps * float(track_len or 4.318), 2),
            }

        return {
            "driver1": build_stats(d1, "d1Speed"),
            "driver2": build_stats(d2, "d2Speed"),
            "cornerAnalysis": tel_cmp["cornerAnalysis"],
        }


f1_service = F1Service()
