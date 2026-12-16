import React, { useSyncExternalStore } from 'react';
import { playbackClock } from '../lib/playbackClock';
import { formatDuration } from './TrackRow';

interface ProgressBarProps {
  trackDurationMs?: number;
  onSeek: (timeSec: number) => void;
  variant?: 'footer' | 'immersive';
  ariaLabel?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = React.memo(
  ({
    trackDurationMs = 0,
    onSeek,
    variant = 'footer',
    ariaLabel = 'Playback position',
  }) => {
    const { currentTimeSec, durationSec } = useSyncExternalStore(
      playbackClock.subscribe,
      playbackClock.getSnapshot,
      playbackClock.getSnapshot,
    );

    const effectiveTotalSec =
      Number.isFinite(durationSec) && durationSec > 0
        ? durationSec
        : trackDurationMs > 0
          ? trackDurationMs / 1000
          : 0;

    const progressPct = Math.min(
      100,
      Math.max(0, (currentTimeSec / (effectiveTotalSec || 1)) * 100),
    );

    if (variant === 'immersive') {
      const sliderMax = effectiveTotalSec || 1;
      return (
        <div className="w-full space-y-2">
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={0.1}
            value={Math.min(currentTimeSec, sliderMax)}
            onChange={(e) => onSeek(Number.parseFloat(e.target.value))}
            aria-label={ariaLabel}
            style={{ '--range-pct': `${progressPct}%` } as React.CSSProperties}
            className="w-full sonora-range"
          />
          <div className="flex items-center justify-between text-xs font-mono text-[#A1A1AA]">
            <span>{formatDuration(currentTimeSec * 1000)}</span>
            <span>{formatDuration(sliderMax * 1000)}</span>
          </div>
        </div>
      );
    }

    const sliderMax = effectiveTotalSec || 1;
    return (
      <div className="w-full flex items-center gap-2">
        <span className="text-[11px] font-mono text-[#A1A1AA] w-9 text-right">
          {formatDuration(currentTimeSec * 1000)}
        </span>
        <input
          type="range"
          min={0}
          max={sliderMax}
          step={0.1}
          value={Math.min(currentTimeSec, sliderMax)}
          onChange={(e) => onSeek(Number.parseFloat(e.target.value))}
          aria-label={ariaLabel}
          style={{ '--range-pct': `${progressPct}%` } as React.CSSProperties}
          className="flex-1 sonora-range"
        />
        <span className="text-[11px] font-mono text-[#A1A1AA] w-9">
          {formatDuration(effectiveTotalSec * 1000)}
        </span>
      </div>
    );
  },
);

ProgressBar.displayName = 'ProgressBar';
