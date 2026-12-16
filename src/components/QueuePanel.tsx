import React, { useMemo } from 'react';
import { ListMusic, Loader2, Radio, Trash2, X } from 'lucide-react';
import { Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { InfiniteScrollFooter, usePaginatedSlice } from './InfiniteScrollFooter';
import { MiniSoundwave } from './MiniSoundwave';
import { formatDuration } from './TrackRow';

interface QueuePanelProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  queue: Track[];
  embedded?: boolean;
  autoplayRadio: boolean;
  loadingRadio?: boolean;
  onToggleAutoplayRadio: () => void;
  onLoadRadioMore?: () => void;
  onPlayTrack: (track: Track) => void;
  onRemoveFromQueue: (trackId: string) => void;
  onClearUpcoming: () => void;
  onClose: () => void;
}

export const QueuePanel: React.FC<QueuePanelProps> = ({
  currentTrack,
  isPlaying,
  queue,
  embedded = false,
  autoplayRadio,
  loadingRadio = false,
  onToggleAutoplayRadio,
  onLoadRadioMore,
  onPlayTrack,
  onRemoveFromQueue,
  onClearUpcoming,
  onClose,
}) => {
  const upcoming = useMemo(() => {
    const currentIdx = currentTrack ? queue.findIndex((t) => t.id === currentTrack.id) : -1;
    return currentIdx >= 0 ? queue.slice(currentIdx + 1) : queue;
  }, [currentTrack, queue]);

  const {
    visibleItems: visibleUpcoming,
    hasMore,
    remaining,
    loadMore,
    sentinelRef,
  } = usePaginatedSlice(upcoming, 50, currentTrack?.id);

  return (
    <div className={`flex flex-col h-full bg-transparent ${embedded ? '' : 'border-l border-white/[0.08] bg-[#040507]/60'}`}>
      {!embedded && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <ListMusic className="w-4 h-4 sonora-cosmic-icon" />
            <h3 className="text-sm font-semibold font-display text-[#F4F4F5]">Up Next Queue</h3>
          </div>
          <div className="flex items-center gap-2">
            {upcoming.length > 0 && (
              <button
                type="button"
                onClick={onClearUpcoming}
                className="text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Queue"
              className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Autoplay Radio Mode Card */}
        <div className="p-3 rounded-xl bg-[#07080B]/55 border border-white/[0.09] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <Radio
                  className={`w-4 h-4 transition-colors ${
                    autoplayRadio ? 'sonora-cosmic-icon' : 'text-[#A1A1AA]'
                  }`}
                />
                <MiniSoundwave active={isPlaying && autoplayRadio} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F4F5]">Autoplay Radio</p>
                <p className="text-[11px] text-[#A1A1AA] truncate">
                  {autoplayRadio
                    ? 'Endless similar tracks queued automatically'
                    : 'Stop when queue finishes'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoplayRadio}
              aria-label="Toggle Autoplay Radio"
              onClick={onToggleAutoplayRadio}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                autoplayRadio ? 'bg-[#1DB954]' : 'bg-white/[0.15]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  autoplayRadio ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {currentTrack && onLoadRadioMore && (
            <button
              type="button"
              disabled={loadingRadio}
              onClick={onLoadRadioMore}
              className="w-full py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-[#E4E4E7] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {loadingRadio ? (
                <Loader2 className="w-3 h-3 animate-spin text-[#1DB954]" />
              ) : (
                <Radio className="w-3 h-3 text-[#1DB954]" />
              )}
              {loadingRadio ? 'Finding similar tracks...' : 'Queue similar radio tracks'}
            </button>
          )}
        </div>

        {currentTrack && (
          <div className="space-y-2">
            <span className="text-xs font-medium text-[#A1A1AA] block px-1">Now Playing</span>
            <button
              type="button"
              onClick={() => onPlayTrack(currentTrack)}
              className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-left transition-colors cursor-pointer"
            >
              <CoverArt
                src={currentTrack.artworkUrl}
                title={currentTrack.title}
                type="track"
                alt={currentTrack.title}
                rounded="sm"
                className="w-10 h-10 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#1ED760] truncate">{currentTrack.title}</p>
                <p className="text-xs text-[#A1A1AA] truncate">{currentTrack.artist}</p>
              </div>
              <MiniSoundwave active={isPlaying} className="shrink-0" />
            </button>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-[#A1A1AA]">
              Next Up · <span className="font-mono text-[#71717A] tabular-nums">{upcoming.length}</span>
            </span>
            {embedded && upcoming.length > 0 && (
              <button
                type="button"
                onClick={onClearUpcoming}
                className="text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                Clear queue
              </button>
            )}
          </div>

          {upcoming.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#71717A]">
              {autoplayRadio
                ? 'Radio will automatically queue similar songs when this track finishes.'
                : 'Queue is empty. Play a playlist or click Add to Queue on any song.'}
            </div>
          ) : (
            <div className="space-y-1">
              {visibleUpcoming.map((t, idx) => (
                <div
                  key={`${t.id}-${idx}`}
                  className="group flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-white/[0.05] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onPlayTrack(t)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <CoverArt
                      src={t.artworkUrl}
                      title={t.title}
                      type="track"
                      alt={t.title}
                      rounded="sm"
                      className="w-9 h-9 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#F4F4F5] truncate">{t.title}</p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">{t.artist}</p>
                    </div>
                  </button>
                  <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                    {formatDuration(t.durationMs)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(t.id)}
                    aria-label={`Remove ${t.title} from queue`}
                    className="p-1 text-[#71717A] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <InfiniteScrollFooter
                hasMore={hasMore}
                remaining={remaining}
                onLoadMore={loadMore}
                sentinelRef={sentinelRef}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
