import React, { useState } from 'react';
import {
  Loader2,
  Play,
  Radio,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { Track } from '../types/music';
import { InfiniteScrollFooter, usePaginatedSlice } from './InfiniteScrollFooter';
import { TrackRow } from './TrackRow';

interface YouTubeViewProps {
  savedTracks: Track[];
  searchResults: Track[];
  searching: boolean;
  errorMsg: string | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  likedTrackIds: Set<string>;
  onSearchYouTube: (query: string) => Promise<void>;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onRemoveSavedTrack: (id: string) => void;
  onClearSavedTracks: () => void;
  onArtistClick: (artist: string) => void;
}

export const YouTubeView: React.FC<YouTubeViewProps> = ({
  savedTracks,
  searchResults,
  searching,
  errorMsg,
  currentTrackId,
  isPlaying,
  likedTrackIds,
  onSearchYouTube,
  onPlayTrack,
  onShufflePlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveSavedTrack,
  onClearSavedTracks,
  onArtistClick,
}) => {
  const [queryInput, setQueryInput] = useState('');

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    if (!q) return;
    await onSearchYouTube(q);
  };

  const activeList = searchResults.length > 0 ? searchResults : savedTracks;
  const {
    visibleItems: visibleSearchResults,
    hasMore: hasMoreSearch,
    remaining: remainingSearch,
    loadMore: loadMoreSearch,
    sentinelRef: searchSentinelRef,
  } = usePaginatedSlice(searchResults, 50, searchResults.length);
  const {
    visibleItems: visibleSavedTracks,
    hasMore: hasMoreSaved,
    remaining: remainingSaved,
    loadMore: loadMoreSaved,
    sentinelRef: savedSentinelRef,
  } = usePaginatedSlice(savedTracks, 50);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5]">
            Global Audio Streams
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            Full-length background playback · Automatically skips unavailable tracks and queues Radio
          </p>
        </div>

        {activeList.length > 0 && (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onPlayTrack(activeList[0], activeList)}
              className="px-4 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play All
            </button>
            <button
              type="button"
              onClick={() => onShufflePlay(activeList)}
              title="Shuffle tracks"
              aria-label="Shuffle tracks"
              className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5] cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Global Search Form */}
      <form
        onSubmit={(e) => void handleSearchSubmit(e)}
        className="bg-[#07080B]/55 border border-white/[0.09] rounded-xl p-4 flex items-center gap-2.5"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search any artist, song, or album worldwide..."
            className="w-full pl-10 pr-3 py-2.5 bg-white/[0.05] border border-white/[0.08] rounded-lg text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954]"
          />
        </div>
        <button
          type="submit"
          disabled={searching || !queryInput.trim()}
          className="px-4 py-2.5 rounded-lg bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {searching ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          Search
        </button>
      </form>

      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Search Results */}
      {searching ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#A1A1AA]">
          <Loader2 className="w-4 h-4 animate-spin text-[#1DB954]" />
          Searching global full-length tracks...
        </div>
      ) : searchResults.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold font-display text-[#F4F4F5]">Search Results</h2>
            <span className="text-xs font-mono text-[#A1A1AA] tabular-nums">
              {searchResults.length} tracks
            </span>
          </div>
          <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
            {visibleSearchResults.map((track, idx) => (
              <div key={track.id} className="pt-1">
                <TrackRow
                  track={track}
                  index={idx}
                  isCurrent={currentTrackId === track.id}
                  isPlaying={isPlaying}
                  isOffline={false}
                  isDownloading={false}
                  isLiked={likedTrackIds.has(track.id)}
                  hideOfflineAction={true}
                  onPlay={(t) => onPlayTrack(t, searchResults)}
                  onToggleOffline={() => {}}
                  onToggleLike={onToggleLike}
                  onAddToQueue={onAddToQueue}
                  onAddToPlaylist={onAddToPlaylist}
                  onArtistClick={onArtistClick}
                />
              </div>
            ))}
          </div>
          <InfiniteScrollFooter
            hasMore={hasMoreSearch}
            remaining={remainingSearch}
            onLoadMore={loadMoreSearch}
            sentinelRef={searchSentinelRef}
          />
        </section>
      ) : null}

      {/* Recently Streamed Tracks */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold font-display text-[#F4F4F5]">Recently Streamed</h2>
          {savedTracks.length > 0 && (
            <button
              type="button"
              onClick={onClearSavedTracks}
              className="text-xs text-[#A1A1AA] hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
          )}
        </div>

        {savedTracks.length === 0 && searchResults.length === 0 ? (
          <div className="py-14 text-center border border-white/[0.09] rounded-xl bg-[#07080B]/55 space-y-3">
            <Radio className="w-9 h-9 sonora-cosmic-icon mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#E4E4E7]">
                Search any artist, song, or album above
              </p>
              <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
                Stream full-length tracks seamlessly with automatic album cover artwork and endless Autoplay Radio.
              </p>
            </div>
          </div>
        ) : savedTracks.length === 0 ? (
          <p className="text-xs text-[#A1A1AA] py-4">
            Full-length tracks you stream will appear here for quick replay.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
              {visibleSavedTracks.map((track, idx) => (
                <div key={track.id} className="pt-1">
                  <TrackRow
                    track={track}
                    index={idx}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    isOffline={false}
                    isDownloading={false}
                    isLiked={likedTrackIds.has(track.id)}
                    hideOfflineAction={true}
                    removeLabel="Remove from stream history"
                    onPlay={(t) => onPlayTrack(t, savedTracks)}
                    onToggleOffline={() => {}}
                    onToggleLike={onToggleLike}
                    onAddToQueue={onAddToQueue}
                    onAddToPlaylist={onAddToPlaylist}
                    onRemoveFromPlaylist={() => onRemoveSavedTrack(track.id)}
                    onArtistClick={onArtistClick}
                  />
                </div>
              ))}
            </div>
            <InfiniteScrollFooter
              hasMore={hasMoreSaved}
              remaining={remainingSaved}
              onLoadMore={loadMoreSaved}
              sentinelRef={savedSentinelRef}
            />
          </div>
        )}
      </section>
    </div>
  );
};
