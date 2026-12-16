import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Maximize2, Mic2, Search, X } from 'lucide-react';
import { useSyncedLyricIndex } from '../lib/playbackClock';
import { LyricsData, Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface LyricsPanelProps {
  track: Track | null;
  lyrics: LyricsData | null;
  loading: boolean;
  embedded?: boolean;
  onOpenImmersive?: () => void;
  onSearchLyrics?: (query: string) => void;
  onSeek: (timeSec: number) => void;
  onClose: () => void;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  track,
  lyrics,
  loading,
  embedded = false,
  onOpenImmersive,
  onSearchLyrics,
  onSeek,
  onClose,
}) => {
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const [customQuery, setCustomQuery] = useState('');

  useEffect(() => {
    if (track) {
      setCustomQuery(`${track.title} ${track.artist !== 'Local Artist' ? track.artist : ''}`.trim());
    } else {
      setCustomQuery('');
    }
  }, [track]);

  const activeIndex = useSyncedLyricIndex(lyrics, true);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customQuery.trim();
    if (!cleaned || !onSearchLyrics) return;
    onSearchLyrics(cleaned);
  };

  return (
    <div className={`flex flex-col h-full bg-transparent ${embedded ? '' : 'border-l border-white/[0.08] bg-[#040507]/60'}`}>
      {!embedded && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Mic2 className="w-4 h-4 sonora-cosmic-icon" />
            <h3 className="text-sm font-semibold font-display text-[#F4F4F5]">Live Lyrics</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Lyrics"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Manual Lyrics Search Bar */}
        {onSearchLyrics && (
          <form onSubmit={handleSubmitSearch} className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
                placeholder="Search song title on LRCLIB..."
                aria-label="Search lyrics by song title"
                className="w-full pl-8 pr-2.5 py-1.5 bg-white/[0.05] border border-white/[0.08] rounded-lg text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954]"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !customQuery.trim()}
              className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-[#1DB954] hover:text-[#09090B] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Find
            </button>
          </form>
        )}

        {!track && !lyrics && !loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-2 text-sm text-[#A1A1AA]">
            <Mic2 className="w-7 h-7 text-[#71717A]" />
            <p className="text-sm font-medium text-[#E4E4E7]">Synced Lyrics &amp; Search</p>
            <p className="text-xs text-[#A1A1AA] max-w-[240px]">
              Play any track or search a song title above to load lyrics from LRCLIB.
            </p>
          </div>
        ) : (
          <>
            {track && (
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-3 min-w-0">
                  <CoverArt
                    src={track.artworkUrl}
                    title={track.title}
                    type="track"
                    alt={track.title}
                    rounded="md"
                    className="w-11 h-11 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F4F5] truncate">{track.title}</p>
                    <p className="text-xs text-[#A1A1AA] truncate">
                      {track.artist}
                      {lyrics?.source === 'lrclib' && lyrics.matchedTitle
                        ? ` · Matched "${lyrics.matchedTitle}"`
                        : ''}
                    </p>
                  </div>
                </div>
                {onOpenImmersive && (
                  <button
                    type="button"
                    onClick={onOpenImmersive}
                    title="Open full-screen lyrics"
                    aria-label="Open full-screen lyrics"
                    className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[#A1A1AA] hover:text-white shrink-0 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-[#A1A1AA]">
                <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
                <span>Searching LRCLIB for lyrics...</span>
              </div>
            ) : lyrics?.instrumental ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-[#F4F4F5]">Instrumental Track</p>
                <p className="text-xs text-[#A1A1AA]">No vocals detected for this recording.</p>
              </div>
            ) : lyrics && lyrics.synced.length > 0 ? (
              <div className="space-y-2.5 pb-16">
                {lyrics.synced.map((line, idx) => {
                  const isActive = idx === activeIndex;
                  const isPast = activeIndex >= 0 && idx < activeIndex;
                  return (
                    <button
                      key={`${line.timeSec}-${idx}`}
                      ref={isActive ? activeLineRef : undefined}
                      type="button"
                      onClick={() => onSeek(line.timeSec)}
                      className={`block w-full text-left transition-colors duration-150 leading-relaxed cursor-pointer rounded-md px-2.5 py-1.5 ${
                        isActive
                          ? 'text-base font-semibold text-[#1ED760] bg-[#1DB954]/10'
                          : isPast
                            ? 'text-sm text-[#71717A] hover:text-[#D4D4D8]'
                            : 'text-sm text-[#D4D4D8] hover:text-white'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            ) : lyrics && lyrics.plain.length > 0 ? (
              <div className="space-y-2.5 pb-16">
                {lyrics.plain.map((line, idx) => (
                  <p key={idx} className="text-sm text-[#D4D4D8] leading-relaxed">
                    {line}
                  </p>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center space-y-2.5">
                <p className="text-sm font-medium text-[#E4E4E7]">Lyrics not found</p>
                <p className="text-xs text-[#A1A1AA] max-w-[240px] mx-auto leading-relaxed">
                  No matching lyrics were found on LRCLIB for this recording. Edit the song title above to search manually.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
