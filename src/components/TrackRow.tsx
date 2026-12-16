import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  GripVertical,
  Heart,
  ListEnd,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Trash2,
  User,
} from 'lucide-react';
import { Track } from '../types/music';
import { AnimatedHeartIcon } from './AnimatedHeartIcon';
import { CoverArt } from './CoverArt';
import { MiniSoundwave } from './MiniSoundwave';

interface TrackRowProps {
  track: Track;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  isOffline: boolean;
  isDownloading: boolean;
  isLiked?: boolean;
  hideOfflineAction?: boolean;
  removeLabel?: string;
  addedByName?: string;
  canReorder?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDragStartIndex?: (index: number) => void;
  onDropAtIndex?: (index: number) => void;
  onPlay: (track: Track) => void;
  onToggleOffline: (track: Track) => void;
  onToggleLike?: (track: Track) => void;
  onAddToQueue?: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onRemoveFromPlaylist?: () => void;
  onArtistClick?: (artist: string) => void;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const TrackRow: React.FC<TrackRowProps> = React.memo(({
  track,
  index,
  isCurrent,
  isPlaying,
  isOffline,
  isDownloading,
  isLiked = false,
  hideOfflineAction = false,
  removeLabel = 'Remove from playlist',
  addedByName,
  canReorder = false,
  isFirst = false,
  isLast = false,
  onMoveUp,
  onMoveDown,
  onDragStartIndex,
  onDropAtIndex,
  onPlay,
  onToggleOffline,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onArtistClick,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <div
      draggable={canReorder}
      onDragStart={(e) => {
        if (!canReorder) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
        onDragStartIndex?.(index);
      }}
      onDragOver={(e) => {
        if (!canReorder) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (!canReorder) return;
        e.preventDefault();
        setDragOver(false);
        onDropAtIndex?.(index);
      }}
      className={`group relative grid grid-cols-[36px_minmax(0,1.6fr)_auto] sm:grid-cols-[36px_minmax(0,1.6fr)_minmax(0,1fr)_auto] md:grid-cols-[44px_minmax(0,1.8fr)_minmax(0,1fr)_96px_180px] items-center gap-3 px-3 py-2 rounded-lg transition-colors duration-150 ${
        dragOver ? 'ring-1 ring-[#1DB954] bg-[#1DB954]/10' : ''
      } ${
        isCurrent
          ? 'bg-gradient-to-r from-[#1DB954]/14 via-[#22D3EE]/10 to-white/[0.03] sonora-cosmic-flow ring-1 ring-[#1DB954]/30 text-[#F4F4F5]'
          : 'hover:bg-white/[0.05] text-[#D4D4D8]'
      }`}
    >
      {/* Index / Drag Handle / Animated Soundwave / Play toggle */}
      <div className="flex items-center justify-center gap-0.5">
        {canReorder && (
          <span
            title="Drag to reorder"
            className="hidden sm:inline-flex text-[#71717A] group-hover:text-[#A1A1AA] cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>
        )}
        <button
          type="button"
          onClick={() => onPlay(track)}
          aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="w-7 h-8 flex items-center justify-center rounded-md text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
        >
          {isCurrent ? (
            isPlaying ? (
              <>
                <MiniSoundwave active={true} className="group-hover:hidden" />
                <Pause className="w-4 h-4 hidden group-hover:block text-[#1DB954]" />
              </>
            ) : (
              <>
                <MiniSoundwave active={false} className="group-hover:hidden" />
                <Play className="w-4 h-4 hidden group-hover:block text-[#1DB954] fill-current" />
              </>
            )
          ) : (
            <>
              <span className="group-hover:hidden">{index + 1}</span>
              <Play className="w-4 h-4 hidden group-hover:block text-white fill-current" />
            </>
          )}
        </button>
      </div>

      {/* Artwork + Title & Singer */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onPlay(track)}
          className="relative w-10 h-10 rounded-md overflow-hidden shrink-0 border border-white/[0.06] cursor-pointer"
        >
          <CoverArt
            src={track.artworkUrl}
            title={track.title}
            type="track"
            alt={`${track.title} artwork`}
            rounded="md"
            className="w-full h-full"
          />
        </button>
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onPlay(track)}
            className={`block text-left text-sm font-medium truncate max-w-full cursor-pointer ${
              isCurrent ? 'text-[#1ED760]' : 'text-[#F4F4F5] hover:underline'
            }`}
          >
            {track.title}
          </button>
          <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA] truncate">
            {onArtistClick ? (
              <button
                type="button"
                onClick={() => onArtistClick(track.artist)}
                className="hover:text-white hover:underline truncate cursor-pointer"
              >
                {track.artist}
              </button>
            ) : (
              <span className="truncate">{track.artist}</span>
            )}
            {addedByName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#71717A] truncate">{addedByName}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Album / Genre & Mood unboxed metadata */}
      <div className="hidden sm:flex flex-col min-w-0">
        <span className="text-xs text-[#D4D4D8] truncate">{track.album}</span>
        <span className="text-xs text-[#71717A] truncate">
          {track.genre}
          {track.moods && track.moods.length > 0 ? ` · ${track.moods[0]}` : ''}
        </span>
      </div>

      {/* Release Date */}
      <div className="hidden md:block text-xs font-mono text-[#71717A] truncate">
        {track.releaseDate}
      </div>

      {/* Heart + Duration + Three-dot Menu (...) */}
      <div className="flex items-center justify-end gap-1" ref={menuRef}>
        {onToggleLike && (
          <button
            type="button"
            onClick={() => onToggleLike(track)}
            title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isLiked
                ? 'text-[#1DB954] hover:bg-[#1DB954]/15'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <AnimatedHeartIcon liked={isLiked} className="w-4 h-4" />
          </button>
        )}

        {onAddToQueue && (
          <button
            type="button"
            onClick={() => onAddToQueue(track)}
            title="Add to Queue"
            aria-label={`Add ${track.title} to Queue`}
            className="hidden sm:inline-flex p-1.5 rounded-md text-[#A1A1AA] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[#1DB954] hover:bg-white/[0.06] transition-all cursor-pointer"
          >
            <ListEnd className="w-4 h-4" />
          </button>
        )}

        {!hideOfflineAction && (
          <button
            type="button"
            onClick={() => onToggleOffline(track)}
            disabled={isDownloading}
            title={isOffline ? 'Saved offline (click to remove)' : 'Save for offline listening'}
            aria-label={isOffline ? 'Remove offline copy' : 'Save for offline listening'}
            className={`hidden sm:inline-flex p-1.5 rounded-md transition-colors cursor-pointer ${
              isOffline
                ? 'text-[#1DB954] bg-[#1DB954]/10 hover:bg-[#1DB954]/20'
                : 'text-[#A1A1AA] opacity-0 group-hover:opacity-100 hover:text-white hover:bg-white/[0.06]'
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
        )}

        <span className="w-10 text-right text-xs font-mono text-[#A1A1AA] tabular-nums">
          {formatDuration(track.durationMs)}
        </span>

        {/* Three-dot Menu (...) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            title="Track options"
            aria-label={`More options for ${track.title}`}
            aria-expanded={menuOpen}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              menuOpen
                ? 'bg-white/[0.12] text-white'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className={`absolute right-0 w-56 rounded-xl bg-[#09090B]/95 border border-white/[0.12] shadow-2xl py-1.5 z-40 text-xs text-[#E4E4E7] ${
                index < 2 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
              }`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onAddToPlaylist(track);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer"
              >
                <ListPlus className="w-3.5 h-3.5 text-[#1DB954]" />
                <span>Add / Remove in Playlists...</span>
              </button>

              {onToggleLike && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleLike(track);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer"
                >
                  <Heart className={`w-3.5 h-3.5 ${isLiked ? 'text-[#1DB954] fill-current' : ''}`} />
                  <span>{isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}</span>
                </button>
              )}

              {onAddToQueue && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onAddToQueue(track);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer"
                >
                  <ListEnd className="w-3.5 h-3.5" />
                  <span>Add to Up Next Queue</span>
                </button>
              )}

              {!hideOfflineAction && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={isDownloading}
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleOffline(track);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer disabled:opacity-50"
                >
                  {isOffline ? (
                    <Check className="w-3.5 h-3.5 text-[#1DB954]" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isOffline ? 'Remove Offline Copy' : 'Save for Offline'}</span>
                </button>
              )}

              {onArtistClick && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onArtistClick(track.artist);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Go to Artist</span>
                </button>
              )}

              {canReorder && (onMoveUp || onMoveDown) && (
                <div className="my-1 border-t border-white/[0.08] pt-1">
                  {onMoveUp && !isFirst && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onMoveUp();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>Move Track Up</span>
                    </button>
                  )}
                  {onMoveDown && !isLast && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onMoveDown();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.08] text-left cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                      <span>Move Track Down</span>
                    </button>
                  )}
                </div>
              )}

              {onRemoveFromPlaylist && (
                <div className="mt-1 border-t border-white/[0.08] pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRemoveFromPlaylist();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-red-500/15 text-red-400 text-left cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{removeLabel}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

TrackRow.displayName = 'TrackRow';
