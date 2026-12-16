import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Keyboard,
  Sliders,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { parseLibraryBackup, SonoraBackupPayload } from '../lib/localLibrary';

interface SettingsModalProps {
  open: boolean;
  playlistCount: number;
  likedCount: number;
  youtubeCount: number;
  offlineModeOnly: boolean;
  onClose: () => void;
  onExportBackup: () => string;
  onImportBackup: (payload: SonoraBackupPayload) => void;
  onToggleOfflineMode: () => void;
  onOpenEqualizer: () => void;
  onOpenShortcuts: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  playlistCount,
  likedCount,
  youtubeCount,
  offlineModeOnly,
  onClose,
  onExportBackup,
  onImportBackup,
  onToggleOfflineMode,
  onOpenEqualizer,
  onOpenShortcuts,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleExport = () => {
    setErrorMessage(null);
    const fileName = onExportBackup();
    setStatusMessage(`Downloaded backup file: ${fileName}`);
  };

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const text = await file.text();
      const payload = parseLibraryBackup(text);
      onImportBackup(payload);
      setStatusMessage(
        `Restored ${payload.playlists.length} playlists, ${payload.likedTracks.length} liked songs, and ${payload.youtubeTracks.length} YouTube URLs.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to import backup file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-lg bg-[#09090B]/95 border border-white/[0.12] rounded-xl p-6 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 className="text-lg font-bold font-display text-[#F4F4F5]">Settings</h2>
            <p className="text-xs text-[#A1A1AA]">
              Library backup, local persistence, and audio preferences
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Export / Import Backup Section */}
        <section className="space-y-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Export / Import Backup</h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Your custom playlists, Liked Songs, and YouTube track URLs are saved automatically in browser storage. Export a <span className="font-mono text-[#E4E4E7]">.json</span> backup anytime or restore from a saved file.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#A1A1AA] font-mono tabular-nums py-1">
            <span>{playlistCount} playlists</span>
            <span aria-hidden="true">·</span>
            <span>{likedCount} liked songs</span>
            <span aria-hidden="true">·</span>
            <span>{youtubeCount} YouTube URLs</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportChange(e)}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-2.5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export Backup (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#1DB954]" />
              Import Backup (.json)
            </button>
          </div>

          {statusMessage && (
            <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-[#1DB954]/12 border border-[#1DB954]/30 text-xs text-[#1ED760]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-500/12 border border-red-500/30 text-xs text-red-300">
              {errorMessage}
            </div>
          )}
        </section>

        {/* Playback & Workspace Controls */}
        <section className="space-y-2.5 pt-4 border-t border-white/[0.08]">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Playback &amp; Workspace</h3>

          <div className="divide-y divide-white/[0.06] rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-3">
                <WifiOff className="w-4 h-4 text-[#A1A1AA]" />
                <div>
                  <p className="text-xs font-medium text-[#F4F4F5]">Offline Mode</p>
                  <p className="text-[11px] text-[#71717A]">
                    Play only cached vault tracks and local device files
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleOfflineMode}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                  offlineModeOnly
                    ? 'bg-[#1DB954] text-[#09090B]'
                    : 'bg-white/[0.08] text-[#D4D4D8] hover:bg-white/[0.14]'
                }`}
              >
                {offlineModeOnly ? 'On' : 'Off'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEqualizer();
              }}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.04] text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Sliders className="w-4 h-4 text-[#A1A1AA]" />
                <div>
                  <p className="text-xs font-medium text-[#F4F4F5]">5-Band Audio Equalizer</p>
                  <p className="text-[11px] text-[#71717A]">
                    Customize bass, vocals, and treble frequencies
                  </p>
                </div>
              </div>
              <span className="text-xs text-[#1DB954] font-medium">Open</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShortcuts();
              }}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.04] text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Keyboard className="w-4 h-4 text-[#A1A1AA]" />
                <div>
                  <p className="text-xs font-medium text-[#F4F4F5]">Keyboard Shortcuts</p>
                  <p className="text-[11px] text-[#71717A]">
                    Play, skip, seek, mute, like, and theater mode
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-[#A1A1AA]">?</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
