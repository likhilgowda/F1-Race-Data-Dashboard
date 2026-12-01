import React from 'react';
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
import { Thermometer, TrendingDown } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import { formatSeconds } from '../api';

export default function TrackEvolution({ weather }) {
  const evolution = weather?.trackEvolution || [];
  const weatherSeries = weather?.weatherSeries || [];
  const summary = weather?.evolutionSummary || {};

  return (
    <div className="space-y-5">
      {/* Evolution Note Banner */}
      <div className="rounded-xl bg-gradient-to-r from-emerald-500/15 via-[#121318] to-[#121318] border border-emerald-500/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
            <TrendingDown className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-emerald-400 font-bold">
              Session Grip &amp; Rubber Evolution
            </div>
            <div className="text-lg sm:text-xl font-bold text-white mt-0.5">
              {summary.improvementNote || 'Track evolution calculated from valid timed laps'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 font-mono">
          <div>
            <div className="text-[11px] uppercase text-zinc-400">Start Benchmark</div>
            <div className="text-base font-bold text-zinc-200">
              {summary.startLapSec ? formatSeconds(summary.startLapSec) : '-'}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-zinc-400">End Benchmark</div>
            <div className="text-base font-bold text-emerald-400">
              {summary.endLapSec ? formatSeconds(summary.endLapSec) : '-'}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-zinc-400">Track Temp Shift</div>
            <div className="text-base font-bold text-amber-300">
              {summary.tempChange !== null && summary.tempChange !== undefined
                ? `${summary.tempChange > 0 ? '+' : ''}${summary.tempChange}°C`
                : '-'}
            </div>
          </div>
        </div>
      </div>

      {/* Fastest Lap Time vs Session Time */}
      <ChartCard
        title="Fastest Lap Time vs Session Time"
        subtitle="Cumulative session benchmark dropping as rubber builds on the racing line"
      >
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={evolution} margin={{ top: 10, right: 20, left: 5, bottom: 5 }}>
              <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                stroke="#9CA3AF"
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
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
                labelFormatter={(lbl, payload) => {
                  const p = payload?.[0]?.payload;
                  return p ? `Session ${lbl} · ${p.driver} (Lap ${p.lapNumber})` : lbl;
                }}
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
                type="stepAfter"
                dataKey="lapTimeSec"
                name="Fastest Benchmark"
                stroke="#22C55E"
                strokeWidth={2.8}
                dot={{ r: 3.5, fill: '#22C55E' }}
              />
              <Line
                type="monotone"
                dataKey="sampleLapSec"
                name="Interval Best Lap"
                stroke="#A855F7"
                strokeWidth={1.6}
                strokeDasharray="4 4"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Track Temp & Air Temp Weather Chart */}
      <ChartCard
        title="Track & Air Temperature Over Session"
        subtitle="Surface thermal evolution across the session timeline"
        rightSlot={
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Thermometer className="w-4 h-4 text-orange-400" />
            <span>°C (Celsius)</span>
          </div>
        }
      >
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weatherSeries} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid stroke="#1E212B" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                stroke="#9CA3AF"
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
              />
              <YAxis
                domain={['auto', 'auto']}
                stroke="#9CA3AF"
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                tickFormatter={(v) => `${v}°`}
                width={48}
              />
              <Tooltip
                formatter={(val, name) => [`${val}°C`, name]}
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
                dataKey="trackTemp"
                name="Track Temp"
                stroke="#F97316"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="airTemp"
                name="Air Temp"
                stroke="#38BDF8"
                strokeWidth={2.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
