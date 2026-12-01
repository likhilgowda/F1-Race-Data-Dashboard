import React, { useCallback, useEffect, useState } from 'react';
import TopBar from './components/TopBar';
import Overview from './pages/Overview';
import Telemetry from './pages/Telemetry';
import Laps from './pages/Laps';
import Tires from './pages/Tires';
import TrackEvolution from './pages/TrackEvolution';
import Comparison from './pages/Comparison';
import { api } from './api';

export default function App() {
  const [year, setYear] = useState(2023);
  const [events, setEvents] = useState([{ round: 9, name: 'Austrian Grand Prix' }]);
  const [event, setEvent] = useState('Austrian Grand Prix');
  const [sessionType, setSessionType] = useState('Q');

  const [drivers, setDrivers] = useState([]);
  const [driver1, setDriver1] = useState('VER');
  const [driver2, setDriver2] = useState('HAM');

  const [overview, setOverview] = useState(null);
  const [weather, setWeather] = useState(null);
  const [sessionKey, setSessionKey] = useState('2023-Austrian Grand Prix-Q');

  const [activePage, setActivePage] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [loadError, setLoadError] = useState(null);

  // Fetch event list whenever year changes
  useEffect(() => {
    let cancelled = false;
    api
      .getSessions(year)
      .then((res) => {
        if (cancelled) return;
        const list = res.events || [];
        setEvents(list);
        if (list.length > 0) {
          const austria = list.find((e) => e.name.toLowerCase().includes('austrian'));
          if (!list.some((e) => e.name === event)) {
            setEvent(austria ? austria.name : list[0].name);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [year]);

  const handleLoadData = useCallback(
    async (forceDemo = false) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.loadSession(year, event, sessionType, forceDemo);
        setOverview(res.overview);
        setWeather(res.weather);
        setDemoMode(Boolean(res.demoMode));
        setLoadError(res.error || null);

        const dList = res.drivers || [];
        setDrivers(dList);
        if (dList.length > 0) {
          const codes = dList.map((d) => d.code);
          setDriver1((prev) => (codes.includes(prev) ? prev : codes.includes('VER') ? 'VER' : codes[0]));
          setDriver2((prev) =>
            codes.includes(prev) ? prev : codes.includes('HAM') ? 'HAM' : codes[Math.min(1, codes.length - 1)]
          );
        }
        setSessionKey(`${year}-${event}-${sessionType}-${Boolean(res.demoMode)}`);
      } catch (err) {
        setLoadError(`Could not reach backend API (${err.message}). Make sure FastAPI is running on port 8000.`);
      } finally {
        setLoading(false);
      }
    },
    [year, event, sessionType]
  );

  // Load default 2023 Austrian GP Qualifying on startup
  useEffect(() => {
    handleLoadData(false);
  }, []);

  const handleSelectDriverFromTable = (code) => {
    if (code === driver1 || code === driver2) return;
    setDriver2(code);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-white flex flex-col">
      <TopBar
        year={year}
        setYear={setYear}
        event={event}
        setEvent={setEvent}
        events={events}
        sessionType={sessionType}
        setSessionType={setSessionType}
        driver1={driver1}
        setDriver1={setDriver1}
        driver2={driver2}
        setDriver2={setDriver2}
        drivers={drivers}
        onLoadData={() => handleLoadData(false)}
        loading={loading}
        activePage={activePage}
        setActivePage={setActivePage}
        demoMode={demoMode}
        loadError={loadError}
        onToggleDemo={() => handleLoadData(false)}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-6 py-5">
        {!overview && loading ? (
          <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
            <div className="w-12 h-12 rounded-full border-4 border-[#262936] border-t-[#E10600] animate-spin" />
            <div className="text-center max-w-md px-4">
              <p className="text-base font-bold uppercase tracking-wider text-white">
                Loading telemetry...
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                Initializing {year} {event} ({sessionType}) — first uncached FastF1 load can take 15–45s
              </p>
              <button
                onClick={() => handleLoadData(true)}
                className="mt-4 px-3.5 py-1.5 rounded-lg bg-[#171921] hover:bg-[#1F222D] border border-[#2A2D3D] text-xs font-semibold text-zinc-200 transition"
              >
                Load Demo Mode Immediately
              </button>
            </div>
          </div>
        ) : (
          <>
            {activePage === 'overview' && (
              <Overview
                overview={overview}
                driver1={driver1}
                driver2={driver2}
                onSelectDriver={handleSelectDriverFromTable}
              />
            )}
            {activePage === 'telemetry' && (
              <Telemetry
                driver1={driver1}
                driver2={driver2}
                drivers={drivers}
                sessionKey={sessionKey}
              />
            )}
            {activePage === 'laps' && (
              <Laps
                driver1={driver1}
                driver2={driver2}
                drivers={drivers}
                sessionKey={sessionKey}
              />
            )}
            {activePage === 'tires' && (
              <Tires
                driver1={driver1}
                driver2={driver2}
                sessionKey={sessionKey}
              />
            )}
            {activePage === 'evolution' && <TrackEvolution weather={weather} />}
            {activePage === 'comparison' && (
              <Comparison
                driver1={driver1}
                driver2={driver2}
                sessionKey={sessionKey}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#1C1E27] py-3 px-6 text-center text-[11px] text-zinc-500">
        F1 PitWall Race Data Dashboard · Powered by FastF1, FastAPI &amp; React + Recharts ·{' '}
        {demoMode ? 'Demo Mode (2023 Austrian GP Sample)' : 'Live FastF1 Cache'}
      </footer>
    </div>
  );
}
