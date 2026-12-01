import React, { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Flame, Loader2 } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import { api, formatSeconds, getCompoundStyle } from '../api';

export default function Tires({ driver1, driver2, sessionKey }) {
  const [t1, setT1] = useState(null);
  const [t2, setT2] = useState(null);
  const [activeDriver, setActiveDriver] = useState('d1');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!driver1 || !driver2) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([api.getTires(driver1), api.getTires(driver2)])
      .then(([res1, res2]) => {
        if (!cancelled) {
          setT1(res1);
          setT2(res2);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [driver1, driver2, sessionKey]);

  const current = activeDriver === 'd1' ? t1 : t2;
  const activeCode = activeDriver === 'd1' ? driver1 : driver2;

  const { ageSeries, pitAges } = useMemo(() => {
    if (!current?.lapPoints?.length) return { ageSeries: [], pitAges: [] };
    const clean = current.lapPoints.filter((p) => !p.isOutlier && !p.isPit);
    const points = clean.length >= 2 ? clean : current.lapPoints;
    const sorted = [...points].sort((a, b) => a.tireAge - b.tireAge || a.lapNumber - b.lapNumber);
    const pits = (current.pitStops || []).map((ps) => {
      const match = current.lapPoints.find((p) => p.lapNumber === ps.lap);
      return { lap: ps.lap, tireAge: match?.tireAge ?? 1, toCompound: ps.toCompound };
    });
    return { ageSeries: sorted, pitAges: pits };
  }, [current]);

  if (loading) {
    return (
      <div className="p-8 rounded-xl bg-[#121318] border border-[#262936] flex items-center justify-center gap-3 text-sm text-zinc-300">
        <Loader2 className="w-5 h-5 text-[#E10600] animate-spin" />
        Analyzing tire stints &amp; degradation rates...
      </div>
    );
  }

  const deg1 = t1?.overallDegradationPerLap ?? 0;
  const deg2 = t2?.overallDegradationPerLap ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { code: driver1, data: t1, deg: deg1, key: 'd1' },
          { code: driver2, data: t2, deg: deg2, key: 'd2' },
        ].map((item) => {
          const sign = item.deg >= 0 ? '+' : '';
          return (
            <div
              key={item.code}
              onClick={() => setActiveDriver(item.key)}
              className={`cursor-pointer rounded-xl bg-[#121318] border p-5 flex items-center justify-between transition ${
                activeDriver === item.key ? 'border-[#E10600] shadow-lg shadow-red-950/20' : 'border-[#262936] hover:border-zinc-600'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-[#181A22] border border-[#2A2D3D]" style={{ borderLeftWidth: '3px', borderLeftColor: item.data?.teamColor || '#E10600' }}>
                  <Flame className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">{item.code} · Est. Tire Wear</div>
                  <div className="text-2xl font-mono font-extrabold text-white tabular-nums mt-0.5">
                    {sign}{item.deg.toFixed(3)}s <span className="text-sm font-normal text-zinc-400">/ lap</span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-zinc-400">Stints</div>
                <div className="text-lg font-mono font-bold text-white">{item.data?.stints?.length || 0}</div>
                <div className="text-[11px] text-zinc-500">{item.data?.pitStops?.length || 0} pit stop(s)</div>
              </div>
            </div>
          );
        })}
      </div>

      <ChartCard
        title={`Lap Time vs Tire Age - ${activeCode}`}
        subtitle="Shows tire performance drop-off over tire age with pit stop markers"
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button onClick={() => setActiveDriver('d1')} className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${activeDriver === 'd1' ? 'bg-[#E10600] border-[#E10600] text-white' : 'bg-[#171921] border-[#262936] text-zinc-400 hover:text-white'}`}>{driver1}</button>
            <button onClick={() => setActiveDriver('d2')} className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${activeDriver === 'd2' ? 'bg-[#E10600] border-[#E10600] text-white' : 'bg-[#171921] border-[#262936] text-zinc-400 hover:text-white'}`}>{driver2}</button>
          </div>
        }
      >
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={ageSeries} margin={{ top: 18, right: 20, left: 5, bottom: 5 }}>
              <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
              <XAxis dataKey="tireAge" stroke="#9CA3AF" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} tickFormatter={(v) => `Age ${v}`} />
              <YAxis domain={['auto', 'auto']} stroke="#9CA3AF" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} tickFormatter={(v) => formatSeconds(v)} width={68} />
              <Tooltip
                formatter={(val) => [formatSeconds(val), 'Lap Time']}
                labelFormatter={(age, payload) => {
                  const pt = payload?.[0]?.payload;
                  return pt ? `Tire Age ${age} · Lap ${pt.lapNumber} (${pt.compound})` : `Tire Age ${age}`;
                }}
                contentStyle={{ backgroundColor: '#0D0E13', borderColor: '#2E3244', borderRadius: '8px', fontFamily: 'JetBrains Mono', fontSize: '12px' }}
              />
              <Legend />
              {pitAges.map((ps) => (
                <ReferenceLine key={`pit-${ps.lap}`} x={ps.tireAge} stroke="#F59E0B" strokeDasharray="4 4" label={{ value: `PIT L${ps.lap}`, position: 'top', fill: '#FBBF24', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
              ))}
              <Line
                type="monotone"
                dataKey="lapTimeSec"
                name={`${activeCode} Lap Time`}
                stroke={current?.teamColor || '#E10600'}
                strokeWidth={2.5}
                dot={(props) => {
                  const { cx, cy, payload } = props;
                  if (cx == null || cy == null) return null;
                  const c = getCompoundStyle(payload.compound).hex;
                  return <circle key={`dot-${payload.lapNumber}`} cx={cx} cy={cy} r={5} fill={c} stroke="#0A0A0C" strokeWidth={1.5} />;
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard title={`Stint Breakdown - ${activeCode}`} subtitle="Compound, lap range, average pace, and linear degradation slope">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#262936] text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-2.5 px-3">Stint</th>
                <th className="py-2.5 px-3">Compound</th>
                <th className="py-2.5 px-3 text-center">Start Lap</th>
                <th className="py-2.5 px-3 text-center">End Lap</th>
                <th className="py-2.5 px-3 text-center">Laps</th>
                <th className="py-2.5 px-3 text-right">Avg Lap Time</th>
                <th className="py-2.5 px-3 text-right">Est. Deg / Lap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E212B] text-sm font-mono tabular-nums">
              {(current?.stints || []).map((st) => {
                const comp = getCompoundStyle(st.compound);
                const sign = st.degradationPerLap >= 0 ? '+' : '';
                return (
                  <tr key={st.stint} className="hover:bg-[#181A24] transition">
                    <td className="py-2.5 px-3 font-bold text-white">Stint {st.stint}</td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${comp.bg} ${comp.text} ${comp.border}`}>{st.compound}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center text-zinc-300">L{st.startLap}</td>
                    <td className="py-2.5 px-3 text-center text-zinc-300">L{st.endLap}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-white">{st.numLaps}</td>
                    <td className="py-2.5 px-3 text-right text-white">{st.avgLapTime}</td>
                    <td className={`py-2.5 px-3 text-right font-bold ${st.degradationPerLap > 0.05 ? 'text-red-400' : 'text-emerald-400'}`}>
                      {sign}{st.degradationPerLap.toFixed(3)}s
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