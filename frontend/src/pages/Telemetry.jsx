import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import { api } from '../api';

function TelemetryTooltip({ active, payload, d1Code, d2Code, d1Color, d2Color }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-lg bg-[#0D0E13]/95 border border-[#2E3244] p-3 shadow-2xl text-xs font-mono min-w-[215px]">
      <div className="text-zinc-400 border-b border-[#262936] pb-1.5 mb-2 flex justify-between">
        <span>Distance</span>
        <span className="text-white font-bold">{Math.round(row.distance)} m</span>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-1">
        <span className="text-zinc-500">Channel</span>
        <span className="font-bold text-right" style={{ color: d1Color }}>{d1Code}</span>
        <span className="font-bold text-right" style={{ color: d2Color }}>{d2Code}</span>
        <span className="text-zinc-300">Speed</span>
        <span className="text-right text-white">{row.d1Speed} km/h</span>
        <span className="text-right text-white">{row.d2Speed} km/h</span>
        <span className="text-zinc-300">Throttle</span>
        <span className="text-right text-emerald-300">{row.d1Throttle}%</span>
        <span className="text-right text-emerald-300">{row.d2Throttle}%</span>
        <span className="text-zinc-300">Brake</span>
        <span className="text-right text-red-400">{row.d1Brake}%</span>
        <span className="text-right text-red-400">{row.d2Brake}%</span>
        <span className="text-zinc-300">Gear</span>
        <span className="text-right text-amber-300">G{row.d1Gear}</span>
        <span className="text-right text-amber-300">G{row.d2Gear}</span>
        <span className="text-zinc-300">DRS</span>
        <span className="text-right">{row.d1Drs ? 'ON' : 'OFF'}</span>
        <span className="text-right">{row.d2Drs ? 'ON' : 'OFF'}</span>
      </div>
      <div className="mt-2 pt-1.5 border-t border-[#262936] flex justify-between">
        <span className="text-zinc-400">Cum. Delta</span>
        <span className={row.delta >= 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
          {row.delta >= 0 ? `+${row.delta.toFixed(3)}s (${d1Code})` : `${row.delta.toFixed(3)}s (${d2Code})`}
        </span>
      </div>
    </div>
  );
}

export default function Telemetry({ driver1, driver2, drivers, sessionKey }) {
  const d1Meta = drivers.find((d) => d.code === driver1) || { code: driver1, color: '#3671C6', availableLaps: [] };
  const d2Meta = drivers.find((d) => d.code === driver2) || { code: driver2, color: '#6CD3BF', availableLaps: [] };
  const d1Color = d1Meta.color || '#3671C6';
  const d2Color = d1Meta.color === d2Meta.color ? '#F97316' : d2Meta.color || '#6CD3BF';

  const [lap1, setLap1] = useState('fastest');
  const [lap2, setLap2] = useState('fastest');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [visible, setVisible] = useState({ speed: true, throttle: true, brake: true, gear: true });

  useEffect(() => {
    setLap1('fastest');
    setLap2('fastest');
  }, [sessionKey, driver1, driver2]);

  useEffect(() => {
    if (!driver1 || !driver2) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getTelemetryCompare(driver1, lap1, driver2, lap2)
      .then((res) => { if (!cancelled) setData(res); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [driver1, lap1, driver2, lap2, sessionKey]);

  const toggleChannel = (ch) => setVisible((prev) => ({ ...prev, [ch]: !prev[ch] }));
  const telemetry = data?.telemetry || [];
  const corners = data?.corners || [];
  const cornerAnalysis = data?.cornerAnalysis || [];

  const drsSummary = useMemo(() => {
    if (!telemetry.length) return { d1Pct: 0, d2Pct: 0 };
    return {
      d1Pct: Math.round((telemetry.filter((p) => p.d1Drs === 1).length / telemetry.length) * 100),
      d2Pct: Math.round((telemetry.filter((p) => p.d2Drs === 1).length / telemetry.length) * 100),
    };
  }, [telemetry]);

  const renderCornerMarkers = () =>
    corners.map((c) => (
      <ReferenceLine
        key={`c-${c.label}`}
        x={Math.round(c.distance / 10) * 10}
        stroke="#2E3244"
        strokeDasharray="3 3"
        label={{ value: c.label, position: 'top', fill: '#9CA3AF', fontSize: 10, fontFamily: 'JetBrains Mono' }}
      />
    ));

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[#121318] border border-[#262936] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d1Color }} />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">{driver1} Lap:</span>
            <select
              value={lap1}
              onChange={(e) => setLap1(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-[#171921] border border-[#2A2D3D] text-xs font-mono text-white focus:outline-none focus:border-[#E10600]"
            >
              <option value="fastest">Fastest ({data?.driver1?.lap ? `Lap ${data.driver1.lap}` : 'Auto'})</option>
              {(d1Meta.availableLaps || []).map((ln) => <option key={ln} value={String(ln)}>Lap {ln}</option>)}
            </select>
            {data?.driver1?.lapTime && <span className="text-xs font-mono text-zinc-400">({data.driver1.lapTime})</span>}
          </div>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d2Color }} />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">{driver2} Lap:</span>
            <select
              value={lap2}
              onChange={(e) => setLap2(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-[#171921] border border-[#2A2D3D] text-xs font-mono text-white focus:outline-none focus:border-[#E10600]"
            >
              <option value="fastest">Fastest ({data?.driver2?.lap ? `Lap ${data.driver2.lap}` : 'Auto'})</option>
              {(d2Meta.availableLaps || []).map((ln) => <option key={ln} value={String(ln)}>Lap {ln}</option>)}
            </select>
            {data?.driver2?.lapTime && <span className="text-xs font-mono text-zinc-400">({data.driver2.lapTime})</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'speed', label: 'Speed' },
            { key: 'throttle', label: 'Throttle' },
            { key: 'brake', label: 'Brake' },
            { key: 'gear', label: 'Gear + DRS' },
          ].map((btn) => {
            const on = visible[btn.key];
            return (
              <button
                key={btn.key}
                onClick={() => toggleChannel(btn.key)}
                className={`h-8 px-3 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border transition ${
                  on ? 'bg-[#E10600]/20 border-[#E10600]/60 text-white' : 'bg-[#171921] border-[#262936] text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {on ? <Eye className="w-3.5 h-3.5 text-[#E10600]" /> : <EyeOff className="w-3.5 h-3.5" />}
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="p-8 rounded-xl bg-[#121318] border border-[#262936] flex items-center justify-center gap-3 text-sm text-zinc-300">
          <Loader2 className="w-5 h-5 text-[#E10600] animate-spin" />
          Syncing car telemetry traces &amp; corner sectors...
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/40 text-sm text-red-300">
          Failed to load telemetry: {error}
        </div>
      )}
      {!loading && telemetry.length > 0 && (
        <>
          <ChartCard
            title="Synced Telemetry Traces"
            subtitle="Hover anywhere along lap distance to inspect exact Driver 1 vs Driver 2 inputs and cumulative delta"
            rightSlot={
              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-1 rounded-full" style={{ backgroundColor: d1Color }} />
                  <strong className="text-white">{driver1}</strong>
                  <span className="text-zinc-400">DRS {drsSummary.d1Pct}%</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-1 rounded-full" style={{ backgroundColor: d2Color }} />
                  <strong className="text-white">{driver2}</strong>
                  <span className="text-zinc-400">DRS {drsSummary.d2Pct}%</span>
                </span>
              </div>
            }
          >
            <div className="space-y-4">
              {visible.speed && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1 flex justify-between px-1">
                    <span>Speed (km/h)</span>
                    <span className="font-mono text-zinc-500">Turn markers on X-axis</span>
                  </div>
                  <div className="h-[220px] sm:h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={telemetry} syncId="f1-telemetry" margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
                        <XAxis dataKey="distance" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(v) => `${Math.round(v)}m`} stroke="#6B7280" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                        <YAxis domain={['auto', 'auto']} stroke="#6B7280" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} width={42} />
                        <Tooltip content={<TelemetryTooltip d1Code={driver1} d2Code={driver2} d1Color={d1Color} d2Color={d2Color} />} />
                        {renderCornerMarkers()}
                        <Line type="monotone" dataKey="d1Speed" stroke={d1Color} strokeWidth={2.2} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey="d2Speed" stroke={d2Color} strokeWidth={2.2} dot={false} strokeDasharray="5 3" isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {visible.throttle && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1 px-1">Throttle (%)</div>
                  <div className="h-[145px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={telemetry} syncId="f1-telemetry" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
                        <XAxis dataKey="distance" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(v) => `${Math.round(v)}m`} stroke="#6B7280" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        <YAxis domain={[0, 105]} stroke="#6B7280" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} width={42} />
                        <Tooltip content={<TelemetryTooltip d1Code={driver1} d2Code={driver2} d1Color={d1Color} d2Color={d2Color} />} />
                        {renderCornerMarkers()}
                        <Line type="monotone" dataKey="d1Throttle" stroke={d1Color} strokeWidth={2} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey="d2Throttle" stroke={d2Color} strokeWidth={2} dot={false} strokeDasharray="5 3" isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {visible.brake && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-red-400 mb-1 px-1">Brake (%)</div>
                  <div className="h-[145px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={telemetry} syncId="f1-telemetry" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
                        <XAxis dataKey="distance" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(v) => `${Math.round(v)}m`} stroke="#6B7280" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        <YAxis domain={[0, 105]} stroke="#6B7280" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} width={42} />
                        <Tooltip content={<TelemetryTooltip d1Code={driver1} d2Code={driver2} d1Color={d1Color} d2Color={d2Color} />} />
                        {renderCornerMarkers()}
                        <Line type="monotone" dataKey="d1Brake" stroke={d1Color} strokeWidth={2} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey="d2Brake" stroke={d2Color} strokeWidth={2} dot={false} strokeDasharray="5 3" isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {visible.gear && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1 flex justify-between px-1">
                    <span>Gear (1-8) &amp; DRS Zones</span>
                    <span className="text-zinc-500 font-mono">DRS step: 0 = Off / 1 = On (details in tooltip)</span>
                  </div>
                  <div className="h-[155px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={telemetry} syncId="f1-telemetry" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
                        <XAxis dataKey="distance" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(v) => `${Math.round(v)}m`} stroke="#6B7280" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        <YAxis domain={[0, 8]} ticks={[1, 2, 3, 4, 5, 6, 7, 8]} stroke="#6B7280" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} width={42} />
                        <Tooltip content={<TelemetryTooltip d1Code={driver1} d2Code={driver2} d1Color={d1Color} d2Color={d2Color} />} />
                        {renderCornerMarkers()}
                        <Line type="stepAfter" dataKey="d1Gear" stroke={d1Color} strokeWidth={2} dot={false} isAnimationActive={false} />
                        <Line type="stepAfter" dataKey="d2Gear" stroke={d2Color} strokeWidth={2} dot={false} strokeDasharray="5 3" isAnimationActive={false} />
                        <Line type="stepAfter" dataKey="d1Drs" stroke="#22C55E" strokeWidth={1.3} dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </ChartCard>

          <ChartCard
            title="Time Gained / Lost Per Corner"
            subtitle={`Green = ${driver1} faster in corner · Red = ${driver1} slower than ${driver2}`}
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cornerAnalysis} margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
                  <XAxis dataKey="corner" stroke="#9CA3AF" tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }} />
                  <YAxis
                    stroke="#9CA3AF"
                    tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    tickFormatter={(v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}s`}
                    width={58}
                  />
                  <ReferenceLine y={0} stroke="#6B7280" strokeWidth={1.5} />
                  <Tooltip
                    formatter={(val) => [
                      `${val >= 0 ? '+' : ''}${Number(val).toFixed(3)}s (${val >= 0 ? `${driver1} faster` : `${driver2} faster`})`,
                      'Corner Delta',
                    ]}
                    contentStyle={{
                      backgroundColor: '#0D0E13',
                      borderColor: '#2E3244',
                      borderRadius: '8px',
                      fontFamily: 'JetBrains Mono',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="deltaSec" radius={[4, 4, 0, 0]}>
                    {cornerAnalysis.map((entry) => (
                      <Cell key={entry.corner} fill={entry.deltaSec >= 0 ? '#22C55E' : '#EF4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}