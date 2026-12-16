import React, { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';

interface AnimatedHeartIconProps {
  liked: boolean;
  className?: string;
}

export const AnimatedHeartIcon: React.FC<AnimatedHeartIconProps> = ({
  liked,
  className = 'w-4 h-4',
}) => {
  const prevLikedRef = useRef(liked);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (liked && !prevLikedRef.current) {
      setBurstKey((k) => k + 1);
    }
    prevLikedRef.current = liked;
  }, [liked]);

  return (
    <span className="relative inline-flex items-center justify-center">
      {burstKey > 0 && (
        <>
          <span
            key={`ring-${burstKey}`}
            aria-hidden="true"
            className="sonora-heart-ring pointer-events-none absolute -inset-1.5 rounded-full border border-[#22D3EE]/85"
          />
          <span
            key={`ring-gold-${burstKey}`}
            aria-hidden="true"
            className="sonora-heart-ring pointer-events-none absolute -inset-0.5 rounded-full border border-[#FBBF24]/70"
            style={{ animationDelay: '70ms' }}
          />
        </>
      )}
      <Heart
        key={burstKey > 0 ? `heart-${burstKey}` : 'heart-idle'}
        className={`${className} transition-transform duration-200 ${
          liked ? 'fill-current sonora-cosmic-icon' : ''
        } ${burstKey > 0 ? 'sonora-heart-pop' : ''}`}
      />
    </span>
  );
};
