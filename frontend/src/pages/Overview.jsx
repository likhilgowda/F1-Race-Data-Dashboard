import React, { useMemo } from 'react';
import { Droplets, Flag, Gauge, MapPin, Thermometer, Trophy, Wind, Zap } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import { getCompoundStyle } from '../api';

function speedToColor(speed, minS, maxS) {
  if (maxS <= minS) return '#E10600';
  const ratio = Math.max(0, Math.min(1, (speed - minS) / (maxS - minS)));
  if (ratio < 0.5) {
    const t = ratio * 2;
    return `rgb(239, ${Math.round(68 + t * 132)}, ${Math.round(68 - t * 30)})`;
  }
  const t = (ratio - 0.5) * 2;
  return `rgb(${Math.round(239 - t * 205)}, ${Math.round(200 + t * 11)}, ${Math.round(38 + t * 200)})`;
}

export default function Overview({ overview, driver1, driver2, onSelectDriver }) {
  const info = overview?.sessionInfo || {};
  const fastest = overview?.fastestLap || {};
  const lapTable = overview?.lapTable || [];
  const trackMap = overview?.trackMap || { points: [], corners: [] };

  const trackSegments = useMemo(() => {
    const pts = trackMap.points || [];
    if (pts.length < 2) return [];
    const speeds = pts.map((p) => p.speed || 200);
    const minS = Math.min(...speeds);
    const maxS = Math.max(...speeds);
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: speedToColor((a.speed + b.speed) / 2, minS, maxS) });
    }
    const last = pts[pts.length - 1];
    const first = pts[0];
    if (Math.hypot(last.x - first.x, last.y - first.y) < 120) {
      segs.push({ x1: last.x, y1: last.y, x2: first.x, y2: first.y, color: speedToColor(first.speed, minS, maxS) });
    }
    return segs;
  }, [trackMap.points]);

  const infoCards = [
    { label: 'Circuit', value: info.eventName || '-', sub: info.location ? `${info.location}, ${info.country}` : info.sessionName, icon: MapPin, accent: 'text-[#E10600]' },
    { label: 'Track Length', value: info.trackLengthKm ? `${info.trackLengthKm.toFixed(3)} km` : '-', sub: `${info.totalCorners || 0} Corners - ${info.sessionName || info.sessionType || ''}`, icon: Flag, accent: 'text-sky-400' },
    { label: 'Air Temp', value: info.airTemp !== null && info.airTemp !== undefined ? `${info.airTemp}°C` : '-', sub: info.rainfall ? 'Wet conditions' : 'Dry air conditions', icon: Thermometer, accent: 'text-amber-400' },
    { label: 'Track Temp', value: info.trackTemp !== null && info.trackTemp !== undefined ? `${info.trackTemp}°C` : '-', sub: 'Asphalt surface temp', icon: Gauge, accent: 'text-orange-400' },
    { label: 'Humidity', value: info.humidity !== null && info.humidity !== undefined ? `${info.humidity}%` : '-', sub: 'Relative humidity', icon: Droplets, accent: 'text-cyan-400' },
    { label: 'Wind', value: info.windSpeed !== null && info.windSpeed !== undefined ? `${info.windSpeed} m/s` : '-', sub: info.windDirection !== null && info.windDirection !== undefined ? `Heading ${info.windDirection}°` : 'Track wind', icon: Wind, accent: 'text-emerald-400' },
  ];
  const fastestCompound = getCompoundStyle(fastest.compound);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {infoCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-xl bg-[#121318] border border-[#262936] p-4 flex flex-col justify-between hover:border-zinc-600 transition">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">{c.label}</span>
                <Icon className={`w-4 h-4 ${c.accent}`} />
              </div>
              <div className="mt-2 text-lg sm:text-xl font-bold text-white truncate tabular-nums">{c.value}</div>
              <div className="mt-1 text-[11px] text-zinc-400 truncate">{c.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl bg-gradient-to-r from-[#171923] via-[#121318] to-[#171923] border border-[#262936] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg" style={{ borderLeftWidth: '4px', borderLeftColor: fastest.teamColor || '#E10600' }}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/15 border border-purple-500/40 flex items-center justify-center">
            <Trophy className="w-6 h-6 text-purple-400" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-purple-400 font-bold">
              Session Fastest Lap · {info.year} {info.eventName} ({info.sessionType})
            </div>
            <div className="flex items-center gap-2.5 mt-1 flex-wrap">
              <span className="px-2 py-0.5 rounded font-display font-bold text-sm" style={{ backgroundColor: `${fastest.teamColor || '#E10600'}28`, color: '#fff', border: `1px solid ${fastest.teamColor || '#E10600'}80` }}>
                {fastest.driver}
              </span>
              <span className="text-xl font-bold text-white">{fastest.fullName}</span>
              <span className="text-sm text-zinc-400">{fastest.team}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Lap Time</div>
            <div className="text-2xl sm:text-3xl font-mono font-extrabold text-purple-300 tabular-nums">{fastest.lapTime || '-'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-400 flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-400" /> Top Speed</div>
            <div className="text-2xl sm:text-3xl font-mono font-extrabold text-white tabular-nums">{fastest.topSpeed ? `${fastest.topSpeed} km/h` : '-'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Compound</div>
            <span className={`mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${fastestCompound.bg} ${fastestCompound.text} ${fastestCompound.border}`}>{fastest.compound || '-'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <ChartCard title="Classification & Best Laps" subtitle="Click a driver row to compare as Driver 1 or Driver 2" className="lg:col-span-7">
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#161820] z-10">
                <tr className="border-b border-[#262936] text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 px-3">Pos</th>
                  <th className="py-2.5 px-3">Driver</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">Team</th>
                  <th className="py-2.5 px-3 text-right">Best Lap</th>
                  <th className="py-2.5 px-3 text-right">Gap</th>
                  <th className="py-2.5 px-3 text-center">Tire</th>
                  <th className="py-2.5 px-3 text-right hidden md:table-cell">Top Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E212B] text-sm">
                {lapTable.map((row) => {
                  const comp = getCompoundStyle(row.compound);
                  const isD1 = row.driver === driver1;
                  const isD2 = row.driver === driver2;
                  return (
                    <tr key={row.driver} onClick={() => onSelectDriver && onSelectDriver(row.driver)} className={`cursor-pointer transition hover:bg-[#1B1E28] ${isD1 || isD2 ? 'bg-[#1A1C26]' : ''}`}>
                      <td className="py-2.5 px-3 font-mono font-bold text-zinc-300 tabular-nums">{row.position}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="w-1 h-5 rounded-full" style={{ backgroundColor: row.teamColor }} />
                          <span className="font-bold text-white">{row.driver}</span>
                          {isD1 && <span className="text-[10px] px-1.5 rounded bg-[#E10600]/25 text-red-300 border border-[#E10600]/50 font-bold">D1</span>}
                          {isD2 && <span className="text-[10px] px-1.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 font-bold">D2</span>}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-zinc-400 text-xs hidden sm:table-cell">{row.team}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-white tabular-nums">{row.bestLapTime}</td>
                      <td className={`py-2.5 px-3 text-right font-mono text-xs tabular-nums ${row.position === 1 ? 'text-purple-400 font-bold' : 'text-zinc-300'}`}>{row.gapStr}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${comp.bg} ${comp.text} ${comp.border}`}>{row.compound}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-zinc-300 tabular-nums hidden md:table-cell">{row.topSpeed ? `${row.topSpeed} km/h` : '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="Circuit & Racing Line" subtitle="Speed-colored racing line with official corner markers" className="lg:col-span-5" rightSlot={<div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono"><span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Slow</span><span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-yellow-400" /> Mid</span><span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Fast</span></div>}>
          {trackSegments.length > 0 ? (
            <div className="flex flex-col items-center">
              <svg viewBox="0 0 1000 1000" className="w-full max-h-[450px] bg-[#0B0C10] rounded-lg border border-[#1E212B]">
                {trackSegments.map((s, idx) => <line key={`bg-${idx}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#242736" strokeWidth="22" strokeLinecap="round" />)}
                {trackSegments.map((s, idx) => <line key={`fg-${idx}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.color} strokeWidth="9" strokeLinecap="round" />)}
                {trackMap.points?.[0] && (
                  <g>
                    <circle cx={trackMap.points[0].x} cy={trackMap.points[0].y} r="14" fill="#E10600" stroke="#FFFFFF" strokeWidth="3" />
                    <text x={trackMap.points[0].x} y={trackMap.points[0].y + 34} textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="bold" fontFamily="JetBrains Mono, monospace">S/F</text>
                  </g>
                )}
                {(trackMap.corners || []).map((c) => (
                  <g key={c.label}>
                    <circle cx={c.x} cy={c.y} r="17" fill="#121318" stroke="#E10600" strokeWidth="2.5" />
                    <text x={c.x} y={c.y + 6} textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="bold" fontFamily="JetBrains Mono, monospace">{c.number}{c.letter || ''}</text>
                  </g>
                ))}
              </svg>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {(trackMap.corners || []).map((c) => (
                  <span key={c.label} className="px-2 py-0.5 rounded bg-[#181A22] border border-[#262936] text-[11px] font-mono text-zinc-300">
                    <strong className="text-[#E10600]">{c.label}</strong> · {Math.round(c.distance)}m
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[360px] flex items-center justify-center text-zinc-500 text-sm">Track GPS coordinates unavailable for this session.</div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
