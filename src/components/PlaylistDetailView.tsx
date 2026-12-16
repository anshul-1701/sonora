import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  Lock,
  Play,
  Plus,
  Search,
  Share2,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Playlist,
  PlaylistCollaborator,
  PlaylistTrackEntry,
  Track,
} from '../types/music';
import { CoverArt } from './CoverArt';
import { InfiniteScrollFooter, usePaginatedSlice } from './InfiniteScrollFooter';
import { TrackRow } from './TrackRow';

interface PlaylistDetailViewProps {
  playlist: Playlist;
  tracks: PlaylistTrackEntry[];
  collaborators: PlaylistCollaborator[];
  currentUserId: string | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  offlineTrackIds: Set<string>;
  downloadingIds: Set<string>;
  likedTrackIds?: Set<string>;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onToggleOffline: (track: Track) => void;
  onToggleLike?: (track: Track) => void;
  onAddToQueue?: (track: Track) => void;
  onSaveAllOffline: (tracks: Track[]) => void;
  onAddToAnotherPlaylist: (track: Track) => void;
  onAddTrackHere: (track: Track) => Promise<void>;
  onRemoveTrackHere: (entryId: string) => Promise<void>;
  onTogglePublic: (next: boolean) => Promise<void>;
  onToggleCollaborative: (next: boolean) => Promise<void>;
  onDeletePlaylist: () => Promise<void>;
  onJoinCollaborative: () => Promise<void>;
  onArtistClick: (artist: string) => void;
}

function entryToTrack(e: PlaylistTrackEntry): Track {
  const year = Number.parseInt((e.releaseDate || '2025').slice(0, 4), 10) || 2025;
  return {
    id: e.trackId,
    title: e.title,
    artist: e.artist,
    album: e.album,
    genre: e.genre,
    artworkUrl: e.artworkUrl,
    previewUrl: e.previewUrl,
    durationMs: e.durationMs,
    releaseDate: e.releaseDate,
    releaseYear: year,
  };
}

export const PlaylistDetailView: React.FC<PlaylistDetailViewProps> = ({
  playlist,
  tracks,
  collaborators,
  currentUserId,
  currentTrackId,
  isPlaying,
  offlineTrackIds,
  downloadingIds,
  likedTrackIds,
  onPlayTrack,
  onToggleOffline,
  onToggleLike,
  onAddToQueue,
  onSaveAllOffline,
  onAddToAnotherPlaylist,
  onAddTrackHere,
  onRemoveTrackHere,
  onTogglePublic,
  onToggleCollaborative,
  onDeletePlaylist,
  onJoinCollaborative,
  onArtistClick,
}) => {
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingTrackId, setAddingTrackId] = useState<string | null>(null);

  const isOwner = Boolean(currentUserId && playlist.ownerId === currentUserId);
  const isCollaborator = Boolean(
    currentUserId && collaborators.some((c) => c.uid === currentUserId),
  );
  const canEditTracks = isOwner || (playlist.isCollaborative && isCollaborator);

  const playableTracks = useMemo(() => tracks.map(entryToTrack), [tracks]);
  const {
    visibleItems: visibleEntries,
    hasMore,
    remaining,
    loadMore,
    sentinelRef,
  } = usePaginatedSlice(tracks, 50, playlist.id);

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

  const handleCopyShareLink = async () => {
    const url = `${window.location.origin}/?playlist=${encodeURIComponent(playlist.id)}`;
    await navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  const handleCopyInviteLink = async () => {
    const url = `${window.location.origin}/?join=${encodeURIComponent(playlist.id)}&code=${encodeURIComponent(playlist.inviteCode)}`;
    await navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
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

  const handleAdd = async (t: Track) => {
    setAddingTrackId(t.id);
    try {
      await onAddTrackHere(t);
    } finally {
      setAddingTrackId(null);
    }
  };

  return (
    <div className="space-y-8 pb-12">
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
            <span>{playlist.isPublic ? 'Public Playlist' : 'Private Playlist'}</span>
            <span aria-hidden="true">·</span>
            <span>{playlist.isCollaborative ? 'Collaborative' : 'Solo'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{tracks.length} tracks</span>
          </div>

          <h1 className="text-3xl md:text-4xl font-bold font-display text-[#F4F4F5] tracking-tight text-balance">
            {playlist.title}
          </h1>

          {playlist.description && (
            <p className="text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
              {playlist.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
            <span>Curated by {playlist.ownerName}</span>
            {collaborators.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Collaborators: {collaborators.map((c) => c.displayName).join(', ')}
                </span>
              </>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {playableTracks.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayTrack(playableTracks[0], playableTracks)}
                className="px-5 py-2.5 rounded-full bg-[#1DB954] text-[#09090B] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#1ED760] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Playlist
              </button>
            )}

            {playableTracks.length > 0 && (
              <button
                type="button"
                onClick={() => onSaveAllOffline(playableTracks)}
                className="px-4 py-2.5 rounded-full bg-white/[0.08] text-[#F4F4F5] text-sm font-medium inline-flex items-center gap-2 hover:bg-white/[0.14] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Save Offline
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-4 py-2.5 rounded-full bg-white/[0.08] text-[#F4F4F5] text-sm font-medium inline-flex items-center gap-2 hover:bg-white/[0.14] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedShare ? <Check className="w-4 h-4 text-[#1DB954]" /> : <Share2 className="w-4 h-4" />}
              {copiedShare ? 'Link Copied' : 'Share Link'}
            </button>

            {playlist.isCollaborative && (isOwner || isCollaborator) && (
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="px-4 py-2.5 rounded-full border border-[#1DB954]/40 text-[#1ED760] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#1DB954]/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedInvite ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedInvite ? 'Invite Copied' : `Invite Code: ${playlist.inviteCode}`}
              </button>
            )}

            {playlist.isCollaborative && !isOwner && !isCollaborator && (
              <button
                type="button"
                onClick={onJoinCollaborative}
                className="px-4 py-2.5 rounded-full border border-[#1DB954] text-[#1ED760] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#1DB954]/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Join as Collaborator
              </button>
            )}
          </div>

          {/* Owner Settings Controls */}
          {isOwner && (
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A1A1AA]">
              <button
                type="button"
                onClick={() => onTogglePublic(!playlist.isPublic)}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                {playlist.isPublic ? <Globe className="w-3.5 h-3.5 text-[#1DB954]" /> : <Lock className="w-3.5 h-3.5" />}
                {playlist.isPublic ? 'Publicly visible' : 'Private playlist'}
              </button>
              <button
                type="button"
                onClick={() => onToggleCollaborative(!playlist.isCollaborative)}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-[#1DB954]" />
                {playlist.isCollaborative ? 'Collaboration enabled' : 'Collaboration off'}
              </button>
              <button
                type="button"
                onClick={onDeletePlaylist}
                className="inline-flex items-center gap-1.5 text-red-400/80 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Playlist
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tracklist */}
      <div className="space-y-1">
        {tracks.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-white/10 rounded-xl space-y-2">
            <p className="text-sm font-medium text-[#D4D4D8]">This playlist has no tracks yet</p>
            <p className="text-xs text-[#A1A1AA]">
              {canEditTracks
                ? 'Search below or browse any song to start building this playlist together.'
                : 'Tracks added by collaborators will appear here live.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visibleEntries.map((entry, idx) => {
              const track = playableTracks[idx];
              return (
                <TrackRow
                  key={entry.entryId}
                  track={track}
                  index={idx}
                  isCurrent={currentTrackId === track.id}
                  isPlaying={isPlaying}
                  isOffline={offlineTrackIds.has(track.id)}
                  isDownloading={downloadingIds.has(track.id)}
                  isLiked={likedTrackIds?.has(track.id) ?? false}
                  addedByName={entry.addedByName}
                  onPlay={(t) => onPlayTrack(t, playableTracks)}
                  onToggleOffline={onToggleOffline}
                  onToggleLike={onToggleLike}
                  onAddToQueue={onAddToQueue}
                  onAddToPlaylist={onAddToAnotherPlaylist}
                  onRemoveFromPlaylist={canEditTracks ? () => onRemoveTrackHere(entry.entryId) : undefined}
                  onArtistClick={onArtistClick}
                />
              );
            })}
            <InfiniteScrollFooter
              hasMore={hasMore}
              remaining={remaining}
              onLoadMore={loadMore}
              sentinelRef={sentinelRef}
            />
          </div>
        )}
      </div>

      {/* Inline Collaborative Track Search & Add */}
      {canEditTracks && (
        <div className="pt-6 border-t border-white/[0.08] space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold font-display text-[#F4F4F5]">
              Add songs to this playlist
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Changes sync live for all friends collaborating on this playlist.
            </p>
          </div>

          <form onSubmit={handleSearchToAdd} className="flex gap-2 max-w-lg">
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
              {searchResults.map((t) => (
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
                    disabled={addingTrackId === t.id}
                    onClick={() => handleAdd(t)}
                    className="px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-[#1DB954] hover:text-[#09090B] text-xs font-semibold text-[#F4F4F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {addingTrackId === t.id ? 'Adding...' : 'Add'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
