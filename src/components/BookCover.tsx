import React, { useState } from 'react';
import { cn } from '../lib/utils';
import { LimenaMark } from './LimenaLogo';

export function BookCover({
  coverUrl,
  title,
  authorName,
  imprint,
  className,
}: {
  coverUrl?: string | null;
  title: string;
  authorName: string;
  imprint: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (coverUrl && !imgFailed) {
    return (
      <div
        className={cn(
          'relative overflow-hidden bg-[#E8E3DA] aspect-[3/4]',
          className,
        )}
      >
        <img
          src={coverUrl}
          alt={`Sampul buku ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  const isKarya = imprint === 'KARYA';
  return (
    <div
      className={cn(
        'relative flex flex-col justify-between p-6 aspect-[3/4]',
        isKarya
          ? 'bg-[#F7F5F0] text-[#141414] border-b border-[#D8D2C8]'
          : 'bg-[#141414] text-[#F7F5F0]',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase pb-3 border-b',
          isKarya
            ? 'text-[#5C5855] border-[#D8D2C8]'
            : 'text-[#F7F5F0]/70 border-[#F7F5F0]/15',
        )}
      >
        <span>{isKarya ? 'Limena Karya' : 'Limena Pustaka'}</span>
        <LimenaMark
          mode={isKarya ? 'outline' : 'solid'}
          inkColor={isKarya ? '#141414' : '#F7F5F0'}
          accentColor="#6B1D2A"
          size={20}
        />
      </div>
      <div className="space-y-2.5">
        <p
          className={cn(
            'font-display text-xl leading-snug font-normal',
            isKarya ? 'text-[#141414]' : 'text-[#F7F5F0]',
          )}
        >
          {title}
        </p>
        <p
          className={cn(
            'text-xs',
            isKarya ? 'text-[#5C5855]' : 'text-[#F7F5F0]/75',
          )}
        >
          {authorName}
        </p>
        <p
          className={cn(
            'font-mono text-[9px] uppercase tracking-[0.14em] pt-2 border-t',
            isKarya
              ? 'text-[#5C5855] border-[#D8D2C8]'
              : 'text-[#F7F5F0]/55 border-[#F7F5F0]/15',
          )}
        >
          Surabaya
        </p>
      </div>
    </div>
  );
}
