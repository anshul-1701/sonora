import { useEffect, useState } from 'react';
import { LyricsData } from '../types/music';

export interface PlaybackClockSnapshot {
  currentTimeSec: number;
  durationSec: number;
}

type Listener = () => void;

class PlaybackClockStore {
  private snapshot: PlaybackClockSnapshot = {
    currentTimeSec: 0,
    durationSec: 0,
  };
  private listeners = new Set<Listener>();
  private rafId: number | null = null;
  private boundAudio: HTMLAudioElement | null = null;
  private rafActive = false;
  private visibilityBound = false;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): PlaybackClockSnapshot => this.snapshot;

  getCurrentTime = (): number => this.snapshot.currentTimeSec;

  getDuration = (): number => this.snapshot.durationSec;

  setTime = (currentTimeSec: number, durationSec?: number): void => {
    const safeCur = Number.isFinite(currentTimeSec) && currentTimeSec >= 0 ? currentTimeSec : 0;
    const safeDur =
      typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
        ? durationSec
        : this.snapshot.durationSec;

    if (
      Math.abs(safeCur - this.snapshot.currentTimeSec) < 0.01 &&
      Math.abs(safeDur - this.snapshot.durationSec) < 0.01
    ) {
      return;
    }

    this.snapshot = {
      currentTimeSec: safeCur,
      durationSec: safeDur,
    };
    this.emit();
  };

  setDuration = (durationSec: number): void => {
    if (!Number.isFinite(durationSec) || durationSec <= 0) return;
    if (Math.abs(durationSec - this.snapshot.durationSec) < 0.01) return;
    this.snapshot = {
      ...this.snapshot,
      durationSec,
    };
    this.emit();
  };

  reset = (durationSec = 0): void => {
    const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
    this.snapshot = {
      currentTimeSec: 0,
      durationSec: safeDur,
    };
    this.emit();
  };

  attachAudioRaf = (audio: HTMLAudioElement | null, active: boolean): void => {
    this.boundAudio = audio;
    this.rafActive = Boolean(audio && active);

    if (!this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    if (this.rafActive && (typeof document === 'undefined' || !document.hidden)) {
      this.startRaf();
    } else {
      this.stopRaf();
    }
  };

  destroy = (): void => {
    this.rafActive = false;
    this.boundAudio = null;
    this.stopRaf();
    if (this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = false;
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  };

  private handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.stopRaf();
    } else if (this.rafActive && this.boundAudio) {
      this.startRaf();
    }
  };

  private startRaf(): void {
    if (this.rafId !== null || typeof window === 'undefined') return;
    const tick = () => {
      this.rafId = null;
      if (!this.rafActive || !this.boundAudio || document.hidden) return;
      const audio = this.boundAudio;
      if (!audio.paused) {
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : undefined;
        this.setTime(audio.currentTime, dur);
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopRaf(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const playbackClock = new PlaybackClockStore();

function computeLyricIndex(lyrics: LyricsData | null, currentTimeSec: number): number {
  if (!lyrics || lyrics.synced.length === 0) return -1;
  let found = -1;
  for (let i = 0; i < lyrics.synced.length; i++) {
    if (lyrics.synced[i].timeSec <= currentTimeSec + 0.25) {
      found = i;
    } else {
      break;
    }
  }
  return found;
}

/**
 * Subscribes to playbackClock and only triggers a React state update when
 * the active lyric line index actually transitions — zero per-frame re-renders.
 */
export function useSyncedLyricIndex(lyrics: LyricsData | null, enabled = true): number {
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    enabled ? computeLyricIndex(lyrics, playbackClock.getCurrentTime()) : -1,
  );

  useEffect(() => {
    if (!enabled) {
      setActiveIndex(-1);
      return;
    }
    const syncNow = () => {
      const next = computeLyricIndex(lyrics, playbackClock.getCurrentTime());
      setActiveIndex((prev) => (prev === next ? prev : next));
    };
    syncNow();
    return playbackClock.subscribe(syncNow);
  }, [lyrics, enabled]);

  return activeIndex;
}
