import React, { useState } from 'react';
import { Lock, UserPlus } from 'lucide-react';
import { loginAccount, registerAccount } from '../api/client';
import { AuthMode, UserProfile } from '../types';

interface AuthPanelProps {
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export const AuthPanel: React.FC<AuthPanelProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>(AuthMode.LOGIN);
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [region, setRegion] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === AuthMode.REGISTER) {
        const result = await registerAccount({
          full_name: fullName,
          identifier,
          region,
          password,
        });
        onAuthenticated(result.token, result.user);
      } else {
        const result = await loginAccount({
          identifier,
          password,
        });
        onAuthenticated(result.token, result.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#DDE3DA] bg-white p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4 border-b border-[#EAEEE8] pb-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#141A15]">
            {mode === AuthMode.LOGIN ? 'Farmer & Agronomist Sign In' : 'Create Shamba Account'}
          </h2>
          <p className="mt-1 text-sm text-[#4A554C]">
            {mode === AuthMode.LOGIN
              ? 'Access your registered plots, signed field logs, and agronomy advisories.'
              : 'Register a private grower identity to anchor verifiable field records.'}
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Authentication mode"
        className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#F1F4EF] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === AuthMode.LOGIN}
          onClick={() => {
            setMode(AuthMode.LOGIN);
            setError(null);
          }}
          className={`min-h-[44px] rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            mode === AuthMode.LOGIN
              ? 'bg-white text-[#141A15] shadow-xs'
              : 'text-[#4A554C] hover:text-[#141A15]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === AuthMode.REGISTER}
          onClick={() => {
            setMode(AuthMode.REGISTER);
            setError(null);
          }}
          className={`min-h-[44px] rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            mode === AuthMode.REGISTER
              ? 'bg-white text-[#141A15] shadow-xs'
              : 'text-[#4A554C] hover:text-[#141A15]'
          }`}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === AuthMode.REGISTER && (
          <>
            <div>
              <label htmlFor="auth-fullname" className="block text-sm font-medium text-[#141A15]">
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-region" className="block text-sm font-medium text-[#141A15]">
                County or Agricultural Region
              </label>
              <input
                id="auth-region"
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="Enter county or sub-county"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>
          </>
        )}

        <div>
          <label htmlFor="auth-identifier" className="block text-sm font-medium text-[#141A15]">
            Email or Phone Identifier
          </label>
          <input
            id="auth-identifier"
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Enter email or phone number"
            className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#CFD7CC] bg-white px-3.5 py-2 text-sm text-[#141A15] placeholder:text-[#7B877D] focus:border-[#1B5E3A] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-sm font-medium text-[#141A15]">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === AuthMode.LOGIN ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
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
          className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#1B5E3A] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#14482C] disabled:opacity-60"
        >
          {mode === AuthMode.LOGIN ? (
            <Lock className="h-4 w-4 shrink-0" />
          ) : (
            <UserPlus className="h-4 w-4 shrink-0" />
          )}
          <span>
            {submitting
              ? 'Authenticating...'
              : mode === AuthMode.LOGIN
                ? 'Sign In'
                : 'Register Account'}
          </span>
        </button>
      </form>
    </div>
  );
};
