import React from 'react';
import {
  ArrowLeft,
  Loader2,
  Play,
  Radio,
  Shuffle,
} from 'lucide-react';
import { ArtistProfileData, GlobalPlaylistItem, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { InfiniteScrollFooter, usePaginatedSlice } from './InfiniteScrollFooter';
import { TrackRow } from './TrackRow';

interface ArtistProfileViewProps {
  artistName: string;
  profile: ArtistProfileData | null;
  loading: boolean;
  errorMsg: string | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  likedTrackIds: Set<string>;
  offlineTrackIds: Set<string>;
  downloadingIds: Set<string>;
  loadingPlaylistId: string | null;
  onBack: () => void;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onStartArtistRadio: (seedTrack: Track) => void;
  onPlayPlaylist: (playlist: GlobalPlaylistItem) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onToggleOffline: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onArtistClick: (artistName: string) => void;
}

export const ArtistProfileView: React.FC<ArtistProfileViewProps> = ({
  artistName,
  profile,
  loading,
  errorMsg,
  currentTrackId,
  isPlaying,
  likedTrackIds,
  offlineTrackIds,
  downloadingIds,
  loadingPlaylistId,
  onBack,
  onPlayTrack,
  onShufflePlay,
  onStartArtistRadio,
  onPlayPlaylist,
  onToggleLike,
  onAddToQueue,
  onToggleOffline,
  onAddToPlaylist,
  onArtistClick,
}) => {
  const displayName = profile?.name || artistName;
  const topTracks = profile?.topTracks || [];
  const playlists = profile?.playlists || [];
  const artworkUrl = profile?.artworkUrl || topTracks[0]?.artworkUrl || '';
  const {
    visibleItems: visibleTopTracks,
    hasMore,
    remaining,
    loadMore,
    sentinelRef,
  } = usePaginatedSlice(topTracks, 50, displayName);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">
      {/* Top Back Control */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {/* Artist Hero Header */}
      <section className="flex flex-col sm:flex-row sm:items-end gap-6 pb-6 border-b border-white/[0.08]">
        <CoverArt
          src={artworkUrl}
          title={displayName}
          type="artist"
          alt={displayName}
          rounded="full"
          className="w-36 h-36 sm:w-44 sm:h-44 border border-white/[0.08] shrink-0 shadow-2xl"
        />

        <div className="space-y-3 min-w-0 flex-1">
          <p className="text-xs font-medium text-[#1DB954]">Artist</p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-display tracking-tight text-[#F4F4F5] truncate">
            {displayName}
          </h1>
          <p className="text-xs text-[#A1A1AA] tabular-nums">
            {loading
              ? 'Loading global catalog...'
              : `${topTracks.length} Top Tracks · ${playlists.length} Playlists & Albums`}
          </p>

          {!loading && topTracks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onPlayTrack(topTracks[0], topTracks)}
                className="px-5 py-2.5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Top Tracks
              </button>

              <button
                type="button"
                onClick={() => onShufflePlay(topTracks)}
                className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Shuffle className="w-4 h-4" />
                Shuffle
              </button>

              <button
                type="button"
                onClick={() => onStartArtistRadio(topTracks[0])}
                className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#1DB954] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Radio className="w-4 h-4" />
                Start Artist Radio
              </button>
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-[#A1A1AA]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
          Loading {displayName} tracks and albums...
        </div>
      ) : errorMsg ? (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-300">
          {errorMsg}
        </div>
      ) : (
        <>
          {/* Top Tracks */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold font-display text-[#F4F4F5]">Top Tracks</h2>
              <span className="text-xs font-mono text-[#71717A] tabular-nums">
                {topTracks.length} songs
              </span>
            </div>

            {topTracks.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#A1A1AA] border border-dashed border-white/10 rounded-xl">
                No playable tracks found for {displayName}.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
                  {visibleTopTracks.map((track, idx) => (
                    <div key={track.id} className="pt-1">
                      <TrackRow
                        track={track}
                        index={idx}
                        isCurrent={currentTrackId === track.id}
                        isPlaying={isPlaying}
                        isOffline={offlineTrackIds.has(track.id)}
                        isDownloading={downloadingIds.has(track.id)}
                        isLiked={likedTrackIds.has(track.id)}
                        hideOfflineAction={track.source === 'youtube'}
                        onPlay={(t) => onPlayTrack(t, topTracks)}
                        onToggleLike={onToggleLike}
                        onAddToQueue={onAddToQueue}
                        onToggleOffline={onToggleOffline}
                        onAddToPlaylist={onAddToPlaylist}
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
              </div>
            )}
          </section>

          {/* Playlists & Albums */}
          {playlists.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold font-display text-[#F4F4F5]">
                  Playlists &amp; Albums
                </h2>
                <span className="text-xs font-mono text-[#71717A] tabular-nums">
                  {playlists.length} collections
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {playlists.map((pl) => {
                  const isLoadingPl = loadingPlaylistId === pl.id;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      disabled={isLoadingPl}
                      onClick={() => onPlayPlaylist(pl)}
                      className="group bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(34,211,238,0.12)] rounded-xl p-3.5 text-left transition-all duration-200 space-y-3 cursor-pointer"
                    >
                      <div className="relative aspect-square rounded-lg overflow-hidden bg-white/[0.05]">
                        <CoverArt
                          src={pl.artworkUrl}
                          title={pl.title}
                          type="album"
                          alt={pl.title}
                          rounded="lg"
                          className="w-full h-full"
                        />
                        <span
                          className={`absolute right-2 bottom-2 w-10 h-10 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center shadow-xl transition-all duration-200 ${
                            isLoadingPl
                              ? 'opacity-100 translate-y-0'
                              : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
                          }`}
                        >
                          {isLoadingPl ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          )}
                        </span>
                      </div>

                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-semibold text-[#F4F4F5] truncate group-hover:underline">
                          {pl.title}
                        </p>
                        <p className="text-xs text-[#A1A1AA] truncate tabular-nums">
                          {pl.artist}
                          {pl.trackCount > 0 ? ` · ${pl.trackCount} tracks` : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
