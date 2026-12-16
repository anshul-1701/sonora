import React, { useEffect, useMemo, useState } from 'react';
import { Disc, Music, Radio, Sparkles, User } from 'lucide-react';

export type CoverArtType = 'album' | 'playlist' | 'artist' | 'track';

export interface CoverArtProps {
  src?: string | null;
  title: string;
  type?: CoverArtType;
  alt?: string;
  className?: string;
  imgClassName?: string;
  iconClassName?: string;
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
  children?: React.ReactNode;
}

const DARK_GRADIENT_PALETTE = [
  'from-[#141416] via-[#1a1a1d] to-[#222226]',
  'from-[#101c16] via-[#14221b] to-[#192921]',
  'from-[#121214] via-[#18181b] to-[#1f1f23]',
  'from-[#171717] via-[#1f1f1f] to-[#262626]',
  'from-[#1c1915] via-[#221f1a] to-[#28241e]',
  'from-[#111917] via-[#161f1d] to-[#1b2623]',
] as const;

const ROUNDED_MAP: Record<NonNullable<CoverArtProps['rounded']>, string> = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  full: 'rounded-full',
};

function hashTitle(title: string): number {
  let h = 2166136261;
  const normalized = (title || 'Sonora').trim().toLowerCase();
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function isUsableImageSrc(raw?: string | null): raw is string {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'about:blank' ||
    lower.includes('via.placeholder.com') ||
    lower.includes('placeholder.')
  ) {
    return false;
  }
  return true;
}

export const CoverArt: React.FC<CoverArtProps> = React.memo(({
  src,
  title,
  type = 'track',
  alt,
  className = '',
  imgClassName = '',
  iconClassName = '',
  rounded = 'lg',
  children,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const validSrc = isUsableImageSrc(src) ? src.trim() : null;

  useEffect(() => {
    setImgFailed(false);
  }, [validSrc]);

  const gradientClass = useMemo(() => {
    const idx = hashTitle(title) % DARK_GRADIENT_PALETTE.length;
    return DARK_GRADIENT_PALETTE[idx];
  }, [title]);

  const showImage = Boolean(validSrc && !imgFailed);

  const renderFallbackIcon = () => {
    const baseIconClass =
      iconClassName || 'w-[42%] h-[42%] min-w-4 min-h-4 max-w-12 max-h-12';
    const isRadioLike = /radio|mix|radar|session/i.test(title);
    const toneClass =
      hashTitle(title) % 2 === 0 ? 'text-[#1DB954]/85' : 'text-white/75';

    switch (type) {
      case 'artist':
        return <User className={`${baseIconClass} ${toneClass}`} strokeWidth={1.5} />;
      case 'album':
        return <Disc className={`${baseIconClass} ${toneClass}`} strokeWidth={1.5} />;
      case 'playlist':
        return isRadioLike ? (
          <Radio className={`${baseIconClass} ${toneClass}`} strokeWidth={1.5} />
        ) : (
          <Sparkles className={`${baseIconClass} ${toneClass}`} strokeWidth={1.5} />
        );
      case 'track':
      default:
        return <Music className={`${baseIconClass} ${toneClass}`} strokeWidth={1.5} />;
    }
  };

  return (
    <div
      className={`relative overflow-hidden bg-[#141416] select-none ${ROUNDED_MAP[rounded]} ${className}`}
    >
      {showImage ? (
        <img
          src={validSrc!}
          alt={alt ?? title}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth === 0) {
              setImgFailed(true);
            }
          }}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      ) : (
        <div
          aria-label={alt ?? title}
          className={`w-full h-full bg-gradient-to-br ${gradientClass} flex items-center justify-center border border-white/[0.06] ${ROUNDED_MAP[rounded]}`}
        >
          {renderFallbackIcon()}
        </div>
      )}
      {children}
    </div>
  );
});

CoverArt.displayName = 'CoverArt';
