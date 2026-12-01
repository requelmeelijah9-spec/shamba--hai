import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../pwa';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#B45309] bg-[#FEF3C7] px-3 py-2 text-xs font-medium text-[#78350F] shadow-md md:bottom-4"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline Mode — Cached app shell active</span>
    </div>
  );
};
