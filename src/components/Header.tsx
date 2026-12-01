import React from 'react';
import { AppTab, UserProfile } from '../types';

interface HeaderProps {
  user: UserProfile | null;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onPrimaryAction: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeTab,
  onSelectTab,
  onPrimaryAction,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DDE3DA] bg-[#F8F9F7]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab(AppTab.OVERVIEW);
          }}
          className="font-display text-xl font-bold tracking-tight text-[#141A15] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A]"
        >
          Shamba-Hai
        </a>

        {user ? (
          <nav
            aria-label="Workspace navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A554C]"
          >
            {[
              { id: AppTab.OVERVIEW, label: 'Overview' },
              { id: AppTab.PLOTS, label: 'Plots' },
              { id: AppTab.OBSERVATIONS, label: 'Field Logs' },
              { id: AppTab.VERIFY, label: 'Verify' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[40px] px-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A] ${
                  activeTab === item.id
                    ? 'text-[#1B5E3A] underline decoration-2 underline-offset-8'
                    : 'text-[#4A554C] hover:text-[#141A15]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        ) : (
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A554C]"
          >
            <a
              href="#overview"
              className="hover:text-[#141A15] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#verification"
              className="hover:text-[#141A15] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              Verification
            </a>
            <a
              href="#agronomy"
              className="hover:text-[#141A15] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              Agronomy
            </a>
            <a
              href="#access"
              className="hover:text-[#141A15] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              Access
            </a>
          </nav>
        )}

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="min-h-[44px] rounded-lg bg-[#1B5E3A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#14482C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A]"
          >
            {user ? 'Sign Out' : 'Sign In'}
          </button>
        </div>
      </div>
    </header>
  );
};
