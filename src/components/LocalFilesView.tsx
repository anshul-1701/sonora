import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileAudio,
  FolderOpen,
  Loader2,
  Play,
  Search,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { extractFilesFromDataTransfer, LocalAudioRecord } from '../lib/localAudioFiles';
import { Track } from '../types/music';
import { InfiniteScrollFooter, usePaginatedSlice } from './InfiniteScrollFooter';
import { TrackRow } from './TrackRow';

interface LocalFilesViewProps {
  records: LocalAudioRecord[];
  importing: boolean;
  importProgress: { done: number; total: number } | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  likedTrackIds: Set<string>;
  onUploadFiles: (files: File[]) => Promise<void>;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onRemoveLocalTrack: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onArtistClick: (artist: string) => void;
}

export const LocalFilesView: React.FC<LocalFilesViewProps> = ({
  records,
  importing,
  importProgress,
  currentTrackId,
  isPlaying,
  likedTrackIds,
  onUploadFiles,
  onPlayTrack,
  onShufflePlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveLocalTrack,
  onClearAll,
  onArtistClick,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [debouncedFilterQuery, setDebouncedFilterQuery] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedFilterQuery(filterQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filterQuery]);

  const filteredRecords = useMemo(() => {
    const q = debouncedFilterQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.track.title.toLowerCase().includes(q) ||
        r.track.artist.toLowerCase().includes(q) ||
        r.track.album.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q),
    );
  }, [records, debouncedFilterQuery]);

  const playableTracks = useMemo(() => filteredRecords.map((r) => r.track), [filteredRecords]);
  const {
    visibleItems: visibleRecords,
    hasMore,
    remaining,
    loadMore,
    sentinelRef,
  } = usePaginatedSlice(filteredRecords, 50, debouncedFilterQuery);

  const totalSizeMb = useMemo(() => {
    const bytes = records.reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
    return (bytes / (1024 * 1024)).toFixed(1);
  }, [records]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    e.target.value = '';
    if (list.length > 0) {
      await onUploadFiles(list);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = await extractFilesFromDataTransfer(e.dataTransfer);
    if (files.length > 0) {
      await onUploadFiles(files);
    }
  };

  const folderInputProps = {
    webkitdirectory: '',
    directory: '',
  } as React.InputHTMLAttributes<HTMLInputElement>;

  return (
    <div
      className="max-w-5xl mx-auto space-y-6 pb-8"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={(e) => void handleDrop(e)}
    >
      {/* Hidden native file & folder inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a"
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...folderInputProps}
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5]">
            Local Audio Files
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            <span className="font-mono">{records.length}</span> device tracks ·{' '}
            <span className="font-mono">{totalSizeMb} MB</span> · MP3, WAV &amp; M4A supported
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            Select Files
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => folderInputRef.current?.click()}
            className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <FolderOpen className="w-4 h-4 text-[#1DB954]" />
            Select Folder
          </button>

          {playableTracks.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onPlayTrack(playableTracks[0], playableTracks)}
                className="px-4 py-2 rounded-full bg-white text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/90 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play All
              </button>
              <button
                type="button"
                onClick={() => onShufflePlay(playableTracks)}
                className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5] cursor-pointer"
                title="Shuffle local tracks"
                aria-label="Shuffle local tracks"
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void onClearAll()}
                className="p-2 rounded-full bg-white/[0.06] hover:bg-red-500/15 text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                title="Clear all local files"
                aria-label="Clear all local files"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Drag & Drop Dropzone + Import Progress */}
      <div
        className={`rounded-xl border border-dashed p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          dragActive
            ? 'border-[#1DB954] bg-[#1DB954]/10'
            : 'border-white/[0.14] bg-[#07080B]/55'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
            {importing ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
            ) : (
              <FileAudio className="w-5 h-5 sonora-cosmic-icon" />
            )}
          </div>
          <div className="space-y-0.5">
            {importing && importProgress ? (
              <>
                <p className="text-sm font-semibold text-[#F4F4F5]">
                  Reading metadata &amp; saving to device library...
                </p>
                <p className="text-xs font-mono text-[#1ED760]">
                  {importProgress.done} / {importProgress.total} files processed
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-[#F4F4F5]">
                  Drop .mp3, .wav, or .m4a files or an entire music folder here
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  Automatically extracts ID3/MP4/WAV title, artist, album art, and duration locally in your browser.
                </p>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={importing}
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          Browse Device
        </button>
      </div>

      {/* Filter within Local Files */}
      {records.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter uploaded songs, artists, folders..."
            className="w-full pl-10 pr-3 py-2 bg-white/[0.05] border border-white/[0.08] rounded-full text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954]"
          />
        </div>
      )}

      {/* Track List */}
      {records.length === 0 ? (
        <div className="py-14 text-center border border-white/[0.09] rounded-xl bg-[#07080B]/55 space-y-3">
          <FolderOpen className="w-9 h-9 sonora-cosmic-icon mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#E4E4E7]">No local audio files added yet</p>
            <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
              Select multiple .mp3, .wav, or .m4a tracks or pick a whole folder to stream seamlessly with full equalizer support.
            </p>
          </div>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#A1A1AA]">
          No local tracks match &ldquo;{filterQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
            {visibleRecords.map((rec, idx) => (
              <div key={rec.id} className="pt-1">
                <TrackRow
                  track={rec.track}
                  index={idx}
                  isCurrent={currentTrackId === rec.track.id}
                  isPlaying={isPlaying}
                  isOffline={false}
                  isDownloading={false}
                  isLiked={likedTrackIds.has(rec.track.id)}
                  hideOfflineAction={true}
                  removeLabel="Remove local file"
                  addedByName={`${(rec.sizeBytes / (1024 * 1024)).toFixed(1)} MB`}
                  onPlay={(t) => onPlayTrack(t, playableTracks)}
                  onToggleOffline={() => {}}
                  onToggleLike={onToggleLike}
                  onAddToQueue={onAddToQueue}
                  onAddToPlaylist={onAddToPlaylist}
                  onRemoveFromPlaylist={() => void onRemoveLocalTrack(rec.id)}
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
    </div>
  );
};
