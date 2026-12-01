import React from 'react';
import { ClipboardList, LayoutGrid, MapPin, ShieldCheck } from 'lucide-react';
import { AppTab } from '../types';

interface MobileBottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activeTab, onSelectTab }) => {
  const items = [
    { id: AppTab.OVERVIEW, label: 'Overview', Icon: LayoutGrid },
    { id: AppTab.PLOTS, label: 'Plots', Icon: MapPin },
    { id: AppTab.OBSERVATIONS, label: 'Logs', Icon: ClipboardList },
    { id: AppTab.VERIFY, label: 'Verify', Icon: ShieldCheck },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#DDE3DA] bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="grid h-16 grid-cols-4 items-center">
        {items.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#1B5E3A]' : 'text-[#4A554C]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
