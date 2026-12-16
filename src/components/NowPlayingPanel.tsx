import React from 'react';
import {
  AudioLines,
  Check,
  Disc3,
  Download,
  ListMusic,
  ListPlus,
  Loader2,
  Maximize2,
  Mic2,
  Pause,
  Play,
} from 'lucide-react';
import { isYouTubeTrack } from '../lib/youtubePlayer';
import { Track } from '../types/music';
import { AnimatedHeartIcon } from './AnimatedHeartIcon';
import { CanvasVisualizer } from './CanvasVisualizer';
import { CoverArt } from './CoverArt';
import { formatDuration } from './TrackRow';

interface NowPlayingPanelProps {
  track: Track | null;
  isPlaying: boolean;
  isLiked: boolean;
  isOffline: boolean;
  isDownloading: boolean;
  showVisualizer: boolean;
  artistTrackCount: number;
  upcomingTracks: Track[];
  onTogglePlay: () => void;
  onToggleLike: (track: Track) => void;
  onToggleOffline: (track: Track) => void;
  onToggleVisualizer: () => void;
  onAddToPlaylist: (track: Track) => void;
  onOpenArtist: (artistName: string) => void;
  onOpenQueue: () => void;
  onOpenLyrics: () => void;
  onOpenImmersive: () => void;
  onPlayTrack: (track: Track) => void;
}

export const NowPlayingPanel: React.FC<NowPlayingPanelProps> = ({
  track,
  isPlaying,
  isLiked,
  isOffline,
  isDownloading,
  showVisualizer,
  artistTrackCount,
  upcomingTracks,
  onTogglePlay,
  onToggleLike,
  onToggleOffline,
  onToggleVisualizer,
  onAddToPlaylist,
  onOpenArtist,
  onOpenQueue,
  onOpenLyrics,
  onOpenImmersive,
  onPlayTrack,
}) => {
  const [backdropFailed, setBackdropFailed] = React.useState(false);

  React.useEffect(() => {
    setBackdropFailed(false);
  }, [track?.artworkUrl]);

  if (!track) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
          <Disc3 className="w-8 h-8 sonora-cosmic-icon animate-spin" style={{ animationDuration: '14s' }} />
        </div>
        <div className="space-y-1.5 max-w-[240px]">
          <p className="text-sm font-semibold font-display text-[#F4F4F5]">Ready to Play</p>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            Pick any song, Daily Mix, or artist spotlight to view live artwork, lyrics, and upcoming queue.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 overflow-y-auto">
      {/* Subtle Ambient Album Art Backdrop Glow */}
      {track.artworkUrl && !backdropFailed && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden">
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
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/65 to-transparent" />
        </div>
      )}

      <div className="relative z-10 p-4 space-y-5">
        {/* Album Artwork Card */}
        <div className="group relative aspect-square w-full rounded-xl overflow-hidden bg-white/[0.04] border border-white/[0.08] shadow-2xl">
          <CoverArt
            src={track.artworkUrl}
            title={track.title}
            type="album"
            alt={`${track.title} cover`}
            rounded="xl"
            className="w-full h-full"
            imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
          />

          <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <button
              type="button"
              onClick={onOpenImmersive}
              className="px-3 py-1.5 rounded-full bg-black/70 hover:bg-black text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Theater Mode
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="relative w-10 h-10 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
            >
              {isPlaying && (
                <span
                  aria-hidden="true"
                  className="sonora-play-halo pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-[#1DB954]/75 via-[#22D3EE]/55 to-[#FBBF24]/55 -z-10"
                />
              )}
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
          </div>
        </div>

        {/* Title, Singer & Quick Actions */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <button
              type="button"
              onClick={onOpenImmersive}
              className="text-left text-lg font-bold font-display text-[#F4F4F5] hover:underline truncate block max-w-full cursor-pointer"
            >
              {track.title}
            </button>
            <button
              type="button"
              onClick={() => onOpenArtist(track.artist)}
              className="text-sm text-[#A1A1AA] hover:text-white hover:underline truncate block max-w-full cursor-pointer"
            >
              {track.artist}
            </button>
            <p className="text-xs text-[#71717A] truncate">
              {track.genre}
              {track.moods?.[0] ? ` · ${track.moods[0]}` : ''}
              {track.releaseYear ? ` · ${track.releaseYear}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            <button
              type="button"
              onClick={() => onToggleLike(track)}
              title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              aria-label={isLiked ? 'Unlike song' : 'Like song'}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isLiked
                  ? 'text-[#1DB954] bg-[#1DB954]/10 hover:bg-[#1DB954]/20'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <AnimatedHeartIcon liked={isLiked} className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleOffline(track)}
              disabled={isDownloading}
              title={isOffline ? 'Saved offline' : 'Save offline'}
              aria-label={isOffline ? 'Remove offline copy' : 'Save offline'}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isOffline
                  ? 'text-[#1DB954] bg-[#1DB954]/10'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isOffline ? (
                <Check className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onAddToPlaylist(track)}
              title="Add to playlist"
              aria-label="Add to playlist"
              className="p-2 rounded-full text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <ListPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Subtle Canvas Audio Visualizer Option */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#A1A1AA]">Live Audio Visualizer</span>
            <button
              type="button"
              onClick={onToggleVisualizer}
              aria-pressed={showVisualizer}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showVisualizer
                  ? 'bg-[#1DB954]/15 text-[#1ED760] border border-[#1DB954]/30'
                  : 'bg-white/[0.04] text-[#A1A1AA] hover:text-white border border-white/[0.08]'
              }`}
            >
              <AudioLines className="w-3 h-3" />
              {showVisualizer ? 'On' : 'Off'}
            </button>
          </div>
          {showVisualizer && (
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3 py-2">
              <CanvasVisualizer
                isPlaying={isPlaying}
                isYouTube={isYouTubeTrack(track)}
                height={42}
                barCount={34}
              />
            </div>
          )}
        </div>

        {/* Quick Mode Launchers */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenLyrics}
            className="group px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-[#22D3EE]/40 text-xs font-medium text-[#F4F4F5] inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Mic2 className="w-3.5 h-3.5 sonora-cosmic-icon transition-transform duration-200 group-hover:scale-110" />
            Synced Lyrics
          </button>
          <button
            type="button"
            onClick={onOpenImmersive}
            className="group px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-[#1DB954]/40 text-xs font-medium text-[#F4F4F5] inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5 sonora-cosmic-icon transition-transform duration-200 group-hover:scale-110" />
            Full Screen
          </button>
        </div>

        {/* Artist Spotlight Card */}
        <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#A1A1AA]">About the Artist</span>
            <span className="text-xs font-mono text-[#71717A]">
              {Math.max(1, artistTrackCount)} catalog tracks
            </span>
          </div>
          <div className="flex items-center gap-3">
            <CoverArt
              src={track.artworkUrl}
              title={track.artist}
              type="artist"
              alt={track.artist}
              rounded="full"
              className="w-11 h-11 shrink-0 border border-white/[0.06]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#F4F4F5] truncate">{track.artist}</p>
              <p className="text-xs text-[#A1A1AA] truncate">
                {track.album} · {track.releaseDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenArtist(track.artist)}
            className="w-full py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            Explore Artist Discography
          </button>
        </div>

        {/* Next in Queue Preview */}
        <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#A1A1AA]">Next in Queue</span>
            <button
              type="button"
              onClick={onOpenQueue}
              className="text-xs font-medium text-[#1DB954] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ListMusic className="w-3.5 h-3.5" />
              Open Queue
            </button>
          </div>

          {upcomingTracks.length === 0 ? (
            <p className="text-xs text-[#71717A]">
              No upcoming tracks queued. Add songs or start a playlist.
            </p>
          ) : (
            <div className="space-y-1.5">
              {upcomingTracks.slice(0, 3).map((nextTrack, i) => (
                <button
                  key={`${nextTrack.id}-${i}`}
                  type="button"
                  onClick={() => onPlayTrack(nextTrack)}
                  className="w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/[0.05] text-left transition-colors cursor-pointer"
                >
                  <CoverArt
                    src={nextTrack.artworkUrl}
                    title={nextTrack.title}
                    type="track"
                    alt={nextTrack.title}
                    rounded="sm"
                    className="w-9 h-9 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#F4F4F5] truncate">{nextTrack.title}</p>
                    <p className="text-[11px] text-[#A1A1AA] truncate">{nextTrack.artist}</p>
                  </div>
                  <span className="text-[11px] font-mono text-[#71717A] shrink-0">
                    {formatDuration(nextTrack.durationMs)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
