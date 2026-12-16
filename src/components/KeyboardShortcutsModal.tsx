import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Space'], label: 'Play or pause current song' },
  { keys: ['Shift', '→'], label: 'Skip to next track' },
  { keys: ['Shift', '←'], label: 'Go to previous track' },
  { keys: ['→', '←'], label: 'Seek forward or backward 5 seconds' },
  { keys: ['M'], label: 'Mute or unmute audio' },
  { keys: ['L'], label: 'Save or remove current song from Liked Songs' },
  { keys: ['F'], label: 'Toggle full-screen immersive lyrics mode' },
  { keys: ['/'], label: 'Focus search bar' },
  { keys: ['?'], label: 'Show or hide this shortcuts guide' },
  { keys: ['Esc'], label: 'Close full-screen view or modal' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
    >
      <div className="w-full max-w-md bg-[#09090B]/95 border border-white/[0.12] rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-[#1DB954]" />
            <h3 className="text-base font-bold font-display text-[#F4F4F5]">Keyboard Shortcuts</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {SHORTCUTS.map((item) => (
            <div key={item.label} className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-xs text-[#D4D4D8]">{item.label}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-1 rounded bg-white/[0.06] border border-white/[0.12] text-[11px] font-mono text-[#F4F4F5]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
