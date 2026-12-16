import { Track } from '../types/music';

interface YTPlayerInstance {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_HOST_ID = 'sonora-youtube-audio-host';
const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

export function extractYouTubeVideoIdClient(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (YOUTUBE_VIDEO_ID_RE.test(trimmed)) return trimmed;

  let parsed: URL;
  try {
    parsed = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`,
    );
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) return null;

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    return YOUTUBE_VIDEO_ID_RE.test(seg) ? seg : null;
  }

  const v = parsed.searchParams.get('v') || '';
  if (YOUTUBE_VIDEO_ID_RE.test(v)) return v;

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
    return YOUTUBE_VIDEO_ID_RE.test(parts[1]) ? parts[1] : null;
  }

  return null;
}

export function isYouTubeTrack(track: Track | null | undefined): boolean {
  if (!track) return false;
  return track.source === 'youtube' || track.previewUrl.startsWith('youtube://');
}

export function getYouTubeVideoIdFromTrack(track: Track | null | undefined): string | null {
  if (!track) return null;
  if (track.previewUrl.startsWith('youtube://')) {
    const id = track.previewUrl.slice('youtube://'.length).trim();
    return YOUTUBE_VIDEO_ID_RE.test(id) ? id : null;
  }
  if (track.id.startsWith('yt_')) {
    const id = track.id.slice(3);
    return YOUTUBE_VIDEO_ID_RE.test(id) ? id : null;
  }
  return null;
}

export interface YouTubePlayerCallbacks {
  onStateChange?: (state: 'playing' | 'paused' | 'ended' | 'buffering') => void;
  onTimeUpdate?: (currentTimeSec: number, durationSec: number) => void;
  onError?: (message: string) => void;
}

class HiddenYouTubeAudioController {
  private apiPromise: Promise<YTNamespace> | null = null;
  private player: YTPlayerInstance | null = null;
  private playerReadyPromise: Promise<YTPlayerInstance> | null = null;
  private pollTimer: number | null = null;
  private callbacks: YouTubePlayerCallbacks = {};
  private active = false;

  setCallbacks(callbacks: YouTubePlayerCallbacks): void {
    this.callbacks = callbacks;
  }

  private loadApi(): Promise<YTNamespace> {
    if (window.YT?.Player) {
      return Promise.resolve(window.YT);
    }
    if (this.apiPromise) return this.apiPromise;

    this.apiPromise = new Promise<YTNamespace>((resolve, reject) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        if (window.YT?.Player) {
          resolve(window.YT);
        } else {
          reject(new Error('YouTube IFrame API failed to initialize.'));
        }
      };

      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.youtube.com/iframe_api"]',
      );
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        tag.onerror = () => reject(new Error('Could not load YouTube IFrame API script.'));
        document.head.appendChild(tag);
      }
    });

    return this.apiPromise;
  }

  private ensureHostElement(): HTMLElement {
    let host = document.getElementById(YT_HOST_ID);
    if (!host) {
      host = document.createElement('div');
      host.id = YT_HOST_ID;
      host.setAttribute('aria-hidden', 'true');
      host.style.position = 'fixed';
      host.style.left = '-9999px';
      host.style.top = '-9999px';
      host.style.width = '200px';
      host.style.height = '200px';
      host.style.opacity = '0.001';
      host.style.pointerEvents = 'none';
      host.style.overflow = 'hidden';
      host.style.zIndex = '-1';
      document.body.appendChild(host);
    }
    return host;
  }

  private async ensurePlayer(initialVideoId: string): Promise<YTPlayerInstance> {
    if (this.player) return this.player;
    if (this.playerReadyPromise) return this.playerReadyPromise;

    this.playerReadyPromise = (async () => {
      const YT = await this.loadApi();
      const host = this.ensureHostElement();
      const targetEl = document.createElement('div');
      host.innerHTML = '';
      host.appendChild(targetEl);

      return await new Promise<YTPlayerInstance>((resolve) => {
        let instance: YTPlayerInstance;
        instance = new YT.Player(targetEl, {
          height: '200',
          width: '200',
          videoId: initialVideoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              this.player = instance;
              resolve(instance);
            },
            onStateChange: (event) => {
              if (!this.active) return;
              const code = event.data;
              if (code === YT.PlayerState.PLAYING) {
                this.startPolling();
                this.callbacks.onStateChange?.('playing');
              } else if (code === YT.PlayerState.PAUSED) {
                this.callbacks.onStateChange?.('paused');
              } else if (code === YT.PlayerState.BUFFERING) {
                this.callbacks.onStateChange?.('buffering');
              } else if (code === YT.PlayerState.ENDED) {
                this.stopPolling();
                this.callbacks.onStateChange?.('ended');
              }
            },
            onError: (event) => {
              if (!this.active) return;
              this.stopPolling();
              const msg =
                event.data === 101 || event.data === 150
                  ? 'The video owner disabled embedded playback for this track.'
                  : event.data === 100
                    ? 'This YouTube video is private or unavailable.'
                    : 'Unable to stream audio from this YouTube video.';
              this.callbacks.onError?.(msg);
            },
          },
        });
      });
    })();

    return this.playerReadyPromise;
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollTimer = window.setInterval(() => {
      if (!this.player || !this.active || (typeof document !== 'undefined' && document.hidden)) return;
      try {
        const cur = this.player.getCurrentTime();
        const dur = this.player.getDuration();
        if (Number.isFinite(cur) && Number.isFinite(dur)) {
          this.callbacks.onTimeUpdate?.(cur, dur);
        }
      } catch {
        // Ignore transient state reads
      }
    }, 250);
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async loadAndPlay(videoId: string, volume0to1: number, muted: boolean): Promise<void> {
    this.active = true;
    const createdNow = !this.player && !this.playerReadyPromise;
    const player = await this.ensurePlayer(videoId);
    this.setVolume(volume0to1, muted);
    if (!createdNow) {
      player.loadVideoById(videoId, 0);
    }
    player.playVideo();
    this.startPolling();
  }

  play(): void {
    this.active = true;
    this.player?.playVideo();
    this.startPolling();
  }

  pause(): void {
    this.player?.pauseVideo();
  }

  stop(): void {
    this.active = false;
    this.stopPolling();
    try {
      this.player?.stopVideo();
    } catch {
      // Ignore if player not yet initialized
    }
  }

  destroy(): void {
    this.active = false;
    this.stopPolling();
    this.callbacks = {};
    try {
      this.player?.stopVideo();
    } catch {
      // Ignore stop error before destroy
    }
    try {
      this.player?.destroy();
    } catch {
      // Ignore destroy error
    }
    this.player = null;
    this.playerReadyPromise = null;
    const host = typeof document !== 'undefined' ? document.getElementById(YT_HOST_ID) : null;
    if (host) {
      host.innerHTML = '';
    }
  }

  seekTo(seconds: number): void {
    if (!this.player) return;
    const clamped = Math.max(0, seconds);
    this.player.seekTo(clamped, true);
    const dur = this.player.getDuration();
    this.callbacks.onTimeUpdate?.(clamped, Number.isFinite(dur) ? dur : 0);
  }

  setVolume(volume0to1: number, muted: boolean): void {
    if (!this.player) return;
    try {
      if (muted || volume0to1 <= 0) {
        this.player.mute();
      } else {
        this.player.unMute();
        this.player.setVolume(Math.round(Math.max(0, Math.min(1, volume0to1)) * 100));
      }
    } catch {
      // Ignore before ready
    }
  }
}

export const youtubeAudioPlayer = new HiddenYouTubeAudioController();
