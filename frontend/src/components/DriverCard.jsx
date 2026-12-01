import React from 'react';

export default function DriverCard({ driver, label, stats = [], highlightColor }) {
  if (!driver) return null;
  const accent = highlightColor || driver.color || '#E10600';

  return (
    <div
      className="rounded-xl bg-[#121318] border border-[#262936] overflow-hidden shadow-lg"
      style={{ borderTopWidth: '3px', borderTopColor: accent }}
    >
      <div className="px-5 py-4 bg-gradient-to-r from-[#181A22] to-[#121318] flex items-center justify-between border-b border-[#262936]">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-lg flex items-center justify-center font-display font-extrabold text-sm tracking-wider border"
            style={{
              backgroundColor: `${accent}20`,
              borderColor: `${accent}66`,
              color: '#FFFFFF',
            }}
          >
            {driver.code}
          </div>
          <div>
            <div className="flex items-center gap-2">
              {label && (
                <span className="text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-semibold">
                  {label}
                </span>
              )}
              {driver.number && (
                <span className="text-xs font-mono text-zinc-400">#{driver.number}</span>
              )}
            </div>
            <h3 className="text-lg font-bold text-white leading-tight mt-0.5">
              {driver.fullName || driver.code}
            </h3>
            <p className="text-xs text-zinc-400">{driver.team}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Fastest Lap</div>
          <div className="text-lg sm:text-xl font-mono font-bold text-white tabular-nums">
            {driver.fastestLap || driver.bestLapTime || '-'}
          </div>
        </div>
      </div>

      {stats.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[#262936]">
          {stats.map((s) => (
            <div key={s.label} className="bg-[#121318] px-4 py-3">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">{s.label}</div>
              <div
                className={`text-base font-mono font-bold mt-0.5 tabular-nums ${
                  s.isWinner ? 'text-emerald-400' : 'text-white'
                }`}
              >
                {s.value ?? '-'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
