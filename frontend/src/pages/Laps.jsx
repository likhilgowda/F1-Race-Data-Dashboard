import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Loader2 } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import { api, formatSeconds, getCompoundStyle } from '../api';

function sectorCellClass(status) {
  if (status === 'purple') {
    return 'text-purple-300 bg-purple-500/20 border border-purple-500/40 font-bold rounded px-1.5 py-0.5';
  }
  if (status === 'green') {
    return 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 font-bold rounded px-1.5 py-0.5';
  }
  return 'text-zinc-200';
}

export default function Laps({ driver1, driver2, drivers, sessionKey }) {
  const [d1Data, setD1Data] = useState(null);
  const [d2Data, setD2Data] = useState(null);
  const [activeTab, setActiveTab] = useState('d1');
  const [hideOutliers, setHideOutliers] = useState(true);
  const [loading, setLoading] = useState(false);

  const d1Meta = drivers.find((d) => d.code === driver1) || { color: '#3671C6' };
  const d2Meta = drivers.find((d) => d.code === driver2) || { color: '#6CD3BF' };
  const d1Color = d1Meta.color || '#3671C6';
  const d2Color = d1Meta.color === d2Meta.color ? '#F97316' : d2Meta.color || '#6CD3BF';

  useEffect(() => {
    if (!driver1 || !driver2) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([api.getLaps(driver1), api.getLaps(driver2)])
      .then(([res1, res2]) => {
        if (!cancelled) {
          setD1Data(res1);
          setD2Data(res2);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [driver1, driver2, sessionKey]);

  const chartData = useMemo(() => {
    const l1 = d1Data?.laps || [];
    const l2 = d2Data?.laps || [];
    const minValid = Math.min(
      ...l1.filter((l) => l.lapTimeSec).map((l) => l.lapTimeSec),
      ...l2.filter((l) => l.lapTimeSec).map((l) => l.lapTimeSec),
      9999
    );
    const maxAllowed = hideOutliers && minValid < 9999 ? minValid * 1.1 : 99999;

    const map = new Map();
    l1.forEach((l) => {
      if (!l.lapTimeSec || l.lapTimeSec > maxAllowed) return;
      map.set(l.lapNumber, { lapNumber: l.lapNumber, [driver1]: l.lapTimeSec });
    });
    l2.forEach((l) => {
      if (!l.lapTimeSec || l.lapTimeSec > maxAllowed) return;
      const cur = map.get(l.lapNumber) || { lapNumber: l.lapNumber };
      cur[driver2] = l.lapTimeSec;
      map.set(l.lapNumber, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.lapNumber - b.lapNumber);
  }, [d1Data, d2Data, driver1, driver2, hideOutliers]);

  const activeLaps = (activeTab === 'd1' ? d1Data?.laps : d2Data?.laps) || [];
  const activeCode = activeTab === 'd1' ? driver1 : driver2;

  if (loading) {
    return (
      <div className="p-8 rounded-xl bg-[#121318] border border-[#262936] flex items-center justify-center gap-3 text-sm text-zinc-300">
        <Loader2 className="w-5 h-5 text-[#E10600] animate-spin" />
        Loading lap-by-lap sector timing...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Lap Time vs Lap Number Chart */}
      <ChartCard
        title="Lap Time Progression"
        subtitle={`${driver1} vs ${driver2} — Lap Time vs Lap Number`}
        rightSlot={
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideOutliers}
              onChange={(e) => setHideOutliers(e.target.checked)}
              className="accent-[#E10600] rounded"
            />
            Filter out-laps / cool-down laps
          </label>
        }
      >
        <div className="h-[280px] sm:h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 5, bottom: 5 }}>
              <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
              <XAxis
                dataKey="lapNumber"
                stroke="#9CA3AF"
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                tickFormatter={(v) => `L${v}`}
              />
              <YAxis
                domain={['auto', 'auto']}
                stroke="#9CA3AF"
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                tickFormatter={(v) => formatSeconds(v)}
                width={68}
              />
              <Tooltip
                formatter={(val, name) => [formatSeconds(val), name]}
                labelFormatter={(l) => `Lap ${l}`}
                contentStyle={{
                  backgroundColor: '#0D0E13',
                  borderColor: '#2E3244',
                  borderRadius: '8px',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey={driver1}
                stroke={d1Color}
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey={driver2}
                stroke={d2Color}
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Lap-by-Lap Sector Table */}
      <ChartCard
        title={`Lap & Sector Timing — ${activeCode}`}
        subtitle="Purple = Session Fastest · Green = Personal Best"
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('d1')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                activeTab === 'd1'
                  ? 'bg-[#E10600] border-[#E10600] text-white'
                  : 'bg-[#171921] border-[#262936] text-zinc-400 hover:text-white'
              }`}
            >
              {driver1}
            </button>
            <button
              onClick={() => setActiveTab('d2')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                activeTab === 'd2'
                  ? 'bg-[#E10600] border-[#E10600] text-white'
                  : 'bg-[#171921] border-[#262936] text-zinc-400 hover:text-white'
              }`}
            >
              {driver2}
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#262936] text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-2.5 px-3">Lap</th>
                <th className="py-2.5 px-3">Lap Time</th>
                <th className="py-2.5 px-3">Sector 1</th>
                <th className="py-2.5 px-3">Sector 2</th>
                <th className="py-2.5 px-3">Sector 3</th>
                <th className="py-2.5 px-3 text-center">Tire</th>
                <th className="py-2.5 px-3 text-center">Tire Age</th>
                <th className="py-2.5 px-3 text-center">Pit?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E212B] text-xs sm:text-sm font-mono tabular-nums">
              {activeLaps.map((l) => {
                const comp = getCompoundStyle(l.compound);
                return (
                  <tr key={l.lapNumber} className="hover:bg-[#181A24] transition">
                    <td className="py-2.5 px-3 font-bold text-zinc-300">{l.lapNumber}</td>
                    <td className="py-2.5 px-3">
                      <span className={sectorCellClass(l.lapStatus)}>{l.lapTime}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={sectorCellClass(l.s1Status)}>{l.s1}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={sectorCellClass(l.s2Status)}>{l.s2}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={sectorCellClass(l.s3Status)}>{l.s3}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${comp.bg} ${comp.text} ${comp.border}`}
                      >
                        {l.compound}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center text-zinc-300">
                      {l.tireAge ?? '-'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {l.isPit ? (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">
                          {l.pitIn && l.pitOut ? 'IN/OUT' : l.pitIn ? 'PIT IN' : 'PIT OUT'}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
