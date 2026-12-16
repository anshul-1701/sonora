import React from 'react';

interface SonoraLogoProps {
  isPlaying?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const SonoraLogo: React.FC<SonoraLogoProps> = ({
  isPlaying = false,
  size = 'md',
  className = '',
}) => {
  const dim = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${dim} ${className}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sonora-minimal-ring" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1ED760" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#22D3EE" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Minimal single orbital hairline */}
        <g className={`sonora-orbit-ring ${isPlaying ? 'sonora-orbit-ring--playing' : ''}`}>
          <circle
            cx="12"
            cy="12"
            r="9.75"
            stroke="url(#sonora-minimal-ring)"
            strokeWidth="1.5"
            strokeDasharray="51.5 9.8"
            strokeLinecap="round"
          />
          <circle cx="21.75" cy="12" r="1.15" fill="#22D3EE" />
        </g>

        {/* Clean minimal sound-bar glyph */}
        <rect x="8.25" y="9.75" width="1.5" height="4.5" rx="0.75" fill="#F4F4F5" opacity="0.85" />
        <rect
          x="11.25"
          y="7.75"
          width="1.5"
          height="8.5"
          rx="0.75"
          className={isPlaying ? 'sonora-cosmic-icon' : ''}
          fill="currentColor"
          style={{ color: '#1ED760' }}
        />
        <rect x="14.25" y="9.75" width="1.5" height="4.5" rx="0.75" fill="#F4F4F5" opacity="0.85" />
      </svg>
    </span>
  );
};
