import React from 'react';
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, Sprout } from 'lucide-react';
import { UserProfile } from '../types';
import { AuthPanel } from './AuthPanel';
import { PWAInstallButton } from './PWAInstallButton';
import { ResilientImage } from './ResilientImage';

interface LandingViewProps {
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ onAuthenticated }) => {
  return (
    <main id="top" className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      <section id="overview" className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#DDE3DA] bg-white p-6 sm:p-10 lg:col-span-6">
          <div>
            <p className="text-sm font-medium text-[#1B5E3A]">
              Living Farm Ledger · Field Agronomy · Offline PWA
            </p>
            <h1
              className="mt-4 font-display text-4xl font-bold tracking-tight text-[#141A15] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Verifiable field records and grounded crop guidance
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4A554C]">
              Shamba-Hai gives growers and cooperative agronomists a single mobile-ready ledger to
              register plots, seal soil and harvest observations into a SHA-256 hash chain, and
              generate structured agronomy plans anchored to real field history.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 pt-4">
            <a
              href="#access"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#1B5E3A] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#14482C] whitespace-nowrap shrink-0"
            >
              <span>Open Field Workspace</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </a>
            <PWAInstallButton />
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#DDE3DA] bg-[#EDF3EE] lg:col-span-6">
          <ResilientImage
            src="/src/assets/images/shamba_hero_terraces_1796140661525.jpg"
            alt="Highland smallholder farm terraces with rows of maize and coffee in morning light"
            className="h-72 w-full object-cover sm:h-96 lg:h-full"
            fallbackLabel="Highland Smallholder Terraces"
          />
        </div>
      </section>

      <section
        aria-label="Core platform capabilities"
        className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
          <p className="font-mono text-xs font-medium text-[#4A554C] tabular-nums">01 · Identity</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-[#141A15]">
            Zero-Trust Ownership
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4A554C]">
            Every plot and observation is bound to an authenticated grower token with server-side
            ownership checks.
          </p>
        </div>

        <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
          <p className="font-mono text-xs font-medium text-[#4A554C] tabular-nums">02 · Integrity</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-[#141A15]">
            SHA-256 Hash Chain
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4A554C]">
            Each field entry links cryptographically to its predecessor and carries an HMAC-SHA256
            attestation signature.
          </p>
        </div>

        <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
          <p className="font-mono text-xs font-medium text-[#4A554C] tabular-nums">03 · Advisory</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-[#141A15]">
            Plot-Grounded AI
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4A554C]">
            Structured irrigation, nutrient, and pest plans derived from your real soil type and
            recorded field measurements.
          </p>
        </div>

        <div className="rounded-2xl border border-[#DDE3DA] bg-white p-5">
          <p className="font-mono text-xs font-medium text-[#4A554C] tabular-nums">04 · Field PWA</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-[#141A15]">
            Installable & Touch-Ready
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4A554C]">
            High-contrast outdoor daylight legibility, optional GPS capture, and cached shell
            access on mobile devices.
          </p>
        </div>
      </section>

      <section id="verification" className="mt-14 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#DDE3DA] bg-[#EDF3EE] lg:col-span-5">
          <ResilientImage
            src="/src/assets/images/shamba_soil_inspection_1796140661778.jpg"
            alt="Agronomist hands inspecting dark moist agricultural loam soil above crop rows"
            className="h-72 w-full object-cover lg:h-full"
            fallbackLabel="Field Soil Inspection"
          />
        </div>

        <div className="flex flex-col justify-center rounded-2xl border border-[#DDE3DA] bg-white p-6 sm:p-10 lg:col-span-7">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-[#1B5E3A]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Cryptographic Chain Verification</span>
          </div>
          <h2
            className="mt-3 font-display text-3xl font-semibold text-[#141A15]"
            style={{ textWrap: 'balance' }}
          >
            Tamper-evident soil and harvest logs from genesis to harvest
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#4A554C]">
            When an observation is recorded—including soil moisture, rainfall, applied inputs,
            optional GPS coordinates, and image SHA-256 digest—the backend links it to the previous
            entry hash and signs the attestation. Any audit re-computes the entire sequence from the
            genesis hash before trusting the record.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#EAEEE8] pt-6 sm:grid-cols-3">
            <div>
              <p className="text-sm font-semibold text-[#141A15]">Canonical Hashing</p>
              <p className="mt-1 text-xs leading-relaxed text-[#4A554C]">
                Deterministic field serialization prevents silent edits or reordering.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#141A15]">Media Fingerprints</p>
              <p className="mt-1 text-xs leading-relaxed text-[#4A554C]">
                Uploaded leaf or soil photos are digested into the signed observation payload.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#141A15]">On-Demand Audit</p>
              <p className="mt-1 text-xs leading-relaxed text-[#4A554C]">
                Verify every link from genesis to head hash directly against SQLite storage.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="agronomy" className="mt-14 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center rounded-2xl border border-[#DDE3DA] bg-white p-6 sm:p-10 lg:col-span-7">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-[#1B5E3A]">
            <Sprout className="h-4 w-4 shrink-0" />
            <span>Contextual Agronomy Engine</span>
          </div>
          <h2
            className="mt-3 font-display text-3xl font-semibold text-[#141A15]"
            style={{ textWrap: 'balance' }}
          >
            Structured 7-day field guidance tied to verified observations
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#4A554C]">
            Instead of generic farming advice, Shamba-Hai evaluates your plot profile, soil class,
            planting date, recent moisture measurements, and optional crop canopy photos to emit a
            concrete 7-day action plan sealed to your plot&apos;s current ledger hash.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-[#2E3A30]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3A]" />
              <span>Irrigation scheduling calibrated to recent rainfall and soil moisture readings</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3A]" />
              <span>Nutrient and organic mulch guidance aligned with crop growth stage</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3A]" />
              <span>Optional multimodal leaf inspection for early pest and disease watch</span>
            </li>
          </ul>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#DDE3DA] bg-[#EDF3EE] lg:col-span-5">
          <ResilientImage
            src="/src/assets/images/shamba_crop_canopy_1796140663031.jpg"
            alt="Healthy green Arabica coffee foliage with morning dew on smallholder farm"
            className="h-72 w-full object-cover lg:h-full"
            fallbackLabel="Healthy Crop Canopy"
          />
        </div>
      </section>

      <section id="access" className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-5">
          <h2 className="font-display text-3xl font-semibold text-[#141A15]">
            Start your verified shamba ledger
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#4A554C]">
            Create a grower account or sign in to register plots, capture field observations, verify
            cryptographic chains, and run live agronomy assessments. All records are stored in
            your private SQLite ledger.
          </p>
        </div>

        <div className="lg:col-span-7">
          <AuthPanel onAuthenticated={onAuthenticated} />
        </div>
      </section>
    </main>
  );
};
