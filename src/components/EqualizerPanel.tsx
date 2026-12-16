import React, { useEffect, useRef } from 'react';
import { RotateCcw, Sliders, X } from 'lucide-react';
import { audioEqualizer, EQ_BANDS_DEFAULT, EQ_PRESETS } from '../lib/audioEngine';

interface EqualizerPanelProps {
  enabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  gains: [number, number, number, number, number];
  onChangeGains: (gains: [number, number, number, number, number], presetId: string) => void;
  preampDb: number;
  onChangePreamp: (db: number) => void;
  activePresetId: string;
  isPlaying: boolean;
  embedded?: boolean;
  onClose: () => void;
}

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({
  enabled,
  onToggleEnabled,
  gains,
  onChangeGains,
  preampDb,
  onChangePreamp,
  activePresetId,
  isPlaying,
  embedded = false,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = audioEqualizer.getBinCount();
    const dataArray = new Uint8Array(new ArrayBuffer(bufferLength));

    const renderFrame = () => {
      rafId = 0;
      if (document.hidden) return;
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const hasAudio = audioEqualizer.getFrequencyData(dataArray);
      const barCount = 28;
      const gap = 3;
      const barWidth = (width - gap * (barCount - 1)) / barCount;

      for (let i = 0; i < barCount; i++) {
        const idx = Math.min(dataArray.length - 1, Math.floor((i / barCount) * (dataArray.length * 0.75)));
        const val = hasAudio && isPlaying ? dataArray[idx] / 255 : 0.06;
        const barHeight = Math.max(4, val * (height - 8));
        const x = i * (barWidth + gap);
        const y = height - barHeight;

        ctx.fillStyle = enabled ? 'rgba(29, 185, 84, 0.88)' : 'rgba(161, 161, 170, 0.45)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      if (isPlaying && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (isPlaying && !rafId) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, isPlaying]);

  const handleBandChange = (bandIndex: number, value: number) => {
    const next = [...gains] as [number, number, number, number, number];
    next[bandIndex] = value;
    onChangeGains(next, 'custom');
  };

  const preampPct = ((preampDb + 12) / 24) * 100;

  return (
    <div className={`flex flex-col h-full bg-transparent ${embedded ? '' : 'border-l border-white/[0.08] bg-[#040507]/60'}`}>
      {!embedded && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 sonora-cosmic-icon" />
            <h3 className="text-sm font-semibold font-display text-[#F4F4F5]">Studio Equalizer</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleEnabled(!enabled)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                enabled
                  ? 'bg-[#1DB954] text-[#09090B]'
                  : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white'
              }`}
            >
              {enabled ? 'Active' : 'Bypassed'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Equalizer"
              className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {embedded && (
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#A1A1AA]">5-Band Studio DSP</span>
            <button
              type="button"
              onClick={() => onToggleEnabled(!enabled)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                enabled
                  ? 'bg-[#1DB954] text-[#09090B]'
                  : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white'
              }`}
            >
              {enabled ? 'Active' : 'Bypassed'}
            </button>
          </div>
        )}

        {/* Live Spectrum */}
        <div className="bg-white/[0.04] border border-white/[0.08] rounded-xl p-3">
          <div className="flex items-center justify-between text-xs text-[#A1A1AA] mb-2">
            <span>Output Spectrum</span>
            <span className="font-mono">{enabled ? '5-Band DSP' : 'Bypass'}</span>
          </div>
          <canvas ref={canvasRef} width={280} height={72} className="w-full h-[72px] block" />
        </div>

        {/* Presets */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1AA]">Sound Profiles</span>
            <button
              type="button"
              onClick={() => {
                onChangeGains([0, 0, 0, 0, 0], 'flat');
                onChangePreamp(0);
              }}
              className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {EQ_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeGains(preset.gains, preset.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer truncate ${
                  activePresetId === preset.id
                    ? 'bg-[#1DB954]/20 text-[#1ED760] border border-[#1DB954]/40'
                    : 'bg-white/[0.04] text-[#E4E4E7] border border-white/[0.06] hover:bg-white/[0.08]'
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        {/* Preamp */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#A1A1AA]">Preamp Gain</span>
            <span className="font-mono text-[#F4F4F5]">
              {preampDb > 0 ? `+${preampDb.toFixed(1)}` : preampDb.toFixed(1)} dB
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={preampDb}
            onChange={(e) => onChangePreamp(Number.parseFloat(e.target.value))}
            style={{ '--range-pct': `${preampPct}%` } as React.CSSProperties}
            className="w-full sonora-range"
          />
        </div>

        {/* 5 Vertical Parametric Bands */}
        <div className="space-y-3">
          <span className="text-xs font-medium text-[#A1A1AA] block">Frequency Bands</span>
          <div className="grid grid-cols-5 gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl p-4">
            {EQ_BANDS_DEFAULT.map((band, idx) => {
              const val = gains[idx];
              return (
                <div key={band.id} className="flex flex-col items-center gap-2.5">
                  <span className="text-[11px] font-mono text-[#1ED760]">
                    {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                  </span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    aria-label={`${band.label} gain`}
                    onChange={(e) => handleBandChange(idx, Number.parseFloat(e.target.value))}
                    className="h-28 eq-vertical"
                  />
                  <span className="text-[11px] font-mono text-[#A1A1AA] whitespace-nowrap">
                    {band.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
