const API_BASE =
  import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : import.meta.env.DEV
    ? 'http://localhost:8000'
    : '';

async function fetchJson(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getSessions: (year) => fetchJson(`/api/sessions?year=${encodeURIComponent(year)}`),
  loadSession: (year, event, session, demo = false) =>
    fetchJson(
      `/api/load?year=${encodeURIComponent(year)}&event=${encodeURIComponent(event)}&session=${encodeURIComponent(session)}&demo=${demo}`
    ),
  getDrivers: () => fetchJson('/api/drivers'),
  getTelemetry: (driver, lap = 'fastest') =>
    fetchJson(`/api/telemetry?driver=${encodeURIComponent(driver)}&lap=${encodeURIComponent(lap)}`),
  getTelemetryCompare: (driver1, lap1, driver2, lap2) =>
    fetchJson(
      `/api/telemetry/compare?driver1=${encodeURIComponent(driver1)}&lap1=${encodeURIComponent(
        lap1
      )}&driver2=${encodeURIComponent(driver2)}&lap2=${encodeURIComponent(lap2)}`
    ),
  getLaps: (driver) => fetchJson(`/api/laps?driver=${encodeURIComponent(driver)}`),
  getTires: (driver) => fetchJson(`/api/tires?driver=${encodeURIComponent(driver)}`),
  getWeather: () => fetchJson('/api/weather'),
  getComparison: (driver1, driver2) =>
    fetchJson(
      `/api/comparison?driver1=${encodeURIComponent(driver1)}&driver2=${encodeURIComponent(driver2)}`
    ),
};

export const COMPOUND_COLORS = {
  SOFT: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/50', hex: '#EF4444', short: 'S' },
  MEDIUM: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/50', hex: '#EAB308', short: 'M' },
  HARD: { bg: 'bg-zinc-200/15', text: 'text-zinc-100', border: 'border-zinc-300/40', hex: '#E5E7EB', short: 'H' },
  INTERMEDIATE: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/50', hex: '#22C55E', short: 'I' },
  WET: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/50', hex: '#3B82F6', short: 'W' },
  UNKNOWN: { bg: 'bg-zinc-700/30', text: 'text-zinc-400', border: 'border-zinc-600/40', hex: '#9CA3AF', short: '?' },
};

export function getCompoundStyle(compound) {
  const key = (compound || 'UNKNOWN').toUpperCase();
  return COMPOUND_COLORS[key] || COMPOUND_COLORS.UNKNOWN;
}

export function formatSeconds(sec) {
  if (sec === null || sec === undefined || Number.isNaN(sec)) return '-';
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  if (mins > 0) {
    return `${mins}:${rem.toFixed(3).padStart(6, '0')}`;
  }
  return rem.toFixed(3);
}
