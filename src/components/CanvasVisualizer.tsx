import React, { useEffect, useRef } from 'react';
import { audioEqualizer } from '../lib/audioEngine';

interface CanvasVisualizerProps {
  isPlaying: boolean;
  isYouTube?: boolean;
  height?: number;
  barCount?: number;
  className?: string;
}

export const CanvasVisualizer: React.FC<CanvasVisualizerProps> = ({
  isPlaying,
  isYouTube = false,
  height = 44,
  barCount = 36,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = canvas.clientWidth || 280;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const binCount = audioEqualizer.getBinCount();
    const dataArray = new Uint8Array(new ArrayBuffer(binCount));
    const smoothed = new Float32Array(barCount);
    let rafId = 0;
    let phase = 0;

    const renderLoop = () => {
      rafId = 0;
      if (document.hidden) return;
      draw();
    };

    const draw = () => {
      const w = canvas.clientWidth || cssWidth;
      const h = height;
      ctx.clearRect(0, 0, w, h);

      const hasAudio = !isYouTube && audioEqualizer.getFrequencyData(dataArray);
      let energySum = 0;
      if (hasAudio) {
        for (let i = 0; i < dataArray.length; i++) energySum += dataArray[i];
      }
      const hasLiveSignal = hasAudio && energySum > 10;

      const gap = 3;
      const barWidth = Math.max(2, (w - gap * (barCount - 1)) / barCount);

      if (!prefersReducedMotion && isPlaying) {
        phase += 0.085;
      }

      for (let i = 0; i < barCount; i++) {
        let target = 0.08;
        if (isPlaying) {
          if (prefersReducedMotion) {
            target = 0.25 + ((i * 7) % 5) * 0.1;
          } else if (hasLiveSignal) {
            const binIdx = Math.min(
              dataArray.length - 1,
              Math.floor((i / barCount) * (dataArray.length * 0.78)),
            );
            target = Math.max(0.1, dataArray[binIdx] / 255);
          } else {
            // Smooth harmonic wave fallback when streaming cross-origin YouTube audio
            const waveA = Math.sin(phase * 1.4 + i * 0.42) * 0.26;
            const waveB = Math.cos(phase * 2.1 - i * 0.27) * 0.18;
            target = Math.max(0.12, Math.min(0.9, 0.44 + waveA + waveB));
          }
        }

        smoothed[i] = smoothed[i] + (target - smoothed[i]) * 0.28;
        const barHeight = Math.max(3, smoothed[i] * (h - 6));
        const x = i * (barWidth + gap);
        const y = h - barHeight;

        const hueShift = isPlaying ? (phase * 14 + i * 5) % 360 : 0;
        const grad = ctx.createLinearGradient(0, y, 0, h);
        if (isPlaying) {
          // Oscillate strictly across emerald (145) -> cyan (188) -> solar gold (44) without purple
          const waveColor = Math.sin((phase * 0.6) + i * 0.16);
          const topColor =
            waveColor > 0.35
              ? 'rgba(34, 211, 238, 0.94)'
              : waveColor < -0.35
                ? 'rgba(251, 191, 36, 0.88)'
                : 'rgba(30, 215, 96, 0.94)';
          const bottomColor =
            hueShift > 180 ? 'rgba(20, 184, 166, 0.24)' : 'rgba(29, 185, 84, 0.2)';
          grad.addColorStop(0, topColor);
          grad.addColorStop(1, bottomColor);
        } else {
          grad.addColorStop(0, 'rgba(161, 161, 170, 0.35)');
          grad.addColorStop(1, 'rgba(161, 161, 170, 0.12)');
        }
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      if (document.hidden) return;
      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(renderLoop);
      } else {
        const stillSettling = smoothed.some((v) => Math.abs(v - 0.08) > 0.01);
        if (!isPlaying && stillSettling && !prefersReducedMotion) {
          rafId = requestAnimationFrame(renderLoop);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (isPlaying && !prefersReducedMotion && !rafId) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    draw();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [barCount, height, isPlaying, isYouTube]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      aria-hidden="true"
      className={`w-full block ${className}`}
    />
  );
};
