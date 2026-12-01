import React, { useState } from 'react';
import { Camera, Compass, FileCheck2 } from 'lucide-react';
import { createObservation } from '../api/client';
import { FieldObservation, GrowthStage, Plot } from '../types';

interface ObservationsSectionProps {
  token: string;
  plot: Plot | null;
  observations: FieldObservation[];
  loading: boolean;
  onObservationCreated: (obs: FieldObservation) => void;
}

export const ObservationsSection: React.FC<ObservationsSectionProps> = ({
  token,
  plot,
  observations,
  loading,
  onObservationCreated,
}) => {
  const [growthStage, setGrowthStage] = useState('');
  const [soilMoisture, setSoilMoisture] = useState('');
  const [rainfallMm, setRainfallMm] = useState('');
  const [inputApplied, setInputApplied] = useState('');
  const [notes, setNotes] = useState('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageLabel, setImageLabel] = useState('');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plot) {
    return (
      <div className="rounded-2xl border border-[#DDE3DA] bg-white p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-[#141A15]">No Active Plot Selected</h2>
        <p className="mt-2 text-sm text-[#4A554C]">
          Register or select a plot in the Plots view to begin recording signed field observations.
        </p>
      </div>
    );
  }

  const handleCaptureGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Device geolocation is unavailable in this browser.');
      return;
    }
    setGpsStatus('Acquiring coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsStatus('Coordinates captured.');
      },
      (geoErr) => {
        setGpsStatus(geoErr.message || 'Unable to acquire GPS fix.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setImageBase64('');
      setImageLabel('');
      return;
    }
    if (file.size > 3_500_000) {
      setError('Image must be smaller than 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageBase64(reader.result);
        setImageLabel(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const moisture = Number(soilMoisture);
    const rainfall = Number(rainfallMm);
    if (!Number.isFinite(moisture) || moisture < 0 || moisture > 100) {
      setError('Soil moisture must be between 0 and 100%.');
      return;
    }
    if (!Number.isFinite(rainfall) || rainfall < 0) {
      setError('Rainfall must be 0 or greater.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createObservation(token, plot.id, {
        growth_stage: growthStage,
        soil_moisture_pct: moisture,
        rainfall_mm: rainfall,
        input_applied: inputApplied,
        notes,
        latitude: latitude.trim() ? Number(latitude) : null,
        longitude: longitude.trim() ? Number(longitude) : null,
        image_base64: imageBase64,
      });
      onObservationCreated(res.observation);
      setGrowthStage('');
      setSoilMoisture('');
      setRainfallMm('');
      setInputApplied('');
      setNotes('');
      setLatitude('');
      setLongitude('');
      setImageBase64('');
      setImageLabel('');
      setGpsStatus(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save observation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6 lg:col-span-5">
        <h2 className="font-display text-xl font-semibold text-[#141A15]">
          Log Field Observation
        </h2>
        <p className="mt-1 text-sm text-[#4A554C]">
          Active plot: <span className="font-medium text-[#141A15]">{plot.name}</span> ·{' '}
          {plot.crop_type}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="obs-stage" className="block text-sm font-medium text-[#141A15]">
              Growth Stage
            </label>
            <select
              id="obs-stage"
              required
              value={growthStage}
              onChange={(e) => setGrowthStage(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3 py-2 text-sm text-[#141A15] focus:border-[#1B5E3A] focus:outline-none"
            >
              <option value="">Select growth stage</option>
              {Object.values(GrowthStage).map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="obs-moisture" className="block text-sm font-medium text-[#141A15]">
                Soil Moisture (%)
              </label>
              <input
                id="obs-moisture"
                type="number"
                step="0.1"
                min="0"
                max="100"
                required
                value={soilMoisture}
                onChange={(e) => setSoilMoisture(e.target.value)}
                placeholder="0.0"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="obs-rainfall" className="block text-sm font-medium text-[#141A15]">
                Rainfall (mm)
              </label>
              <input
                id="obs-rainfall"
                type="number"
                step="0.1"
                min="0"
                required
                value={rainfallMm}
                onChange={(e) => setRainfallMm(e.target.value)}
                placeholder="0.0"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="obs-input" className="block text-sm font-medium text-[#141A15]">
              Inputs / Treatments Applied
            </label>
            <input
              id="obs-input"
              type="text"
              required
              value={inputApplied}
              onChange={(e) => setInputApplied(e.target.value)}
              placeholder="Enter compost, fertilizer, irrigation, or none"
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="obs-notes" className="block text-sm font-medium text-[#141A15]">
              Field Notes
            </label>
            <textarea
              id="obs-notes"
              rows={3}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe leaf color, moisture feel, weeds, or pest signs"
              className="mt-1.5 w-full rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2.5 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
            />
          </div>

          <div className="space-y-2 border-t border-[#EAEEE8] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#141A15]">Optional GPS & Photo Digest</span>
              <button
                type="button"
                onClick={handleCaptureGps}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CFD7CC] bg-white px-3 py-1.5 text-xs font-medium text-[#141A15] hover:bg-[#F1F4EF]"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Capture GPS</span>
              </button>
            </div>

            {gpsStatus && <p className="text-xs text-[#4A554C]">{gpsStatus}</p>}

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                aria-label="Latitude"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="Latitude"
                className="min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
              <input
                type="text"
                aria-label="Longitude"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="Longitude"
                className="min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#CFD7CC] bg-[#F8F9F7] px-3.5 py-2 text-xs font-medium text-[#4A554C] hover:bg-[#F1F4EF]">
              <Camera className="h-4 w-4 shrink-0 text-[#1B5E3A]" />
              <span className="truncate">
                {imageLabel ? `Attached: ${imageLabel}` : 'Attach field photo (hashed into record)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="sr-only"
              />
            </label>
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
            <FileCheck2 className="h-4 w-4 shrink-0" />
            <span>{submitting ? 'Sealing Entry...' : 'Seal & Save Observation'}</span>
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6 lg:col-span-7">
        <div className="flex items-center justify-between gap-4 border-b border-[#EAEEE8] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141A15]">
              Signed Observation Ledger
            </h2>
            <p className="mt-1 text-sm text-[#4A554C]">
              Chronological records chained with SHA-256 hashes for {plot.name}.
            </p>
          </div>
          <span className="font-mono text-sm font-medium text-[#141A15] tabular-nums">
            {observations.length} {observations.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {loading ? (
          <div className="mt-6 space-y-4">
            <div className="h-24 rounded-xl bg-[#F1F4EF]" />
            <div className="h-24 rounded-xl bg-[#F1F4EF]" />
          </div>
        ) : observations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-[#CFD7CC] bg-[#F8F9F7] p-8 text-center">
            <h3 className="font-display text-lg font-semibold text-[#141A15]">
              No field observations recorded yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#4A554C]">
              Submit your first field observation on the left to initialize the genesis link for{' '}
              {plot.name}.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#EAEEE8]">
            {observations.map((obs) => (
              <article key={obs.id} className="py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[#141A15]">
                    Entry #{obs.id} · {obs.growth_stage}
                  </h3>
                  <time className="font-mono text-xs text-[#4A554C] tabular-nums">
                    {new Date(obs.recorded_at).toLocaleString()}
                  </time>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A554C]">
                  <span className="font-mono tabular-nums">
                    Moisture {obs.soil_moisture_pct.toFixed(1)}%
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Rainfall {obs.rainfall_mm.toFixed(1)} mm
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Input: {obs.input_applied}</span>
                  {obs.latitude !== null && obs.longitude !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        GPS {obs.latitude.toFixed(4)}, {obs.longitude.toFixed(4)}
                      </span>
                    </>
                  )}
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-[#2E3A30]">{obs.notes}</p>

                <div className="mt-3 grid grid-cols-1 gap-1 rounded-lg bg-[#F8F9F7] px-3 py-2 font-mono text-[11px] text-[#4A554C] sm:grid-cols-2">
                  <div className="truncate">Prev: {obs.prev_hash}</div>
                  <div className="truncate text-[#1B5E3A]">Hash: {obs.record_hash}</div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
