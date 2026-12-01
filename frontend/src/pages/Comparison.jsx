import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import DriverCard from '../components/DriverCard';
import { api } from '../api';

export default function Comparison({ driver1, driver2, sessionKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!driver1 || !driver2) return;
    let cancelled = false;
    setLoading(true);
    api
      .getComparison(driver1, driver2)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [driver1, driver2, sessionKey]);

  if (loading) {
    return (
      <div className="p-8 rounded-xl bg-[#121318] border border-[#262936] flex items-center justify-center gap-3 text-sm text-zinc-300">
        <Loader2 className="w-5 h-5 text-[#E10600] animate-spin" />
        Computing head-to-head driver &amp; corner metrics...
      </div>
    );
  }

  const d1 = data?.driver1;
  const d2 = data?.driver2;
  const corners = data?.cornerAnalysis || [];

  const winHigher = (a, b) => a != null && b != null && a > b;
  const winLower = (a, b) => a != null && b != null && a < b;

  const d1Stats = d1
    ? [
        {
          label: 'Top Speed',
          value: d1.topSpeed ? `${d1.topSpeed} km/h` : '-',
          isWinner: winHigher(d1.topSpeed, d2?.topSpeed),
        },
        {
          label: 'Avg Speed',
          value: d1.avgSpeed ? `${d1.avgSpeed} km/h` : '-',
          isWinner: winHigher(d1.avgSpeed, d2?.avgSpeed),
        },
        {
          label: 'Best S1',
          value: d1.bestS1,
          isWinner: winLower(d1.bestS1Sec, d2?.bestS1Sec),
        },
        {
          label: 'Best S2',
          value: d1.bestS2,
          isWinner: winLower(d1.bestS2Sec, d2?.bestS2Sec),
        },
        {
          label: 'Best S3',
          value: d1.bestS3,
          isWinner: winLower(d1.bestS3Sec, d2?.bestS3Sec),
        },
        {
          label: 'Laps / Dist',
          value: `${d1.numLaps} (${d1.totalDistanceKm} km)`,
          isWinner: false,
        },
      ]
    : [];

  const d2Stats = d2
    ? [
        {
          label: 'Top Speed',
          value: d2.topSpeed ? `${d2.topSpeed} km/h` : '-',
          isWinner: winHigher(d2.topSpeed, d1?.topSpeed),
        },
        {
          label: 'Avg Speed',
          value: d2.avgSpeed ? `${d2.avgSpeed} km/h` : '-',
          isWinner: winHigher(d2.avgSpeed, d1?.avgSpeed),
        },
        {
          label: 'Best S1',
          value: d2.bestS1,
          isWinner: winLower(d2.bestS1Sec, d1?.bestS1Sec),
        },
        {
          label: 'Best S2',
          value: d2.bestS2,
          isWinner: winLower(d2.bestS2Sec, d1?.bestS2Sec),
        },
        {
          label: 'Best S3',
          value: d2.bestS3,
          isWinner: winLower(d2.bestS3Sec, d1?.bestS3Sec),
        },
        {
          label: 'Laps / Dist',
          value: `${d2.numLaps} (${d2.totalDistanceKm} km)`,
          isWinner: false,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Side-by-side Driver Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DriverCard driver={d1} label="Driver 1" stats={d1Stats} />
        <DriverCard driver={d2} label="Driver 2" stats={d2Stats} />
      </div>

      {/* Corner-by-Corner Analysis Table */}
      <ChartCard
        title="Corner-by-Corner Speed & Time Analysis"
        subtitle={`Entry Speed, Apex Min Speed, Exit Speed & Corner Advantage (${driver1} vs ${driver2})`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#262936] text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-2.5 px-3">Corner</th>
                <th className="py-2.5 px-3 text-right">{driver1} Entry</th>
                <th className="py-2.5 px-3 text-right">{driver2} Entry</th>
                <th className="py-2.5 px-3 text-right">{driver1} Min</th>
                <th className="py-2.5 px-3 text-right">{driver2} Min</th>
                <th className="py-2.5 px-3 text-right">{driver1} Exit</th>
                <th className="py-2.5 px-3 text-right">{driver2} Exit</th>
                <th className="py-2.5 px-3 text-right">Delta</th>
                <th className="py-2.5 px-3 text-center">Faster</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E212B] text-xs sm:text-sm font-mono tabular-nums">
              {corners.map((c) => {
                const d1Faster = c.faster === driver1;
                const d2Faster = c.faster === driver2;
                return (
                  <tr key={c.corner} className="hover:bg-[#181A24] transition">
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-white">{c.corner}</span>
                      <span className="text-zinc-500 text-xs ml-2 hidden md:inline">{c.name}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-zinc-200">{c.d1EntrySpeed}</td>
                    <td className="py-2.5 px-3 text-right text-zinc-400">{c.d2EntrySpeed}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        c.d1MinSpeed > c.d2MinSpeed ? 'text-emerald-400' : 'text-zinc-200'
                      }`}
                    >
                      {c.d1MinSpeed}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        c.d2MinSpeed > c.d1MinSpeed ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      {c.d2MinSpeed}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right ${
                        c.d1ExitSpeed > c.d2ExitSpeed ? 'text-emerald-400' : 'text-zinc-200'
                      }`}
                    >
                      {c.d1ExitSpeed}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right ${
                        c.d2ExitSpeed > c.d1ExitSpeed ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      {c.d2ExitSpeed}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        c.deltaSec > 0
                          ? 'text-emerald-400'
                          : c.deltaSec < 0
                          ? 'text-red-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      {c.deltaSec >= 0 ? `+${c.deltaSec.toFixed(3)}s` : `${c.deltaSec.toFixed(3)}s`}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                          d1Faster
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : d2Faster
                            ? 'bg-red-500/15 text-red-300 border-red-500/40'
                            : 'bg-zinc-700/30 text-zinc-300 border-zinc-600/40'
                        }`}
                      >
                        {c.faster}
                      </span>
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
