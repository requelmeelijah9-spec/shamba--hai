import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { verifyPlotChain } from '../api/client';
import { ChainVerificationReport, Plot } from '../types';

interface VerificationSectionProps {
  token: string;
  plot: Plot | null;
}

export const VerificationSection: React.FC<VerificationSectionProps> = ({ token, plot }) => {
  const [report, setReport] = useState<ChainVerificationReport | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plot) {
    return (
      <div className="rounded-2xl border border-[#DDE3DA] bg-white p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-[#141A15]">No Active Plot Selected</h2>
        <p className="mt-2 text-sm text-[#4A554C]">
          Select a plot in the Plots view to run cryptographic hash-chain verification.
        </p>
      </div>
    );
  }

  const handleVerify = async () => {
    setError(null);
    setVerifying(true);
    try {
      const result = await verifyPlotChain(token, plot.id);
      setReport(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#DDE3DA] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141A15]">
              Zero-Trust Chain Verification
            </h2>
            <p className="mt-1 text-sm text-[#4A554C]">
              Recomputes every SHA-256 link and HMAC-SHA256 attestation signature for{' '}
              <span className="font-medium text-[#141A15]">{plot.name}</span> directly on the server.
            </p>
          </div>

          <button
            type="button"
            onClick={handleVerify}
            disabled={verifying}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#1B5E3A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#14482C] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 shrink-0 ${verifying ? 'animate-spin' : ''}`} />
            <span>{verifying ? 'Verifying Chain...' : 'Run Integrity Verification'}</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            {error}
          </div>
        )}

        {report && (
          <div className="mt-6 space-y-6 border-t border-[#EAEEE8] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DDE3DA] bg-[#F8F9F7] p-4">
              <div className="flex items-center gap-3">
                {report.valid ? (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#1B5E3A]" />
                ) : (
                  <AlertTriangle className="h-6 w-6 shrink-0 text-[#B91C1C]" />
                )}
                <div>
                  <p className="font-display text-base font-semibold text-[#141A15]">
                    {report.valid
                      ? 'Verified Integrity — Chain Intact'
                      : `Integrity Mismatch Detected at Entry #${report.broken_at_id}`}
                  </p>
                  <p className="text-xs text-[#4A554C]">
                    Audited {new Date(report.verified_at).toLocaleString()} ·{' '}
                    <span className="font-mono tabular-nums">{report.verified_count}</span>{' '}
                    {report.verified_count === 1 ? 'record' : 'records'} checked
                  </p>
                </div>
              </div>

              <div className="font-mono text-xs text-[#4A554C] tabular-nums">
                {report.head_hash
                  ? `Head ${report.head_hash.slice(0, 16)}...`
                  : 'Empty genesis ledger'}
              </div>
            </div>

            {report.links.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DDE3DA] text-xs font-medium text-[#4A554C]">
                      <th className="py-2.5 pr-4">Entry</th>
                      <th className="py-2.5 pr-4">Timestamp</th>
                      <th className="py-2.5 pr-4">Previous Hash</th>
                      <th className="py-2.5 pr-4">Record Hash</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEEE8]">
                    {report.links.map((link) => (
                      <tr key={link.observation_id} className="hover:bg-[#F8F9F7]">
                        <td className="py-3 pr-4 font-mono text-xs font-medium tabular-nums text-[#141A15]">
                          #{link.observation_id}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-[#4A554C] whitespace-nowrap">
                          {new Date(link.recorded_at).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#4A554C]">
                          {link.prev_hash.slice(0, 16)}...
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#141A15]">
                          {link.record_hash.slice(0, 16)}...
                        </td>
                        <td className="py-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                              link.verified ? 'text-[#1B5E3A]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {link.verified ? (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>Verified</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="h-3.5 w-3.5" />
                                <span>Mismatch</span>
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#4A554C]">
                No observations exist in this plot yet. Record an observation to establish the first
                cryptographic link.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
