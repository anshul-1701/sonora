import React from 'react';

interface MiniSoundwaveProps {
  active: boolean;
  className?: string;
}

export const MiniSoundwave: React.FC<MiniSoundwaveProps> = ({ active, className = '' }) => {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end gap-[2px] h-3.5 w-3.5 shrink-0 ${className}`}
    >
      <span
        className={`w-[2.5px] rounded-full origin-bottom transition-opacity duration-200 ${
          active ? 'sonora-eq-bar sonora-eq-bar-1 bg-[#1ED760]' : 'h-1 bg-[#1DB954] opacity-65'
        }`}
      />
      <span
        className={`w-[2.5px] rounded-full origin-bottom transition-opacity duration-200 ${
          active ? 'sonora-eq-bar sonora-eq-bar-2 bg-[#22D3EE]' : 'h-1.5 bg-[#1DB954] opacity-65'
        }`}
      />
      <span
        className={`w-[2.5px] rounded-full origin-bottom transition-opacity duration-200 ${
          active ? 'sonora-eq-bar sonora-eq-bar-3 bg-[#FBBF24]' : 'h-1 bg-[#1DB954] opacity-65'
        }`}
      />
    </span>
  );
};
