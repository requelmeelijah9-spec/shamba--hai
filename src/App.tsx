import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchAdvisories,
  fetchObservations,
  fetchPlots,
} from './api/client';
import { AdvisorySection } from './components/AdvisorySection';
import { Header } from './components/Header';
import { LandingView } from './components/LandingView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ObservationsSection } from './components/ObservationsSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlotsSection } from './components/PlotsSection';
import { PWAInstallButton } from './components/PWAInstallButton';
import { VerificationSection } from './components/VerificationSection';
import {
  AgronomyAdvisory,
  AppTab,
  FieldObservation,
  Plot,
  UserProfile,
} from './types';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.OVERVIEW);
  const [plots, setPlots] = useState<Plot[]>([]);
  const [selectedPlotId, setSelectedPlotId] = useState<number | null>(null);
  const [observations, setObservations] = useState<FieldObservation[]>([]);
  const [advisories, setAdvisories] = useState<AgronomyAdvisory[]>([]);
  const [loadingPlotData, setLoadingPlotData] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const selectedPlot = plots.find((p) => p.id === selectedPlotId) ?? null;

  const loadPlots = useCallback(async (authToken: string) => {
    setWorkspaceError(null);
    try {
      const res = await fetchPlots(authToken);
      setPlots(res.plots);
      setSelectedPlotId((prev) => {
        if (prev && res.plots.some((p) => p.id === prev)) return prev;
        return res.plots.length > 0 ? res.plots[0].id : null;
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load farm plots.');
    }
  }, []);

  const loadPlotDetails = useCallback(async (authToken: string, plotId: number) => {
    setLoadingPlotData(true);
    setWorkspaceError(null);
    try {
      const [obsRes, advRes] = await Promise.all([
        fetchObservations(authToken, plotId),
        fetchAdvisories(authToken, plotId),
      ]);
      setObservations(obsRes.observations);
      setAdvisories(advRes.advisories);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load plot records.');
    } finally {
      setLoadingPlotData(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadPlots(token);
    }
  }, [token, loadPlots]);

  useEffect(() => {
    if (token && selectedPlotId) {
      void loadPlotDetails(token, selectedPlotId);
    } else {
      setObservations([]);
      setAdvisories([]);
    }
  }, [token, selectedPlotId, loadPlotDetails]);

  const handleAuthenticated = (newToken: string, profile: UserProfile) => {
    setToken(newToken);
    setUser(profile);
    setActiveTab(AppTab.OVERVIEW);
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setPlots([]);
    setSelectedPlotId(null);
    setObservations([]);
    setAdvisories([]);
    setWorkspaceError(null);
    setActiveTab(AppTab.OVERVIEW);
  };

  const handleHeaderPrimaryAction = () => {
    if (user) {
      handleSignOut();
    } else {
      const accessEl = document.getElementById('access');
      if (accessEl) {
        accessEl.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handlePlotCreated = (plot: Plot) => {
    setPlots((prev) => [plot, ...prev]);
    setSelectedPlotId(plot.id);
    setActiveTab(AppTab.OBSERVATIONS);
  };

  const handleObservationCreated = (obs: FieldObservation) => {
    setObservations((prev) => [obs, ...prev]);
    setPlots((prev) =>
      prev.map((p) =>
        p.id === obs.plot_id
          ? {
              ...p,
              observation_count: p.observation_count + 1,
              head_hash: obs.record_hash,
              last_observed_at: obs.recorded_at,
            }
          : p
      )
    );
  };

  const handleAdvisoryCreated = (adv: AgronomyAdvisory) => {
    setAdvisories((prev) => [adv, ...prev]);
  };

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#141A15]">
      <Header
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onPrimaryAction={handleHeaderPrimaryAction}
      />

      {!user || !token ? (
        <LandingView onAuthenticated={handleAuthenticated} />
      ) : (
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#DDE3DA] pb-6 md:flex-row md:items-center">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#141A15] sm:text-3xl">
                {user.full_name}
              </h1>
              <p className="mt-1 text-sm text-[#4A554C]">
                {user.region} · {user.identifier}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {plots.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="active-plot-select" className="text-xs font-medium text-[#4A554C]">
                    Active Plot
                  </label>
                  <select
                    id="active-plot-select"
                    value={selectedPlotId ?? ''}
                    onChange={(e) => setSelectedPlotId(Number(e.target.value))}
                    className="min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3 py-2 text-sm font-medium text-[#141A15] focus:border-[#1B5E3A] focus:outline-none"
                  >
                    {plots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.crop_type})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <PWAInstallButton />
            </div>
          </div>

          {workspaceError && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {workspaceError}
            </div>
          )}

          {activeTab === AppTab.OVERVIEW && (
            <div className="space-y-8">
              <section
                aria-label="Farm ledger summary"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
                  <p className="text-xs font-medium text-[#4A554C]">Registered Plots</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#141A15] tabular-nums">
                    {plots.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
                  <p className="text-xs font-medium text-[#4A554C]">Active Plot Size</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#141A15] tabular-nums">
                    {selectedPlot ? `${selectedPlot.acreage.toFixed(2)} ac` : '—'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
                  <p className="text-xs font-medium text-[#4A554C]">Signed Observations</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#141A15] tabular-nums">
                    {selectedPlot ? selectedPlot.observation_count : 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
                  <p className="text-xs font-medium text-[#4A554C]">Ledger Head Hash</p>
                  <p className="mt-2 truncate font-mono text-sm font-medium text-[#1B5E3A] tabular-nums">
                    {selectedPlot?.head_hash
                      ? `${selectedPlot.head_hash.slice(0, 16)}...`
                      : 'Genesis'}
                  </p>
                </div>
              </section>

              {plots.length === 0 ? (
                <section className="rounded-2xl border border-[#DDE3DA] bg-white p-8">
                  <h2 className="font-display text-xl font-semibold text-[#141A15]">
                    Register your first plot to get started
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A554C]">
                    Your ledger has no registered farm plots yet. Add a plot with its crop variety,
                    soil classification, and acreage to begin recording verified field observations
                    and generating tailored agronomy advisories.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab(AppTab.PLOTS)}
                    className="mt-5 min-h-[44px] rounded-lg bg-[#1B5E3A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#14482C]"
                  >
                    Add First Plot
                  </button>
                </section>
              ) : (
                <AdvisorySection
                  token={token}
                  plot={selectedPlot}
                  advisories={advisories}
                  loading={loadingPlotData}
                  onAdvisoryCreated={handleAdvisoryCreated}
                />
              )}
            </div>
          )}

          {activeTab === AppTab.PLOTS && (
            <PlotsSection
              token={token}
              plots={plots}
              selectedPlotId={selectedPlotId}
              onSelectPlot={(id) => {
                setSelectedPlotId(id);
                setActiveTab(AppTab.OBSERVATIONS);
              }}
              onPlotCreated={handlePlotCreated}
            />
          )}

          {activeTab === AppTab.OBSERVATIONS && (
            <ObservationsSection
              token={token}
              plot={selectedPlot}
              observations={observations}
              loading={loadingPlotData}
              onObservationCreated={handleObservationCreated}
            />
          )}

          {activeTab === AppTab.VERIFY && (
            <VerificationSection token={token} plot={selectedPlot} />
          )}
        </main>
      )}

      <footer className="border-t border-[#DDE3DA] bg-white py-8 text-xs text-[#4A554C]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>Shamba-Hai · Zero-Trust Agricultural Field Ledger &amp; Agronomy Platform</p>
          <p>SHA-256 Hash-Chained Field Records · Progressive Web Application</p>
        </div>
      </footer>

      <OfflineIndicator />
      {user && <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />}
    </div>
  );
}
