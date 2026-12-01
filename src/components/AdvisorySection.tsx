import React, { useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Sprout } from 'lucide-react';
import { requestAdvisory } from '../api/client';
import { AgronomyAdvisory, HealthStatus, Plot } from '../types';

interface AdvisorySectionProps {
  token: string;
  plot: Plot | null;
  advisories: AgronomyAdvisory[];
  loading: boolean;
  onAdvisoryCreated: (advisory: AgronomyAdvisory) => void;
}

export const AdvisorySection: React.FC<AdvisorySectionProps> = ({
  token,
  plot,
  advisories,
  loading,
  onAdvisoryCreated,
}) => {
  const [question, setQuestion] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageMime, setImageMime] = useState('');
  const [imageName, setImageName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plot) {
    return (
      <div className="rounded-2xl border border-[#DDE3DA] bg-white p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-[#141A15]">No Active Plot Selected</h2>
        <p className="mt-2 text-sm text-[#4A554C]">
          Select a plot to generate AI agronomy guidance grounded in your field records.
        </p>
      </div>
    );
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setImageBase64('');
      setImageMime('');
      setImageName('');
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
        setImageMime(file.type || 'image/jpeg');
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await requestAdvisory(token, plot.id, {
        question,
        image_base64: imageBase64 || undefined,
        image_mime: imageMime || undefined,
      });
      onAdvisoryCreated(res.advisory);
      setQuestion('');
      setImageBase64('');
      setImageMime('');
      setImageName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate agronomy advisory.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusLabel = (status: string) => {
    if (status === HealthStatus.OPTIMAL) {
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E3A]">
          <CheckCircle2 className="h-4 w-4" />
          <span>Optimal</span>
        </span>
      );
    }
    if (status === HealthStatus.ACTION_NEEDED) {
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B91C1C]">
          <AlertCircle className="h-4 w-4" />
          <span>Action Needed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B45309]">
        <AlertCircle className="h-4 w-4" />
        <span>Watch</span>
      </span>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6 lg:col-span-5">
        <h2 className="font-display text-xl font-semibold text-[#141A15]">
          Request Agronomy Advisory
        </h2>
        <p className="mt-1 text-sm text-[#4A554C]">
          Synthesizes {plot.name} soil, crop stage, and recent verified logs into a 7-day plan.
        </p>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <label htmlFor="adv-question" className="block text-sm font-medium text-[#141A15]">
              Agronomic Question or Field Concern
            </label>
            <textarea
              id="adv-question"
              rows={4}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about leaf yellowing, moisture stress, spacing, or harvest timing"
              className="mt-1.5 w-full rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2.5 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#CFD7CC] bg-[#F8F9F7] px-3.5 py-2 text-xs font-medium text-[#4A554C] hover:bg-[#F1F4EF]">
            <Camera className="h-4 w-4 shrink-0 text-[#1B5E3A]" />
            <span className="truncate">
              {imageName ? `Photo: ${imageName}` : 'Optional: attach crop/leaf photo for inspection'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageUpload}
              className="sr-only"
            />
          </label>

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
            <Sprout className="h-4 w-4 shrink-0" />
            <span>{submitting ? 'Analyzing Plot...' : 'Generate Agronomy Plan'}</span>
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6 lg:col-span-7">
        <div className="flex items-center justify-between gap-4 border-b border-[#EAEEE8] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141A15]">
              Sealed Advisory History
            </h2>
            <p className="mt-1 text-sm text-[#4A554C]">
              Recommendations anchored to {plot.name}&apos;s verified observation head hash.
            </p>
          </div>
          <span className="font-mono text-sm font-medium text-[#141A15] tabular-nums">
            {advisories.length}
          </span>
        </div>

        {loading ? (
          <div className="mt-6 space-y-4">
            <div className="h-32 rounded-xl bg-[#F1F4EF]" />
          </div>
        ) : advisories.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-[#CFD7CC] bg-[#F8F9F7] p-8 text-center">
            <h3 className="font-display text-lg font-semibold text-[#141A15]">
              No advisories generated yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#4A554C]">
              Submit an agronomy question on the left to create a plot-grounded 7-day action plan.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#EAEEE8]">
            {advisories.map((adv) => (
              <article key={adv.id} className="py-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {renderStatusLabel(adv.health_status)}
                  <span className="font-mono text-xs text-[#4A554C] tabular-nums">
                    {new Date(adv.created_at).toLocaleString()} · Anchor{' '}
                    {adv.anchored_hash.slice(0, 12)}...
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#141A15]">{adv.summary}</p>

                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#EAEEE8] pt-4 sm:grid-cols-3">
                  <div>
                    <h4 className="text-xs font-semibold text-[#141A15]">Irrigation</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A554C]">
                      {adv.irrigation_guidance}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[#141A15]">Soil & Nutrition</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A554C]">
                      {adv.soil_nutrition}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[#141A15]">Pest & Disease Watch</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A554C]">{adv.pest_watch}</p>
                  </div>
                </div>

                {adv.action_plan.length > 0 && (
                  <div className="mt-4 rounded-xl bg-[#F8F9F7] p-4">
                    <h4 className="text-xs font-semibold text-[#141A15]">7-Day Field Checklist</h4>
                    <ol className="mt-2 space-y-1.5 text-xs text-[#2E3A30]">
                      {adv.action_plan.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono font-medium text-[#1B5E3A] tabular-nums">
                            0{idx + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
