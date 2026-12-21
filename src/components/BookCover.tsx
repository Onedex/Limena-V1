import React, { useState } from 'react';
import { cn } from '../lib/utils';
import { LimenaMark } from './LimenaLogo';

export function BookCover({
  coverUrl,
  title,
  authorName,
  imprint,
  aspect = 'portrait',
  compact = false,
  showTitleOnFallback = true,
  thumbnail = false,
  className,
}: {
  coverUrl?: string | null;
  title: string;
  authorName: string;
  imprint: string;
  aspect?: 'portrait' | 'landscape' | 'square';
  compact?: boolean;
  showTitleOnFallback?: boolean;
  thumbnail?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const aspectClass =
    aspect === 'landscape'
      ? 'aspect-[4/3]'
      : aspect === 'square'
        ? 'aspect-square'
        : 'aspect-[2/3]';

  if (coverUrl && !imgFailed) {
    return (
      <div
        className={cn(
          'relative w-full overflow-hidden bg-[#ECE8E0]',
          aspectClass,
          className,
        )}
      >
        <img
          src={coverUrl}
          alt={`Sampul buku ${title}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const isKarya = imprint === 'KARYA';

  if (thumbnail) {
    return (
      <div
        className={cn(
          'relative w-full overflow-hidden flex flex-col items-center justify-center p-2',
          aspectClass,
          isKarya
            ? 'bg-[#6B1D2A] text-[#F7F5F0]'
            : 'bg-[#141414] text-[#F7F5F0]',
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-[2px] border border-[#F7F5F0]/20"
        />
        <LimenaMark
          mode="solid"
          inkColor="#F7F5F0"
          accentColor={isKarya ? '#F7F5F0' : '#6B1D2A'}
          size={18}
        />
      </div>
    );
  }

  // Typographic printed-book fallback (2:3 portrait monograph cover)
  return (
    <div
      className={cn(
        'relative w-full overflow-hidden flex flex-col justify-between select-none',
        compact ? 'p-4 sm:p-5' : 'p-6 sm:p-7',
        aspectClass,
        isKarya
          ? 'bg-[#6B1D2A] bg-gradient-to-b from-[#6B1D2A] via-[#5E1824] to-[#4A121C] text-[#F7F5F0]'
          : 'bg-[#141414] bg-gradient-to-b from-[#1A1919] via-[#141414] to-[#0D0C0C] text-[#F7F5F0]',
        className,
      )}
    >
      {/* Subtle printed-book spine crease & paper grain highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/25 to-transparent"
      />
      {/* Delicate inner translucent editorial frame */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute rounded-[4px] border border-[#F7F5F0]/20',
          compact ? 'inset-2 sm:inset-2.5' : 'inset-3 sm:inset-3.5',
        )}
      />

      {/* Top delicate monogram — right-aligned on compact cards to stay clear of the imprint pill */}
      <div
        className={cn(
          'relative z-10 flex items-center gap-2 pt-0.5',
          compact ? 'justify-end' : 'justify-between',
        )}
      >
        <span className="inline-flex items-center gap-1.5 opacity-85">
          <LimenaMark
            mode="solid"
            inkColor="#F7F5F0"
            accentColor={isKarya ? '#F7F5F0' : '#6B1D2A'}
            size={compact ? 15 : 18}
          />
          {!compact && (
            <span className="font-sans text-[9px] font-medium tracking-[0.14em] uppercase text-[#F7F5F0]/75">
              {isKarya ? 'Limena Karya' : 'Limena Pustaka'}
            </span>
          )}
        </span>
      </div>

      {/* Center typographic book title */}
      {showTitleOnFallback ? (
        <div className="relative z-10 my-auto py-2 space-y-2">
          <div className="h-px w-6 bg-[#F7F5F0]/40" aria-hidden="true" />
          <p
            className={cn(
              'font-display font-medium text-[#F7F5F0] leading-[1.2] tracking-[-0.01em] line-clamp-4',
              compact
                ? 'text-[13px] sm:text-[15px]'
                : 'text-xl sm:text-2xl',
            )}
          >
            {title}
          </p>
        </div>
      ) : (
        <div className="relative z-10 flex-1 flex items-center justify-center">
          <LimenaMark
            mode="solid"
            inkColor="#F7F5F0"
            accentColor={isKarya ? '#F7F5F0' : '#6B1D2A'}
            size={compact ? 26 : 36}
          />
        </div>
      )}

      {/* Bottom author printed directly on cover */}
      <div className="relative z-10 pt-2 border-t border-[#F7F5F0]/15">
        <p
          className={cn(
            'font-sans truncate text-[#F7F5F0]/80',
            compact ? 'text-[10px] sm:text-[11px]' : 'text-xs sm:text-[13px]',
          )}
        >
          {authorName}
        </p>
      </div>
    </div>
  );
}
