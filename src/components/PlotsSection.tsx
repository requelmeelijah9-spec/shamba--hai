import React, { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { createPlot } from '../api/client';
import { CropType, Plot, SoilType } from '../types';

interface PlotsSectionProps {
  token: string;
  plots: Plot[];
  selectedPlotId: number | null;
  onSelectPlot: (plotId: number) => void;
  onPlotCreated: (plot: Plot) => void;
}

export const PlotsSection: React.FC<PlotsSectionProps> = ({
  token,
  plots,
  selectedPlotId,
  onSelectPlot,
  onPlotCreated,
}) => {
  const [name, setName] = useState('');
  const [cropType, setCropType] = useState('');
  const [soilType, setSoilType] = useState('');
  const [acreage, setAcreage] = useState('');
  const [region, setRegion] = useState('');
  const [plantingDate, setPlantingDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numericAcreage = Number(acreage);
    if (!Number.isFinite(numericAcreage) || numericAcreage <= 0) {
      setError('Enter a valid positive acreage.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createPlot(token, {
        name,
        crop_type: cropType,
        soil_type: soilType,
        acreage: numericAcreage,
        region,
        planting_date: plantingDate,
      });
      onPlotCreated(res.plot);
      setName('');
      setCropType('');
      setSoilType('');
      setAcreage('');
      setRegion('');
      setPlantingDate('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register plot.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6 lg:col-span-5">
        <h2 className="font-display text-xl font-semibold text-[#141A15]">Register New Plot</h2>
        <p className="mt-1 text-sm text-[#4A554C]">
          Define plot boundaries, crop cultivar, and soil profile to anchor field observations.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="plot-name" className="block text-sm font-medium text-[#141A15]">
              Plot Name
            </label>
            <input
              id="plot-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter plot identifier"
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="plot-crop" className="block text-sm font-medium text-[#141A15]">
                Primary Crop
              </label>
              <select
                id="plot-crop"
                required
                value={cropType}
                onChange={(e) => setCropType(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3 py-2 text-sm text-[#141A15] focus:border-[#1B5E3A] focus:outline-none"
              >
                <option value="">Select crop</option>
                {Object.values(CropType).map((crop) => (
                  <option key={crop} value={crop}>
                    {crop}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plot-soil" className="block text-sm font-medium text-[#141A15]">
                Soil Classification
              </label>
              <select
                id="plot-soil"
                required
                value={soilType}
                onChange={(e) => setSoilType(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3 py-2 text-sm text-[#141A15] focus:border-[#1B5E3A] focus:outline-none"
              >
                <option value="">Select soil</option>
                {Object.values(SoilType).map((soil) => (
                  <option key={soil} value={soil}>
                    {soil}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="plot-acreage" className="block text-sm font-medium text-[#141A15]">
                Acreage (Acres)
              </label>
              <input
                id="plot-acreage"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={acreage}
                onChange={(e) => setAcreage(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="plot-date" className="block text-sm font-medium text-[#141A15]">
                Planting Date
              </label>
              <input
                id="plot-date"
                type="date"
                required
                value={plantingDate}
                onChange={(e) => setPlantingDate(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 font-mono text-sm tabular-nums text-[#141A15] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="plot-region" className="block text-sm font-medium text-[#141A15]">
              Ward / Locality
            </label>
            <input
              id="plot-region"
              type="text"
              required
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="Enter ward or village locality"
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#1B5E3A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#14482C] disabled:opacity-60"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{submitting ? 'Saving Plot...' : 'Register Plot'}</span>
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6 lg:col-span-7">
        <div className="flex items-center justify-between gap-4 border-b border-[#EAEEE8] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141A15]">Registered Plots</h2>
            <p className="mt-1 text-sm text-[#4A554C]">
              Select a plot to log field readings, inspect its hash chain, or request agronomy
              advice.
            </p>
          </div>
          <span className="font-mono text-sm font-medium text-[#141A15] tabular-nums">
            {plots.length} {plots.length === 1 ? 'plot' : 'plots'}
          </span>
        </div>

        {plots.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-[#CFD7CC] bg-[#F8F9F7] p-8 text-center">
            <MapPin className="mx-auto h-7 w-7 text-[#4A554C]" />
            <h3 className="mt-3 font-display text-lg font-semibold text-[#141A15]">
              No plots registered yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#4A554C]">
              Use the form on this page to add your first farm plot. Each plot maintains an
              independent cryptographic observation ledger.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#EAEEE8]">
            {plots.map((plot) => {
              const isSelected = plot.id === selectedPlotId;
              return (
                <div
                  key={plot.id}
                  className={`flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center ${
                    isSelected ? 'bg-[#F3F7F4] -mx-3 px-3 rounded-xl' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <h3 className="truncate font-display text-lg font-semibold text-[#141A15]">
                        {plot.name}
                      </h3>
                      {isSelected && (
                        <span className="text-xs font-semibold text-[#1B5E3A]">Active Plot</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A554C]">
                      <span>{plot.crop_type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{plot.soil_type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{plot.acreage.toFixed(2)} ac</span>
                      <span aria-hidden="true">·</span>
                      <span>{plot.region}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Planted {plot.planting_date}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-[#4A554C]">
                      <span className="font-mono tabular-nums">
                        {plot.observation_count}{' '}
                        {plot.observation_count === 1 ? 'observation' : 'observations'}
                      </span>
                      {plot.head_hash && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Head {plot.head_hash.slice(0, 12)}...
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPlot(plot.id)}
                    className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#1B5E3A] text-white'
                        : 'border border-[#CFD7CC] bg-white text-[#141A15] hover:bg-[#F1F4EF]'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select Plot'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
