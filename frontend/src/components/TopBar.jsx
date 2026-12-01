import React from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  Flame,
  Gauge,
  GitCompare,
  Layers,
  Loader2,
  Play,
  Timer,
  TrendingUp,
} from 'lucide-react';

const YEARS = [2021, 2022, 2023, 2024];
const SESSIONS = [
  { value: 'FP1', label: 'FP1' },
  { value: 'FP2', label: 'FP2' },
  { value: 'FP3', label: 'FP3' },
  { value: 'Q', label: 'Q (Qualifying)' },
  { value: 'R', label: 'R (Race)' },
];

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: Layers },
  { id: 'telemetry', label: 'Telemetry', icon: Gauge },
  { id: 'laps', label: 'Lap-by-Lap', icon: Timer },
  { id: 'tires', label: 'Tire Degradation', icon: Flame },
  { id: 'evolution', label: 'Track Evolution', icon: TrendingUp },
  { id: 'comparison', label: 'Driver Comparison', icon: GitCompare },
];

export default function TopBar({
  year,
  setYear,
  event,
  setEvent,
  events,
  sessionType,
  setSessionType,
  driver1,
  setDriver1,
  driver2,
  setDriver2,
  drivers,
  onLoadData,
  loading,
  activePage,
  setActivePage,
  demoMode,
  loadError,
  onToggleDemo,
}) {
  const d1Meta = drivers.find((d) => d.code === driver1);
  const d2Meta = drivers.find((d) => d.code === driver2);

  return (
    <header className="sticky top-0 z-40 bg-[#0A0A0C]/95 backdrop-blur-md border-b border-[#262936]">
      {/* Top red F1 accent stripe */}
      <div className="h-1 w-full bg-gradient-to-r from-[#E10600] via-[#FF2A1F] to-[#E10600]" />

      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-3">
        {/* Controls Row */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="px-2.5 py-1 rounded bg-[#E10600] text-white font-display font-black text-sm tracking-widest italic shadow-md shadow-red-900/30">
                F1
              </div>
              <div>
                <h1 className="font-display font-extrabold text-sm sm:text-base tracking-wider uppercase text-white leading-none">
                  PitWall Telemetry
                </h1>
                <p className="text-[11px] text-zinc-400 tracking-wide mt-0.5">
                  Race Engineering &amp; Performance Analytics
                </p>
              </div>
            </div>

            {demoMode && (
              <button
                onClick={onToggleDemo}
                title="Click to retry live FastF1 session"
                className="xl:hidden flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold"
              >
                <Database className="w-3.5 h-3.5" />
                Demo Mode
              </button>
            )}
          </div>

          {/* Session + Driver Controls */}
          <div className="flex flex-wrap items-end gap-2 sm:gap-2.5">
            {/* Year */}
            <div className="flex flex-col">
              <label className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1 font-semibold">
                Year
              </label>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="h-9 px-2.5 rounded-lg bg-[#14161D] border border-[#2A2D3D] text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#E10600]"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Event */}
            <div className="flex flex-col min-w-[175px] flex-1 sm:flex-initial">
              <label className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1 font-semibold">
                Grand Prix
              </label>
              <select
                value={event}
                onChange={(e) => setEvent(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-[#14161D] border border-[#2A2D3D] text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#E10600]"
              >
                {events.map((ev) => (
                  <option key={ev.name} value={ev.name}>
                    {ev.round ? `R${ev.round} · ` : ''}
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Session */}
            <div className="flex flex-col">
              <label className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1 font-semibold">
                Session
              </label>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-[#14161D] border border-[#2A2D3D] text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#E10600]"
              >
                {SESSIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Driver 1 */}
            <div className="flex flex-col">
              <label className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1 font-semibold flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: d1Meta?.color || '#3671C6' }}
                />
                Driver 1
              </label>
              <select
                value={driver1}
                onChange={(e) => setDriver1(e.target.value)}
                style={{ borderLeftWidth: '3px', borderLeftColor: d1Meta?.color || '#3671C6' }}
                className="h-9 px-2.5 rounded-lg bg-[#14161D] border border-[#2A2D3D] text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#E10600]"
              >
                {drivers.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.team}
                  </option>
                ))}
              </select>
            </div>

            {/* Driver 2 */}
            <div className="flex flex-col">
              <label className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1 font-semibold flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: d2Meta?.color || '#6CD3BF' }}
                />
                Driver 2
              </label>
              <select
                value={driver2}
                onChange={(e) => setDriver2(e.target.value)}
                style={{ borderLeftWidth: '3px', borderLeftColor: d2Meta?.color || '#6CD3BF' }}
                className="h-9 px-2.5 rounded-lg bg-[#14161D] border border-[#2A2D3D] text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#E10600]"
              >
                {drivers.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.team}
                  </option>
                ))}
              </select>
            </div>

            {/* Load Button */}
            <button
              onClick={onLoadData}
              disabled={loading}
              className="h-9 px-4 rounded-lg bg-[#E10600] hover:bg-[#FF1E14] disabled:opacity-60 text-white text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 transition shadow-md shadow-red-950/40"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading telemetry...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Load Data</span>
                </>
              )}
            </button>

            {demoMode && (
              <button
                onClick={onToggleDemo}
                title="Demo Mode active — click to retry live FastF1"
                className="hidden xl:flex h-9 items-center gap-1.5 px-3 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition"
              >
                <Database className="w-3.5 h-3.5" />
                Demo Mode
              </button>
            )}
          </div>
        </div>

        {/* Loading Banner */}
        {loading && (
          <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-[#E10600]/15 border border-[#E10600]/40 flex items-center gap-2 text-xs text-red-200 font-semibold">
            <Activity className="w-4 h-4 text-[#E10600] animate-pulse" />
            <span>Loading telemetry... Fetching &amp; caching FastF1 timing, car telemetry, and weather data.</span>
          </div>
        )}

        {/* Fallback / Error Banner */}
        {loadError && (
          <div className="mt-2.5 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong className="text-amber-300">Notice:</strong> {loadError}{' '}
                {demoMode && '— Showing Demo Mode with cached 2023 Austrian GP Qualifying sample data.'}
              </span>
            </div>
            {demoMode && (
              <button
                onClick={onLoadData}
                className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold"
              >
                Retry Live FastF1
              </button>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <nav className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 whitespace-nowrap transition ${
                  active
                    ? 'bg-[#E10600] text-white shadow-sm shadow-red-950/50'
                    : 'text-zinc-400 hover:text-white hover:bg-[#171921]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
