"""
Pure-Python numerical helpers (interpolation, linear regression, formatting)
so cached sessions load in milliseconds without importing numpy/pandas.
"""
import math
from typing import Any, Dict, List, Optional, Sequence, Tuple


def format_lap_time(sec: Optional[float]) -> str:
    if sec is None:
        return "-"
    mins = int(sec // 60)
    rem = sec - mins * 60
    if mins > 0:
        return f"{mins}:{rem:06.3f}"
    return f"{rem:.3f}"


def linear_interp(x_new: Sequence[float], xp: Sequence[float], fp: Sequence[float]) -> List[float]:
    """Piecewise linear interpolation equivalent to numpy.interp."""
    n = len(xp)
    if n == 0:
        return [0.0] * len(x_new)
    if n == 1:
        return [float(fp[0])] * len(x_new)

    out: List[float] = []
    j = 0
    for x in x_new:
        if x <= xp[0]:
            out.append(float(fp[0]))
            continue
        if x >= xp[-1]:
            out.append(float(fp[-1]))
            continue
        while j < n - 2 and xp[j + 1] < x:
            j += 1
        x0, x1 = xp[j], xp[j + 1]
        y0, y1 = fp[j], fp[j + 1]
        if x1 == x0:
            out.append(float(y0))
        else:
            t = (x - x0) / (x1 - x0)
            out.append(float(y0 + t * (y1 - y0)))
    return out


def nearest_interp(x_new: Sequence[float], xp: Sequence[float], fp: Sequence[float]) -> List[float]:
    """Nearest-left lookup for step signals like gear and DRS."""
    n = len(xp)
    if n == 0:
        return [0.0] * len(x_new)
    out: List[float] = []
    j = 0
    for x in x_new:
        while j < n - 1 and xp[j + 1] <= x:
            j += 1
        out.append(float(fp[j]))
    return out


def linear_slope(xs: Sequence[float], ys: Sequence[float]) -> float:
    """Ordinary least squares slope (seconds per lap)."""
    n = len(xs)
    if n < 2:
        return 0.0
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den = sum((x - mx) ** 2 for x in xs)
    if den <= 1e-12:
        return 0.0
    return round(num / den, 3)


def linspace(start: float, stop: float, num: int) -> List[float]:
    if num <= 1:
        return [float(start)]
    step = (stop - start) / (num - 1)
    return [start + i * step for i in range(num)]


def derive_corners_from_telemetry(points: List[Dict[str, Any]], track_pts: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Fallback corner detector from speed local minima if MultiViewer circuit info times out."""
    if len(points) < 20:
        return []
    speeds = [p["speed"] for p in points]
    dists = [p["distance"] for p in points]
    corners: List[Dict[str, Any]] = []
    last_d = -300.0
    num = 1
    for i in range(3, len(speeds) - 3):
        window = speeds[i - 3 : i + 4]
        if speeds[i] == min(window) and speeds[i] < 265 and (dists[i] - last_d) >= 180.0:
            last_d = dists[i]
            # Find closest track map point
            x, y = 500.0, 500.0
            if track_pts:
                best = min(track_pts, key=lambda tp: abs(tp.get("distance", 0.0) - dists[i]))
                x, y = best["x"], best["y"]
            corners.append({
                "number": num,
                "letter": "",
                "label": f"T{num}",
                "name": f"Turn {num}",
                "distance": round(dists[i], 1),
                "angle": 0.0,
                "x": x,
                "y": y,
            })
            num += 1
    return corners
