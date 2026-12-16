import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { LocalCustomPlaylist } from '../lib/localLibrary';
import { Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { InfiniteScrollFooter, usePaginatedSlice } from './InfiniteScrollFooter';
import { TrackRow } from './TrackRow';

interface LocalPlaylistDetailViewProps {
  playlist: LocalCustomPlaylist;
  currentTrackId: string | null;
  isPlaying: boolean;
  offlineTrackIds: Set<string>;
  downloadingIds: Set<string>;
  likedTrackIds: Set<string>;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onToggleOffline: (track: Track) => void;
  onSaveAllOffline: (tracks: Track[]) => void;
  onAddToPlaylist: (track: Track) => void;
  onRenamePlaylist: (playlistId: string, title: string, description: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddTrackHere: (playlistId: string, track: Track) => void;
  onRemoveTrackHere: (playlistId: string, trackId: string) => void;
  onReorderTracks: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onArtistClick: (artist: string) => void;
}

export const LocalPlaylistDetailView: React.FC<LocalPlaylistDetailViewProps> = ({
  playlist,
  currentTrackId,
  isPlaying,
  offlineTrackIds,
  downloadingIds,
  likedTrackIds,
  onPlayTrack,
  onShufflePlay,
  onToggleLike,
  onAddToQueue,
  onToggleOffline,
  onSaveAllOffline,
  onAddToPlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddTrackHere,
  onRemoveTrackHere,
  onReorderTracks,
  onArtistClick,
}) => {
  const [editingHeader, setEditingHeader] = useState(false);
  const [editTitle, setEditTitle] = useState(playlist.title);
  const [editDesc, setEditDesc] = useState(playlist.description);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);

  const {
    visibleItems: visibleTracks,
    hasMore,
    remaining,
    loadMore,
    sentinelRef,
  } = usePaginatedSlice(playlist.tracks, 50, playlist.id);

  useEffect(() => {
    const clean = searchQuery.trim();
    if (clean.length < 2) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/catalog/search?q=${encodeURIComponent(clean)}`);
        if (res.ok && !cancelled) {
          const json = (await res.json()) as { tracks?: Track[] };
          setSearchResults((json.tracks || []).slice(0, 8));
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    onRenamePlaylist(playlist.id, editTitle.trim(), editDesc.trim());
    setEditingHeader(false);
  };

  const handleSearchToAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/catalog/search?q=${encodeURIComponent(searchQuery.trim())}`);
      if (res.ok) {
        const json = (await res.json()) as { tracks?: Track[] };
        setSearchResults((json.tracks || []).slice(0, 8));
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* Playlist Header */}
      <div className="flex flex-col md:flex-row md:items-end gap-6 pb-6 border-b border-white/[0.08]">
        <CoverArt
          src={playlist.coverUrl}
          title={playlist.title}
          type="playlist"
          alt={playlist.title}
          rounded="xl"
          className="w-40 h-40 md:w-48 md:h-48 border border-white/10 shrink-0 shadow-2xl"
        />

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
            <span>Custom Playlist</span>
            <span aria-hidden="true">·</span>
            <span>Saved in browser</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{playlist.tracks.length} tracks</span>
          </div>

          {editingHeader ? (
            <form onSubmit={handleSaveEdit} className="space-y-2.5 max-w-lg">
              <input
                type="text"
                required
                maxLength={90}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3.5 py-2 bg-white/[0.05] border border-white/15 rounded-lg text-xl font-bold font-display text-[#F4F4F5] focus:outline-none focus:border-[#1DB954]"
              />
              <input
                type="text"
                maxLength={350}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Playlist description..."
                className="w-full px-3.5 py-2 bg-white/[0.05] border border-white/15 rounded-lg text-sm text-[#D4D4D8] focus:outline-none focus:border-[#1DB954]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-[#1DB954] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditTitle(playlist.title);
                    setEditDesc(playlist.description);
                    setEditingHeader(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/[0.08] text-[#A1A1AA] hover:text-white text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl md:text-4xl font-bold font-display text-[#F4F4F5] tracking-tight text-balance">
                  {playlist.title}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setEditTitle(playlist.title);
                    setEditDesc(playlist.description);
                    setEditingHeader(true);
                  }}
                  title="Rename playlist"
                  aria-label="Rename playlist"
                  className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>

              {playlist.description && (
                <p className="text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
                  {playlist.description}
                </p>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {playlist.tracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => onPlayTrack(playlist.tracks[0], playlist.tracks)}
                  className="px-5 py-2.5 rounded-full bg-[#1DB954] text-[#09090B] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#1ED760] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play Playlist
                </button>
                <button
                  type="button"
                  onClick={() => onShufflePlay(playlist.tracks)}
                  className="px-4 py-2.5 rounded-full bg-white/[0.08] text-[#F4F4F5] text-sm font-medium inline-flex items-center gap-2 hover:bg-white/[0.14] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4" />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() => onSaveAllOffline(playlist.tracks)}
                  className="px-4 py-2.5 rounded-full bg-white/[0.08] text-[#F4F4F5] text-sm font-medium inline-flex items-center gap-2 hover:bg-white/[0.14] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Save Offline
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onDeletePlaylist(playlist.id)}
              className="px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-red-500/15 text-red-400 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              Delete Playlist
            </button>
          </div>
        </div>
      </div>

      {/* Tracklist with Drag & Three-Dot Reordering */}
      <div className="space-y-1">
        {playlist.tracks.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-white/10 rounded-xl space-y-2">
            <p className="text-sm font-medium text-[#D4D4D8]">This playlist has no tracks yet</p>
            <p className="text-xs text-[#A1A1AA]">
              Use the three-dot menu (...) on any song or search below to add tracks.
            </p>
          </div>
        ) : (
          <>
            <p className="text-xs text-[#71717A] pb-2">
              Drag rows or open the three-dot menu (...) to change track order or remove songs.
            </p>
            <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
              {visibleTracks.map((track, idx) => (
                <div key={`${track.id}-${idx}`} className="pt-1">
                  <TrackRow
                    track={track}
                    index={idx}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    isOffline={offlineTrackIds.has(track.id)}
                    isDownloading={downloadingIds.has(track.id)}
                    isLiked={likedTrackIds.has(track.id)}
                    hideOfflineAction={
                      track.source === 'youtube' ||
                      track.source === 'local-file' ||
                      track.previewUrl.startsWith('youtube://') ||
                      track.previewUrl.startsWith('local://')
                    }
                    canReorder={true}
                    isFirst={idx === 0}
                    isLast={idx === playlist.tracks.length - 1}
                    onMoveUp={() => onReorderTracks(playlist.id, idx, idx - 1)}
                    onMoveDown={() => onReorderTracks(playlist.id, idx, idx + 1)}
                    onDragStartIndex={(from) => setDragIndex(from)}
                    onDropAtIndex={(to) => {
                      if (dragIndex !== null && dragIndex !== to) {
                        onReorderTracks(playlist.id, dragIndex, to);
                      }
                      setDragIndex(null);
                    }}
                    onPlay={(t) => onPlayTrack(t, playlist.tracks)}
                    onToggleOffline={onToggleOffline}
                    onToggleLike={onToggleLike}
                    onAddToQueue={onAddToQueue}
                    onAddToPlaylist={onAddToPlaylist}
                    onRemoveFromPlaylist={() => onRemoveTrackHere(playlist.id, track.id)}
                    onArtistClick={onArtistClick}
                  />
                </div>
              ))}
            </div>
            <InfiniteScrollFooter
              hasMore={hasMore}
              remaining={remaining}
              onLoadMore={loadMore}
              sentinelRef={sentinelRef}
            />
          </>
        )}
      </div>

      {/* Inline Track Search & Add */}
      <div className="pt-6 border-t border-white/[0.08] space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold font-display text-[#F4F4F5]">
            Add songs to {playlist.title}
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Search the catalog below or use the three-dot menu (...) anywhere in Sonora.
          </p>
        </div>

        <form onSubmit={(e) => void handleSearchToAdd(e)} className="flex gap-2 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tracks or singers to add..."
              className="w-full pl-9 pr-3 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 bg-white/[0.08] hover:bg-white/[0.14] text-sm font-medium text-[#F4F4F5] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        {searchResults.length > 0 && (
          <div className="divide-y divide-white/[0.06] bg-[#07080B]/55 border border-white/[0.09] rounded-xl overflow-hidden">
            {searchResults.map((t) => {
              const alreadyIn = playlist.tracks.some((pt) => pt.id === t.id);
              return (
                <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <CoverArt
                      src={t.artworkUrl}
                      title={t.title}
                      type="track"
                      alt={t.title}
                      rounded="sm"
                      className="w-9 h-9 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F4F4F5] truncate">{t.title}</p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {t.artist} · {t.genre}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      alreadyIn
                        ? onRemoveTrackHere(playlist.id, t.id)
                        : onAddTrackHere(playlist.id, t)
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      alreadyIn
                        ? 'bg-[#1DB954]/20 text-[#1ED760] hover:bg-red-500/20 hover:text-red-400'
                        : 'bg-white/[0.08] hover:bg-[#1DB954] hover:text-[#09090B] text-[#F4F4F5]'
                    }`}
                  >
                    {alreadyIn ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {alreadyIn ? 'Added' : 'Add'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
