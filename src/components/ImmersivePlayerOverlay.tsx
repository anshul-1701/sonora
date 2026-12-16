import React, { useEffect, useRef } from 'react';
import {
  AudioLines,
  Check,
  Download,
  Loader2,
  Mic2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSyncedLyricIndex } from '../lib/playbackClock';
import { isYouTubeTrack } from '../lib/youtubePlayer';
import { LyricsData, Track } from '../types/music';
import { AnimatedHeartIcon } from './AnimatedHeartIcon';
import { CanvasVisualizer } from './CanvasVisualizer';
import { CosmicBackdrop } from './CosmicBackdrop';
import { CoverArt } from './CoverArt';
import { ProgressBar } from './ProgressBar';
import { SonoraLogo } from './SonoraLogo';

interface ImmersivePlayerOverlayProps {
  open: boolean;
  track: Track | null;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: boolean;
  isLiked: boolean;
  isOffline: boolean;
  isDownloading: boolean;
  showVisualizer: boolean;
  lyrics: LyricsData | null;
  loadingLyrics: boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleLike: (track: Track) => void;
  onToggleOffline: (track: Track) => void;
  onToggleVisualizer: () => void;
  onOpenEqualizer: () => void;
  onOpenArtist: (artistName: string) => void;
}

export const ImmersivePlayerOverlay: React.FC<ImmersivePlayerOverlayProps> = ({
  open,
  track,
  isPlaying,
  volume,
  muted,
  shuffle,
  repeat,
  isLiked,
  isOffline,
  isDownloading,
  showVisualizer,
  lyrics,
  loadingLyrics,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onToggleRepeat,
  onToggleMute,
  onChangeVolume,
  onToggleLike,
  onToggleOffline,
  onToggleVisualizer,
  onOpenEqualizer,
  onOpenArtist,
}) => {
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const [backdropFailed, setBackdropFailed] = React.useState(false);

  useEffect(() => {
    setBackdropFailed(false);
  }, [track?.artworkUrl]);

  const activeIndex = useSyncedLyricIndex(lyrics, open);

  useEffect(() => {
    if (open && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [open, activeIndex]);

  if (!open || !track) return null;

  const volPct = Math.min(100, Math.max(0, (muted ? 0 : volume) * 100));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#000000] text-[#F4F4F5] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Immersive Now Playing and Lyrics"
    >
      <CosmicBackdrop />

      {/* Dynamic Atmospheric Album Glow */}
      {track.artworkUrl && !backdropFailed && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={track.artworkUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="w-full h-full object-cover scale-125 blur-3xl opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-[#040507]/55 to-black/75" />
        </div>
      )}

      {/* Top Theater Bar */}
      <header className="relative z-10 h-16 px-6 md:px-10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <SonoraLogo isPlaying={isPlaying} size="sm" />
          <span className="text-sm font-semibold font-display text-[#F4F4F5] truncate">
            Now Playing · {track.album}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleVisualizer}
            aria-pressed={showVisualizer}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              showVisualizer
                ? 'bg-[#1DB954]/20 text-[#1ED760] border border-[#1DB954]/30'
                : 'bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5]'
            }`}
          >
            <AudioLines className={`w-3.5 h-3.5 ${showVisualizer ? 'sonora-cosmic-icon' : ''}`} />
            Visualizer
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenEqualizer();
            }}
            className="px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5 sonora-cosmic-icon" />
            Equalizer
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit full-screen mode"
            className="px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Exit Theater (F)
          </button>
        </div>
      </header>

      {/* Split Theater Stage: Left Artwork & Transport, Right Synced Lyrics */}
      <div className="relative z-10 flex-1 min-h-0 px-6 md:px-12 py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-8 lg:gap-14 max-w-7xl w-full mx-auto items-center">
        {/* Left: High-res Cover + Metadata + Transport */}
        <div className="flex flex-col items-center lg:items-start space-y-6 w-full max-w-[420px] mx-auto">
          <CoverArt
            src={track.artworkUrl}
            title={track.title}
            type="album"
            alt={track.title}
            rounded="2xl"
            className="w-64 h-64 sm:w-80 sm:h-80 lg:w-full lg:aspect-square border border-white/[0.1] shadow-2xl"
          />

          <div className="w-full flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h2 className="text-2xl md:text-3xl font-bold font-display text-white truncate">
                {track.title}
              </h2>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenArtist(track.artist);
                }}
                className="text-base text-[#D4D4D8] hover:text-white hover:underline truncate block max-w-full cursor-pointer"
              >
                {track.artist}
              </button>
              <p className="text-xs text-[#A1A1AA]">
                {track.genre}
                {track.moods?.[0] ? ` · ${track.moods[0]}` : ''}
                {track.releaseDate ? ` · ${track.releaseDate}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 pt-1">
              <button
                type="button"
                onClick={() => onToggleLike(track)}
                aria-label={isLiked ? 'Unlike song' : 'Like song'}
                className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                  isLiked
                    ? 'text-[#1DB954] bg-[#1DB954]/15'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
              <AnimatedHeartIcon liked={isLiked} className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleOffline(track)}
                disabled={isDownloading}
                aria-label={isOffline ? 'Saved offline' : 'Save offline'}
                className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                  isOffline
                    ? 'text-[#1DB954] bg-[#1DB954]/15'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                {isDownloading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isOffline ? (
                  <Check className="w-5 h-5" />
                ) : (
                  <Download className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Subtle Canvas Audio Visualizer */}
          {showVisualizer && (
            <div className="w-full rounded-xl bg-black/35 border border-white/[0.08] px-3 py-2">
              <CanvasVisualizer
                isPlaying={isPlaying}
                isYouTube={isYouTubeTrack(track)}
                height={38}
                barCount={44}
              />
            </div>
          )}

          {/* Scrub Bar */}
          <ProgressBar
            variant="immersive"
            trackDurationMs={track.durationMs}
            onSeek={onSeek}
            ariaLabel="Immersive playback position"
          />

          {/* Transport Row + Volume */}
          <div className="w-full flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                className={`p-2 rounded-full transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer ${
                  shuffle
                    ? 'sonora-cosmic-icon -rotate-6'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous track"
                className="p-2 text-white hover:text-[#22D3EE] transition-colors cursor-pointer"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="relative w-12 h-12 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
              >
                {isPlaying && (
                  <span
                    aria-hidden="true"
                    className="sonora-play-halo pointer-events-none absolute -inset-2 rounded-full bg-gradient-to-tr from-[#1DB954]/80 via-[#22D3EE]/60 to-[#FBBF24]/55 -z-10"
                  />
                )}
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                className="p-2 text-white hover:text-[#22D3EE] transition-colors cursor-pointer"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onToggleRepeat}
                aria-label="Toggle repeat"
                className={`p-2 rounded-full transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer ${
                  repeat
                    ? 'sonora-cosmic-icon rotate-12'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="p-1.5 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => onChangeVolume(Number.parseFloat(e.target.value))}
                aria-label="Immersive volume"
                style={{ '--range-pct': `${volPct}%` } as React.CSSProperties}
                className="w-24 sonora-range"
              />
            </div>
          </div>
        </div>

        {/* Right: Oversized Synchronized Lyrics Stage */}
        <div className="h-[44vh] lg:h-[74vh] overflow-y-auto pr-2 md:pr-6 flex flex-col">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#A1A1AA] mb-6 sticky top-0 py-2">
            <Mic2 className="w-4 h-4 sonora-cosmic-icon" />
            <span>Synchronized Lyrics</span>
          </div>

          {loadingLyrics ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-sm text-[#A1A1AA]">
              <Loader2 className="w-6 h-6 animate-spin text-[#1DB954]" />
              <span>Syncing timed lyrics...</span>
            </div>
          ) : lyrics?.instrumental ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2">
              <p className="text-xl font-semibold font-display text-white">Instrumental Recording</p>
              <p className="text-sm text-[#A1A1AA]">Enjoy the pure instrumentation and studio EQ.</p>
            </div>
          ) : lyrics && lyrics.synced.length > 0 ? (
            <div className="space-y-4 pb-28">
              {lyrics.synced.map((line, idx) => {
                const isActive = idx === activeIndex;
                const isPast = activeIndex >= 0 && idx < activeIndex;
                return (
                  <button
                    key={`${line.timeSec}-${idx}`}
                    ref={isActive ? activeLineRef : undefined}
                    type="button"
                    onClick={() => onSeek(line.timeSec)}
                    className={`block w-full text-left font-display transition-all duration-200 cursor-pointer leading-snug ${
                      isActive
                        ? 'text-2xl md:text-4xl font-bold text-white scale-[1.01] origin-left'
                        : isPast
                          ? 'text-lg md:text-2xl font-semibold text-white/35 hover:text-white/75'
                          : 'text-lg md:text-2xl font-semibold text-white/55 hover:text-white'
                    }`}
                  >
                    {line.text}
                  </button>
                );
              })}
            </div>
          ) : lyrics && lyrics.plain.length > 0 ? (
            <div className="space-y-3 pb-24">
              {lyrics.plain.map((line, idx) => (
                <p key={idx} className="text-lg md:text-xl font-medium text-[#E4E4E7] leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2">
              <p className="text-lg font-semibold text-[#E4E4E7]">Lyrics unavailable for this track</p>
              <p className="text-sm text-[#A1A1AA] max-w-md">
                Synced lyrics are matched automatically whenever available in LRCLIB.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
