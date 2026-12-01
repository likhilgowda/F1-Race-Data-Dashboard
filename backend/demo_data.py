"""
Realistic cached sample dataset for Demo Mode (2023 Austrian GP - Qualifying).
Used automatically as a fallback if FastF1 fails to load live data.
"""
import math
from typing import Dict, Any, List


RED_BULL_RING_CORNERS = [
    {"number": 1, "letter": "", "label": "T1", "name": "Turn 1 (Niki Lauda)", "distance": 420.0, "angle": 92.0, "apex_speed": 146.0, "entry_speed": 312.0, "exit_speed": 238.0, "gear": 3},
    {"number": 2, "letter": "", "label": "T2", "name": "Turn 2", "distance": 890.0, "angle": 15.0, "apex_speed": 292.0, "entry_speed": 298.0, "exit_speed": 308.0, "gear": 7},
    {"number": 3, "letter": "", "label": "T3", "name": "Turn 3 (Remus)", "distance": 1350.0, "angle": 115.0, "apex_speed": 84.0, "entry_speed": 318.0, "exit_speed": 182.0, "gear": 2},
    {"number": 4, "letter": "", "label": "T4", "name": "Turn 4 (Schlossgold)", "distance": 2160.0, "angle": 98.0, "apex_speed": 124.0, "entry_speed": 314.0, "exit_speed": 212.0, "gear": 3},
    {"number": 5, "letter": "", "label": "T5", "name": "Turn 5", "distance": 2520.0, "angle": 35.0, "apex_speed": 248.0, "entry_speed": 265.0, "exit_speed": 270.0, "gear": 6},
    {"number": 6, "letter": "", "label": "T6", "name": "Turn 6 (Rauch)", "distance": 2840.0, "angle": 62.0, "apex_speed": 210.0, "entry_speed": 284.0, "exit_speed": 242.0, "gear": 5},
    {"number": 7, "letter": "", "label": "T7", "name": "Turn 7", "distance": 3190.0, "angle": 55.0, "apex_speed": 225.0, "entry_speed": 278.0, "exit_speed": 254.0, "gear": 5},
    {"number": 8, "letter": "", "label": "T8", "name": "Turn 8", "distance": 3480.0, "angle": 25.0, "apex_speed": 276.0, "entry_speed": 286.0, "exit_speed": 292.0, "gear": 7},
    {"number": 9, "letter": "", "label": "T9", "name": "Turn 9 (Rindt)", "distance": 3760.0, "angle": 74.0, "apex_speed": 204.0, "entry_speed": 300.0, "exit_speed": 246.0, "gear": 5},
    {"number": 10, "letter": "", "label": "T10", "name": "Turn 10 (Red Bull)", "distance": 4050.0, "angle": 78.0, "apex_speed": 176.0, "entry_speed": 286.0, "exit_speed": 245.0, "gear": 4},
]

DEMO_DRIVERS = [
    {"code": "VER", "number": "1", "fullName": "Max Verstappen", "team": "Red Bull Racing", "color": "#3671C6", "bestLapSec": 64.391, "s1": 16.012, "s2": 28.590, "s3": 19.789, "topSpeed": 321.0, "compound": "SOFT", "tireAge": 2},
    {"code": "LEC", "number": "16", "fullName": "Charles Leclerc", "team": "Ferrari", "color": "#F91536", "bestLapSec": 64.439, "s1": 16.048, "s2": 28.612, "s3": 19.779, "topSpeed": 320.0, "compound": "SOFT", "tireAge": 2},
    {"code": "SAI", "number": "55", "fullName": "Carlos Sainz", "team": "Ferrari", "color": "#F91536", "bestLapSec": 64.581, "s1": 16.084, "s2": 28.645, "s3": 19.852, "topSpeed": 319.0, "compound": "SOFT", "tireAge": 2},
    {"code": "NOR", "number": "4", "fullName": "Lando Norris", "team": "McLaren", "color": "#F58020", "bestLapSec": 64.658, "s1": 16.105, "s2": 28.698, "s3": 19.855, "topSpeed": 317.0, "compound": "SOFT", "tireAge": 2},
    {"code": "HAM", "number": "44", "fullName": "Lewis Hamilton", "team": "Mercedes", "color": "#6CD3BF", "bestLapSec": 64.819, "s1": 16.142, "s2": 28.758, "s3": 19.919, "topSpeed": 316.0, "compound": "SOFT", "tireAge": 2},
    {"code": "STR", "number": "18", "fullName": "Lance Stroll", "team": "Aston Martin", "color": "#358C75", "bestLapSec": 64.893, "s1": 16.178, "s2": 28.789, "s3": 19.926, "topSpeed": 315.0, "compound": "SOFT", "tireAge": 2},
    {"code": "ALO", "number": "14", "fullName": "Fernando Alonso", "team": "Aston Martin", "color": "#358C75", "bestLapSec": 64.911, "s1": 16.165, "s2": 28.802, "s3": 19.944, "topSpeed": 316.0, "compound": "SOFT", "tireAge": 2},
    {"code": "HUL", "number": "27", "fullName": "Nico Hulkenberg", "team": "Haas F1 Team", "color": "#B6BABD", "bestLapSec": 65.090, "s1": 16.210, "s2": 28.880, "s3": 20.000, "topSpeed": 318.0, "compound": "SOFT", "tireAge": 2},
    {"code": "GAS", "number": "10", "fullName": "Pierre Gasly", "team": "Alpine", "color": "#2293D1", "bestLapSec": 65.170, "s1": 16.245, "s2": 28.912, "s3": 20.013, "topSpeed": 315.0, "compound": "SOFT", "tireAge": 2},
    {"code": "ALB", "number": "23", "fullName": "Alexander Albon", "team": "Williams", "color": "#37BEDD", "bestLapSec": 65.823, "s1": 16.380, "s2": 29.210, "s3": 20.233, "topSpeed": 322.0, "compound": "SOFT", "tireAge": 2},
    {"code": "RUS", "number": "63", "fullName": "George Russell", "team": "Mercedes", "color": "#6CD3BF", "bestLapSec": 65.428, "s1": 16.290, "s2": 29.021, "s3": 20.117, "topSpeed": 315.0, "compound": "SOFT", "tireAge": 3},
    {"code": "PER", "number": "11", "fullName": "Sergio Perez", "team": "Red Bull Racing", "color": "#3671C6", "bestLapSec": 65.534, "s1": 16.310, "s2": 29.070, "s3": 20.154, "topSpeed": 320.0, "compound": "SOFT", "tireAge": 3},
]

STATIC_SCHEDULES = {
    2021: ["Bahrain Grand Prix", "Emilia Romagna Grand Prix", "Portuguese Grand Prix", "Spanish Grand Prix", "Monaco Grand Prix", "Azerbaijan Grand Prix", "French Grand Prix", "Styrian Grand Prix", "Austrian Grand Prix", "British Grand Prix", "Hungarian Grand Prix", "Belgian Grand Prix", "Dutch Grand Prix", "Italian Grand Prix", "Russian Grand Prix", "Turkish Grand Prix", "United States Grand Prix", "Mexico City Grand Prix", "São Paulo Grand Prix", "Qatar Grand Prix", "Saudi Arabian Grand Prix", "Abu Dhabi Grand Prix"],
    2022: ["Bahrain Grand Prix", "Saudi Arabian Grand Prix", "Australian Grand Prix", "Emilia Romagna Grand Prix", "Miami Grand Prix", "Spanish Grand Prix", "Monaco Grand Prix", "Azerbaijan Grand Prix", "Canadian Grand Prix", "British Grand Prix", "Austrian Grand Prix", "French Grand Prix", "Hungarian Grand Prix", "Belgian Grand Prix", "Dutch Grand Prix", "Italian Grand Prix", "Singapore Grand Prix", "Japanese Grand Prix", "United States Grand Prix", "Mexico City Grand Prix", "São Paulo Grand Prix", "Abu Dhabi Grand Prix"],
    2023: ["Bahrain Grand Prix", "Saudi Arabian Grand Prix", "Australian Grand Prix", "Azerbaijan Grand Prix", "Miami Grand Prix", "Monaco Grand Prix", "Spanish Grand Prix", "Canadian Grand Prix", "Austrian Grand Prix", "British Grand Prix", "Hungarian Grand Prix", "Belgian Grand Prix", "Dutch Grand Prix", "Italian Grand Prix", "Singapore Grand Prix", "Japanese Grand Prix", "Qatar Grand Prix", "United States Grand Prix", "Mexico City Grand Prix", "São Paulo Grand Prix", "Las Vegas Grand Prix", "Abu Dhabi Grand Prix"],
    2024: ["Bahrain Grand Prix", "Saudi Arabian Grand Prix", "Australian Grand Prix", "Japanese Grand Prix", "Chinese Grand Prix", "Miami Grand Prix", "Emilia Romagna Grand Prix", "Monaco Grand Prix", "Canadian Grand Prix", "Spanish Grand Prix", "Austrian Grand Prix", "British Grand Prix", "Hungarian Grand Prix", "Belgian Grand Prix", "Dutch Grand Prix", "Italian Grand Prix", "Azerbaijan Grand Prix", "Singapore Grand Prix", "United States Grand Prix", "Mexico City Grand Prix", "São Paulo Grand Prix", "Las Vegas Grand Prix", "Qatar Grand Prix", "Abu Dhabi Grand Prix"],
}


def format_time(sec: float) -> str:
    if sec is None:
        return "-"
    mins = int(sec // 60)
    rem = sec - mins * 60
    if mins > 0:
        return f"{mins}:{rem:06.3f}"
    return f"{rem:.3f}"


def _build_track_xy() -> Dict[str, Any]:
    """Generate clean closed Red Bull Ring-inspired circuit coordinates (0..1000 SVG space)."""
    # Control points shaping Red Bull Ring clockwise/counter-clockwise layout
    waypoints = [
        (280, 760), (540, 760), (740, 755),  # Start/finish straight -> T1
        (780, 735), (775, 670),              # T1 exit
        (740, 490), (710, 310),              # Uphill run through T2
        (690, 175), (650, 155), (585, 195),  # T3 tight hairpin
        (420, 275), (275, 345),              # Straight to T4
        (235, 385), (265, 445),              # T4 Schlossgold
        (360, 455), (430, 485),              # T5
        (460, 560), (410, 625),              # T6 Rauch
        (310, 610), (225, 575),              # T7
        (170, 615), (165, 680),              # T8 -> T9
        (215, 730), (260, 755),              # T10 -> Main straight
    ]
    pts: List[Dict[str, float]] = []
    n = len(waypoints)
    samples_per_seg = 18
    for i in range(n):
        p0 = waypoints[(i - 1) % n]
        p1 = waypoints[i]
        p2 = waypoints[(i + 1) % n]
        p3 = waypoints[(i + 2) % n]
        for j in range(samples_per_seg):
            t = j / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            # Catmull-Rom spline
            x = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            y = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            pts.append({"x": round(x, 2), "y": round(y, 2)})

    track_len = 4318.0
    total_pts = len(pts)
    for idx, p in enumerate(pts):
        dist = (idx / total_pts) * track_len
        p["distance"] = round(dist, 1)
        # Approximate speed for coloring
        speed = 290.0
        for c in RED_BULL_RING_CORNERS:
            d = abs(dist - c["distance"])
            if d < 160:
                w = math.exp(-((d / 75.0) ** 2))
                speed = min(speed, 290.0 * (1 - w) + c["apex_speed"] * w)
        p["speed"] = round(speed, 1)

    corners_xy = []
    for c in RED_BULL_RING_CORNERS:
        idx = int((c["distance"] / track_len) * total_pts) % total_pts
        corners_xy.append({
            "number": c["number"],
            "letter": c["letter"],
            "label": c["label"],
            "name": c["name"],
            "distance": c["distance"],
            "angle": c["angle"],
            "x": pts[idx]["x"],
            "y": pts[idx]["y"],
        })

    return {"points": pts, "corners": corners_xy}


def generate_demo_telemetry(driver_code: str, lap_num: int = 12) -> Dict[str, Any]:
    """Generate physics-consistent telemetry along 4318m Red Bull Ring."""
    drv = next((d for d in DEMO_DRIVERS if d["code"] == driver_code), DEMO_DRIVERS[0])
    track_len = 4318.0
    step = 10.0
    n_pts = int(track_len / step) + 1
    pace_factor = 64.391 / drv["bestLapSec"]
    lap_offset = (abs((lap_num % 5) - 2)) * 0.006  # slight variance by lap
    seed_shift = (sum(ord(ch) for ch in driver_code) % 7) - 3

    points = []
    elapsed = 0.0
    drs_zones = [(100, 340), (500, 1210), (1470, 2030)]

    for i in range(n_pts):
        dist = round(i * step, 1)
        base_speed = 314.0 + (seed_shift * 0.6)
        throttle = 100.0
        brake = 0.0

        for c in RED_BULL_RING_CORNERS:
            d = dist - c["distance"]
            if -160.0 <= d <= 180.0:
                if d < 0:
                    # Braking / entry phase
                    w = math.exp(-((d / 55.0) ** 2))
                    apex = c["apex_speed"] * (pace_factor * (1 - lap_offset)) + (
                        1.5 if (driver_code == "VER" and c["number"] in (1, 6, 9, 10)) else -1.0
                    )
                    base_speed = min(base_speed, 315.0 * (1 - w) + apex * w)
                    if -115 <= d <= -15 and c["apex_speed"] < 240:
                        brake_peak = 100.0 if c["apex_speed"] < 160 else 72.0
                        brake = max(brake, brake_peak * math.sin(math.pi * (d + 115) / 100.0))
                        throttle = 0.0
                    elif -15 < d <= 0:
                        throttle = max(0.0, 20.0 * (1 + d / 15.0))
                        brake = max(0.0, 25.0 * (-d / 15.0))
                else:
                    # Exit acceleration phase
                    w = math.exp(-((d / 80.0) ** 2))
                    apex = c["apex_speed"] * (pace_factor * (1 - lap_offset)) + (
                        1.5 if (driver_code == "VER" and c["number"] in (1, 6, 9, 10)) else -1.0
                    )
                    base_speed = min(base_speed, 315.0 * (1 - w) + apex * w)
                    if d < 75:
                        throttle = min(100.0, 35.0 + 65.0 * (d / 75.0))

        speed = max(65.0, min(326.0, base_speed))
        # Gear from speed
        if speed < 95:
            gear = 2
        elif speed < 145:
            gear = 3
        elif speed < 188:
            gear = 4
        elif speed < 232:
            gear = 5
        elif speed < 270:
            gear = 6
        elif speed < 302:
            gear = 7
        else:
            gear = 8

        drs = 1 if any(z0 <= dist <= z1 for z0, z1 in drs_zones) and throttle > 90 else 0
        rpm = int(9500 + (speed / 325.0) * 2600)

        if i > 0:
            v_ms = max(15.0, speed / 3.6)
            elapsed += step / v_ms

        points.append({
            "distance": dist,
            "speed": round(speed, 1),
            "throttle": round(max(0.0, min(100.0, throttle)), 1),
            "brake": round(max(0.0, min(100.0, brake)), 1),
            "gear": gear,
            "drs": drs,
            "rpm": rpm,
            "timeSec": round(elapsed, 4),
        })

    # Scale elapsed time to match exact lap time
    target_lap_sec = drv["bestLapSec"] + lap_offset * 100.0
    if elapsed > 0:
        scale = target_lap_sec / elapsed
        for p in points:
            p["timeSec"] = round(p["timeSec"] * scale, 4)

    return {
        "driver": driver_code,
        "lap": lap_num,
        "lapTime": format_time(target_lap_sec),
        "lapTimeSec": round(target_lap_sec, 3),
        "compound": drv["compound"],
        "points": points,
        "corners": [
            {"number": c["number"], "letter": c["letter"], "label": c["label"], "name": c["name"], "distance": c["distance"]}
            for c in RED_BULL_RING_CORNERS
        ],
    }


def generate_demo_laps(driver_code: str) -> List[Dict[str, Any]]:
    """Generate realistic Qualifying & long-run laps with measurable tire degradation for a driver."""
    drv = next((d for d in DEMO_DRIVERS if d["code"] == driver_code), DEMO_DRIVERS[0])
    base = drv["bestLapSec"]
    s1_b, s2_b, s3_b = drv["s1"], drv["s2"], drv["s3"]
    deg_rate = 0.082 if driver_code == "VER" else 0.095

    # 16 laps across stints: includes a multi-lap stint on SOFT and MEDIUM so tire wear is clear
    patterns = [
        # (lapNum, type, delta, compound, tireAge, stint, pitOut, pitIn)
        (1, "OUT", 16.4, "MEDIUM", 1, 1, True, False),
        (2, "PUSH", 0.72, "MEDIUM", 2, 1, False, False),
        (3, "PUSH", 0.72 + deg_rate * 1, "MEDIUM", 3, 1, False, False),
        (4, "PUSH", 0.72 + deg_rate * 2, "MEDIUM", 4, 1, False, False),
        (5, "PUSH", 0.72 + deg_rate * 3, "MEDIUM", 5, 1, False, False),
        (6, "COOL", 15.2, "MEDIUM", 6, 1, False, True),
        (7, "OUT", 17.5, "SOFT", 1, 2, True, False),
        (8, "PUSH", 0.28, "SOFT", 2, 2, False, False),
        (9, "PUSH", 0.28 + (deg_rate + 0.025) * 1, "SOFT", 3, 2, False, False),
        (10, "PUSH", 0.28 + (deg_rate + 0.025) * 2, "SOFT", 4, 2, False, False),
        (11, "COOL", 15.8, "SOFT", 5, 2, False, True),
        (12, "OUT", 17.1, "SOFT", 1, 3, True, False),
        (13, "PUSH", 0.12, "SOFT", 2, 3, False, False),
        (14, "PUSH", 0.00, "SOFT", 3, 3, False, False),
        (15, "PUSH", 0.00 + (deg_rate + 0.03) * 1, "SOFT", 4, 3, False, False),
        (16, "COOL", 15.1, "SOFT", 5, 3, False, True),
    ]
    laps = []
    for ln, kind, delta, comp, age, stint, pout, pin in patterns:
        if kind == "PUSH":
            lt = round(base + delta, 3)
            s1 = round(s1_b + delta * 0.26, 3)
            s2 = round(s2_b + delta * 0.44, 3)
            s3 = round(lt - s1 - s2, 3)
            accurate = True
        else:
            lt = round(base + delta, 3)
            s1 = round(s1_b + delta * 0.28, 3)
            s2 = round(s2_b + delta * 0.42, 3)
            s3 = round(lt - s1 - s2, 3)
            accurate = False
        laps.append({
            "lapNumber": ln,
            "lapTime": format_time(lt),
            "lapTimeSec": lt,
            "s1": format_time(s1),
            "s1Sec": s1,
            "s2": format_time(s2),
            "s2Sec": s2,
            "s3": format_time(s3),
            "s3Sec": s3,
            "compound": comp,
            "tireAge": age,
            "stint": stint,
            "pitOut": pout,
            "pitIn": pin,
            "isPit": pout or pin,
            "isAccurate": accurate,
            "trackStatus": "1",
        })
    return laps


def get_demo_session_bundle() -> Dict[str, Any]:
    track = _build_track_xy()
    fastest = DEMO_DRIVERS[0]
    lap_table = []
    for idx, d in enumerate(sorted(DEMO_DRIVERS, key=lambda x: x["bestLapSec"]), start=1):
        gap = round(d["bestLapSec"] - fastest["bestLapSec"], 3)
        lap_table.append({
            "position": idx,
            "driver": d["code"],
            "number": d["number"],
            "fullName": d["fullName"],
            "team": d["team"],
            "teamColor": d["color"],
            "bestLapTime": format_time(d["bestLapSec"]),
            "bestLapSec": d["bestLapSec"],
            "gapToFastest": gap,
            "gapStr": "LEADER" if idx == 1 else f"+{gap:.3f}s",
            "compound": d["compound"],
            "tireAge": d["tireAge"],
            "totalLaps": 13,
            "topSpeed": d["topSpeed"],
        })

    weather_series = []
    track_evolution = []
    best_so_far = 65.64
    for i in range(18):
        t_min = round(i * 3.5, 1)
        track_temp = round(41.2 - i * 0.18 + math.sin(i * 0.4) * 0.3, 1)
        air_temp = round(26.8 - i * 0.07, 1)
        humidity = round(42.0 + i * 0.35, 1)
        wind = round(2.1 + math.cos(i * 0.5) * 0.5, 1)
        weather_series.append({
            "timeMin": t_min,
            "label": f"{int(t_min)}m",
            "trackTemp": track_temp,
            "airTemp": air_temp,
            "humidity": humidity,
            "windSpeed": wind,
            "windDirection": 215,
            "pressure": 938.4,
            "rainfall": False,
        })
        if i % 2 == 0 or i == 17:
            step_lap = round(65.636 - (i / 17.0) * 1.245, 3)
            best_so_far = min(best_so_far, step_lap)
            drv_pick = DEMO_DRIVERS[max(0, 4 - (i // 4))]
            track_evolution.append({
                "timeMin": t_min,
                "label": f"{int(t_min)}m",
                "lapTimeSec": best_so_far,
                "lapTime": format_time(best_so_far),
                "sampleLapSec": step_lap,
                "driver": drv_pick["code"] if i < 16 else "VER",
                "teamColor": drv_pick["color"] if i < 16 else "#3671C6",
                "lapNumber": max(2, i),
                "compound": "SOFT",
            })

    return {
        "sessionInfo": {
            "year": 2023,
            "eventName": "Austrian Grand Prix",
            "officialName": "FORMULA 1 ROLEX GROSSER PREIS VON ÖSTERREICH 2023",
            "location": "Spielberg",
            "country": "Austria",
            "sessionName": "Qualifying",
            "sessionType": "Q",
            "trackLengthKm": 4.318,
            "airTemp": 26.2,
            "trackTemp": 39.8,
            "humidity": 44.8,
            "windSpeed": 2.2,
            "windDirection": 215,
            "rainfall": False,
            "totalLaps": 156,
            "totalCorners": 10,
        },
        "fastestLap": {
            "driver": fastest["code"],
            "fullName": fastest["fullName"],
            "team": fastest["team"],
            "teamColor": fastest["color"],
            "lapTime": format_time(fastest["bestLapSec"]),
            "lapTimeSec": fastest["bestLapSec"],
            "lapNumber": 12,
            "topSpeed": fastest["topSpeed"],
            "compound": fastest["compound"],
        },
        "lapTable": lap_table,
        "trackMap": track,
        "weatherSeries": weather_series,
        "trackEvolution": track_evolution,
        "evolutionSummary": {
            "startLapSec": 65.636,
            "endLapSec": 64.391,
            "improvementSec": 1.245,
            "improvementNote": "Track improved by 1.245s from start to end",
            "startTrackTemp": 41.2,
            "endTrackTemp": 38.1,
            "tempChange": -3.1,
        },
    }
