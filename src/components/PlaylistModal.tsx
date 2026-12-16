import React, { useState } from 'react';
import { Check, Loader2, MinusCircle, Plus, Users, X } from 'lucide-react';
import coverAcousticDawn from '../assets/images/cover_acoustic_dawn_1797004098973.jpg';
import coverDailyMix from '../assets/images/cover_daily_mix_1797004099361.jpg';
import coverElectronicPulse from '../assets/images/cover_electronic_pulse_1797004101463.jpg';
import coverLateNight from '../assets/images/cover_late_night_1797004099667.jpg';
import { LocalCustomPlaylist } from '../lib/localLibrary';
import { Playlist, Track } from '../types/music';
import { CoverArt } from './CoverArt';

const COVER_CHOICES = [
  { label: 'Minimalist', url: '' },
  { label: 'Emerald Pulse', url: coverDailyMix },
  { label: 'Late Night', url: coverLateNight },
  { label: 'Acoustic Dawn', url: coverAcousticDawn },
  { label: 'Synth Pulse', url: coverElectronicPulse },
];

interface CreatePlaylistModalProps {
  canCreateCloud?: boolean;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    description: string;
    coverUrl: string;
    isPublic: boolean;
    isCollaborative: boolean;
    saveToCloud: boolean;
  }) => Promise<void>;
}

export const CreatePlaylistModal: React.FC<CreatePlaylistModalProps> = ({
  canCreateCloud = false,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState(COVER_CHOICES[0].url);
  const [saveToCloud, setSaveToCloud] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [isCollaborative, setIsCollaborative] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        title,
        description,
        coverUrl,
        isPublic,
        isCollaborative,
        saveToCloud: canCreateCloud && saveToCloud,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#09090B]/95 border border-white/[0.12] rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold font-display text-[#F4F4F5]">Create Playlist</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A1AA] block">Playlist Name</label>
            <input
              type="text"
              required
              autoFocus
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Late Night Vinyl Rotation"
              className="w-full px-3.5 py-2.5 bg-white/[0.05] border border-white/10 rounded-lg text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A1AA] block">Description</label>
            <textarea
              rows={2}
              maxLength={350}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Vibe, genres, or notes..."
              className="w-full px-3.5 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#A1A1AA] block">Cover Artwork</span>
            <div className="grid grid-cols-5 gap-2">
              {COVER_CHOICES.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setCoverUrl(c.url)}
                  title={c.label}
                  className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    coverUrl === c.url ? 'border-[#1DB954]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <CoverArt
                    src={c.url}
                    title={title || c.label}
                    type="playlist"
                    alt={c.label}
                    rounded="md"
                    className="w-full h-full"
                  />
                </button>
              ))}
            </div>
          </div>

          {canCreateCloud && (
            <div className="space-y-2.5 pt-1 border-t border-white/[0.08]">
              <label className="flex items-center justify-between text-sm text-[#D4D4D8] cursor-pointer pt-2">
                <span>Sync to Cloud (Collaborative)</span>
                <input
                  type="checkbox"
                  checked={saveToCloud}
                  onChange={(e) => setSaveToCloud(e.target.checked)}
                  className="accent-[#1DB954] w-4 h-4"
                />
              </label>
              {saveToCloud && (
                <>
                  <label className="flex items-center justify-between text-xs text-[#A1A1AA] cursor-pointer">
                    <span>Shareable public playlist</span>
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="accent-[#1DB954] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[#A1A1AA] cursor-pointer">
                    <span>Allow friends to collaborate</span>
                    <input
                      type="checkbox"
                      checked={isCollaborative}
                      onChange={(e) => setIsCollaborative(e.target.checked)}
                      className="accent-[#1DB954] w-4 h-4"
                    />
                  </label>
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="px-5 py-2 text-sm font-semibold bg-[#1DB954] text-[#09090B] rounded-full hover:bg-[#1ED760] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Playlist
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AddToPlaylistModalProps {
  track: Track;
  localPlaylists: LocalCustomPlaylist[];
  cloudPlaylists: Playlist[];
  onClose: () => void;
  onToggleLocalPlaylist: (playlistId: string, track: Track) => void;
  onAddCloudPlaylist: (playlistId: string) => Promise<void>;
  onCreateNew: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({
  track,
  localPlaylists,
  cloudPlaylists,
  onClose,
  onToggleLocalPlaylist,
  onAddCloudPlaylist,
  onCreateNew,
}) => {
  const [addingCloudId, setAddingCloudId] = useState<string | null>(null);
  const [addedCloudId, setAddedCloudId] = useState<string | null>(null);

  const handlePickCloud = async (playlistId: string) => {
    setAddingCloudId(playlistId);
    try {
      await onAddCloudPlaylist(playlistId);
      setAddedCloudId(playlistId);
    } finally {
      setAddingCloudId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#09090B]/95 border border-white/[0.12] rounded-xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold font-display text-[#F4F4F5]">
            Add or Remove from Playlists
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
          <CoverArt
            src={track.artworkUrl}
            title={track.title}
            type="track"
            alt={track.title}
            rounded="md"
            className="w-10 h-10 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#F4F4F5] truncate">{track.title}</p>
            <p className="text-xs text-[#A1A1AA] truncate">{track.artist}</p>
          </div>
        </div>

        <div className="max-h-64 overflow-y-auto space-y-1.5">
          {localPlaylists.length === 0 && cloudPlaylists.length === 0 ? (
            <p className="text-xs text-[#A1A1AA] py-4 text-center">
              No custom playlists yet. Create one below to start curating.
            </p>
          ) : (
            <>
              {localPlaylists.map((pl) => {
                const alreadyIn = pl.tracks.some((t) => t.id === track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onToggleLocalPlaylist(pl.id, track)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors text-left cursor-pointer group ${
                      alreadyIn
                        ? 'bg-[#1DB954]/12 border border-[#1DB954]/30 hover:bg-red-500/10 hover:border-red-500/30'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F4F4F5] truncate">{pl.title}</p>
                      <p className="text-xs text-[#A1A1AA] font-mono">
                        {pl.tracks.length} tracks · Saved locally
                      </p>
                    </div>
                    {alreadyIn ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1DB954] group-hover:text-red-400 shrink-0">
                        <Check className="w-4 h-4 group-hover:hidden" />
                        <MinusCircle className="w-4 h-4 hidden group-hover:inline" />
                        <span className="group-hover:hidden">Added</span>
                        <span className="hidden group-hover:inline">Remove</span>
                      </span>
                    ) : (
                      <Plus className="w-4 h-4 text-[#A1A1AA] group-hover:text-white shrink-0" />
                    )}
                  </button>
                );
              })}

              {cloudPlaylists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => void handlePickCloud(pl.id)}
                  disabled={addingCloudId === pl.id}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F4F5] truncate">{pl.title}</p>
                    <p className="text-xs text-[#A1A1AA]">
                      {pl.trackCount} tracks{pl.isCollaborative ? ' · Collaborative' : ' · Cloud'}
                    </p>
                  </div>
                  {addingCloudId === pl.id ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1DB954]" />
                  ) : addedCloudId === pl.id ? (
                    <Check className="w-4 h-4 text-[#1DB954]" />
                  ) : (
                    <Plus className="w-4 h-4 text-[#A1A1AA]" />
                  )}
                </button>
              ))}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="w-full py-2 text-xs font-semibold text-[#1ED760] border border-[#1DB954]/30 rounded-full hover:bg-[#1DB954]/10 transition-colors cursor-pointer"
        >
          + Create New Playlist
        </button>
      </div>
    </div>
  );
};

interface JoinInviteModalProps {
  initialPlaylistId?: string;
  initialInviteCode?: string;
  onClose: () => void;
  onJoin: (playlistId: string, inviteCode: string) => Promise<void>;
}

export const JoinInviteModal: React.FC<JoinInviteModalProps> = ({
  initialPlaylistId = '',
  initialInviteCode = '',
  onClose,
  onJoin,
}) => {
  const [playlistId, setPlaylistId] = useState(initialPlaylistId);
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playlistId.trim() || !inviteCode.trim() || loading) return;
    setError('');
    setLoading(true);
    try {
      await onJoin(playlistId.trim(), inviteCode.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join playlist.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#09090B]/95 border border-white/[0.12] rounded-xl p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1DB954]" />
            <h3 className="text-base font-semibold font-display text-[#F4F4F5]">
              Join Collaborative Playlist
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Enter the playlist ID and invite code shared by your friend to add and curate songs together in real time.
        </p>

        <form onSubmit={handleJoin} className="space-y-3.5">
          <div>
            <label className="text-xs font-medium text-[#A1A1AA] block mb-1">Playlist ID</label>
            <input
              type="text"
              required
              value={playlistId}
              onChange={(e) => setPlaylistId(e.target.value)}
              placeholder="pl_..."
              className="w-full px-3 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-sm font-mono text-[#F4F4F5] focus:outline-none focus:border-[#1DB954]"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#A1A1AA] block mb-1">Invite Code</label>
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="8-character code"
              className="w-full px-3 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-sm font-mono text-[#F4F4F5] focus:outline-none focus:border-[#1DB954]"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-sm font-semibold bg-[#1DB954] text-[#09090B] rounded-full hover:bg-[#1ED760] inline-flex items-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Join as Collaborator
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
