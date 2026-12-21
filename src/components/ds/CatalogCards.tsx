import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock, UserCheck } from 'lucide-react';
import { formatIdr } from '../../lib/domain';
import { cn } from '../../lib/utils';
import { BookCover } from '../BookCover';
import { Button } from '../ui/button';

export interface BookCardData {
  id: number;
  slug: string;
  title: string;
  subtitle?: string | null;
  imprint: string;
  authorName: string;
  authorSlug?: string | null;
  category: string;
  priceIdr: number;
  stock: number;
  coverUrl?: string | null;
}

/**
 * Satu komponen <BookCard /> reusable untuk Katalog, Beranda, Profil Penulis,
 * Halaman Pustaka, dan Buku Terkait.
 * Rasio sampul potret buku asli 2:3, tanpa micro-label berlebih, tinggi rata.
 */
export function BookCard({
  book,
  onAddToCart,
  showImprintBadge = true,
  className,
}: {
  book: BookCardData;
  onAddToCart?: (book: BookCardData) => void;
  showImprintBadge?: boolean;
  /** Dipertahankan opsional demi kompatibilitas pemanggil lama */
  compact?: boolean;
  /** Dipertahankan opsional demi kompatibilitas pemanggil lama */
  showStock?: boolean;
  className?: string;
}) {
  const isKarya = book.imprint === 'KARYA';
  const outOfStock = book.stock <= 0;

  return (
    <article
      className={cn(
        'group rounded-2xl bg-[#FFFFFF] overflow-hidden shadow-sm border border-black/5 flex flex-col h-full transition-all duration-200 hover:shadow-md hover:-translate-y-0.5',
        className,
      )}
    >
      {/* Area sampul 2:3 */}
      <Link
        to={`/buku/${book.slug}`}
        className="relative block overflow-hidden bg-[#ECE8E0] shrink-0"
      >
        <BookCover
          coverUrl={book.coverUrl}
          title={book.title}
          authorName={book.authorName}
          imprint={book.imprint}
          aspect="portrait"
          compact
          showTitleOnFallback
        />
        {showImprintBadge && (
          <span
            className={cn(
              'pointer-events-none absolute top-2.5 left-2.5 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.02em] backdrop-blur-sm shadow-sm',
              isKarya
                ? 'bg-[#FFFFFF]/90 text-[#141414]'
                : 'bg-[#141414]/80 text-[#F7F5F0]',
            )}
          >
            {isKarya ? 'Karya' : 'Pustaka'}
          </span>
        )}
      </Link>

      {/* Area teks */}
      <div className="p-3 flex flex-col flex-1">
        <Link to={`/buku/${book.slug}`} className="block">
          <h3 className="font-display text-sm md:text-base font-semibold leading-snug line-clamp-2 text-[#141414] group-hover:text-[#6B1D2A] transition-colors duration-200">
            {book.title}
          </h3>
        </Link>

        {book.authorSlug ? (
          <Link
            to={`/penulis/${book.authorSlug}`}
            className="block font-sans text-xs text-neutral-500 hover:text-[#141414] truncate mt-1 transition-colors"
          >
            {book.authorName}
          </Link>
        ) : (
          <p className="font-sans text-xs text-neutral-500 truncate mt-1">
            {book.authorName}
          </p>
        )}

        {/* Baris harga & tombol — stacked rapi di mobile sempit (360px), sejajar di >=640px */}
        <div className="mt-auto pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-sm font-bold text-[#141414] tabular-nums whitespace-nowrap">
            {formatIdr(book.priceIdr)}
          </p>

          {onAddToCart ? (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(book)}
              aria-label={`Beli ${book.title}`}
              className="w-full sm:w-auto inline-flex items-center justify-center h-8 px-3.5 rounded-full bg-[#141414] text-[#FFFFFF] hover:bg-[#6B1D2A] disabled:opacity-40 disabled:hover:bg-[#141414] text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.97] cursor-pointer"
            >
              {outOfStock ? 'Habis' : 'Beli'}
            </button>
          ) : (
            <Link
              to={`/buku/${book.slug}`}
              className="w-full sm:w-auto inline-flex items-center justify-center h-8 px-3.5 rounded-full bg-[#141414] text-[#FFFFFF] hover:bg-[#6B1D2A] text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200"
            >
              Lihat
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function BookGrid({
  books,
  onAddToCart,
  columns = 4,
  className,
}: {
  books: BookCardData[];
  onAddToCart?: (book: BookCardData) => void;
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const gridCols =
    columns === 2
      ? 'grid-cols-2 gap-3 md:gap-5'
      : columns === 3
        ? 'grid-cols-2 gap-3 md:grid-cols-3 md:gap-5'
        : 'grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-5';

  return (
    <div className={cn('grid items-stretch', gridCols, className)}>
      {books.map((book) => (
        <BookCard key={book.id} book={book} onAddToCart={onAddToCart} />
      ))}
    </div>
  );
}

export function AuthorCard({
  name,
  penName,
  affiliation,
  biography,
  publishedCount,
  to,
  className,
}: {
  name: string;
  penName?: string;
  affiliation?: string | null;
  biography?: string | null;
  publishedCount?: number;
  to?: string;
  className?: string;
}) {
  const display = penName || name;
  const initials = display
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <article
      className={cn(
        'rounded-2xl border border-black/5 bg-[#FFFFFF] p-6 shadow-sm flex flex-col justify-between gap-5',
        className,
      )}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-[#141414] text-[#F7F5F0] font-display text-base font-medium flex items-center justify-center shrink-0">
            {initials || 'LN'}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-medium text-[#141414] truncate">
              {display}
            </h3>
            <p className="text-xs text-[#5C5855] truncate">
              {affiliation || 'Penulis Kontributor LIMENA'}
            </p>
          </div>
        </div>

        {biography && (
          <p className="text-sm text-[#5C5855] leading-relaxed line-clamp-3">
            {biography}
          </p>
        )}
      </div>

      <div className="pt-3.5 border-t border-[#E2DDD3] flex items-center justify-between text-xs text-[#5C5855]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <UserCheck className="h-3.5 w-3.5 text-[#6B1D2A]" />
          {publishedCount ?? 1} karya terbit
        </span>
        {to && (
          <Link
            to={to}
            className="font-semibold text-[#141414] hover:text-[#6B1D2A] hover:underline underline-offset-4"
          >
            Profil
          </Link>
        )}
      </div>
    </article>
  );
}

export function ServiceCard({
  index,
  name,
  category,
  summary,
  deliverables,
  basePriceIdr,
  estimatedDays,
  onSelect,
  actionLabel = 'Ajukan Layanan',
  className,
}: {
  index?: number;
  name: string;
  category: string;
  summary: string;
  deliverables?: string;
  basePriceIdr: number;
  estimatedDays: number;
  onSelect?: () => void;
  actionLabel?: string;
  className?: string;
}) {
  const formattedIndex =
    index !== undefined ? `${String(index + 1).padStart(2, '0')}. ` : '';

  return (
    <article
      className={cn(
        'rounded-2xl border border-black/5 bg-[#FFFFFF] p-6 shadow-sm flex flex-col justify-between gap-5 transition-all duration-200 hover:shadow-md',
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5C5855]">
          <span className="font-semibold text-[#6B1D2A]">{category}</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            ±{estimatedDays} hari kerja
          </span>
        </div>

        <h3 className="font-display text-xl font-medium text-[#141414]">
          {formattedIndex}
          {name}
        </h3>

        <p className="text-sm text-[#5C5855] leading-relaxed">{summary}</p>

        {deliverables && (
          <p className="text-xs text-[#5C5855] leading-relaxed pt-3 border-t border-[#E2DDD3]">
            <span className="font-semibold text-[#141414]">Luaran: </span>
            {deliverables}
          </p>
        )}
      </div>

      <div className="pt-4 border-t border-[#E2DDD3] flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#5C5855]">Mulai dari</p>
          <p className="text-base font-bold text-[#141414] tabular-nums">
            {formatIdr(basePriceIdr)}
          </p>
        </div>
        {onSelect && (
          <Button variant="karya" size="sm" onClick={onSelect}>
            {actionLabel}
          </Button>
        )}
      </div>
    </article>
  );
}

export function ArticleCard({
  title,
  excerpt,
  category,
  imprintCode = 'PUSTAKA',
  publishedLabel,
  readMinutes = 4,
  to,
  onClick,
  className,
}: {
  title: string;
  excerpt: string;
  category: string;
  imprintCode?: string;
  publishedLabel: string;
  readMinutes?: number;
  to?: string;
  onClick?: () => void;
  className?: string;
}) {
  const isKarya = imprintCode === 'KARYA';

  return (
    <article
      className={cn(
        'rounded-2xl border border-black/5 bg-[#FFFFFF] p-6 shadow-sm flex flex-col justify-between gap-5 transition-all duration-200 hover:shadow-md',
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C5855]">
          <span
            className={cn(
              'font-semibold',
              isKarya ? 'text-[#141414]' : 'text-[#6B1D2A]',
            )}
          >
            {category}
          </span>
          <span aria-hidden="true">·</span>
          <span>{publishedLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{readMinutes} menit</span>
        </div>

        <h3 className="font-display text-xl font-medium leading-snug text-[#141414]">
          {title}
        </h3>

        <p className="text-sm text-[#5C5855] leading-relaxed line-clamp-3">
          {excerpt}
        </p>
      </div>

      <div className="pt-3.5 border-t border-[#E2DDD3]">
        {to ? (
          <Link
            to={to}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#141414] hover:text-[#6B1D2A] transition-colors"
          >
            <span>Baca selengkapnya</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onClick}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#141414] hover:text-[#6B1D2A] transition-colors cursor-pointer"
          >
            <span>Baca selengkapnya</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </article>
  );
}

export function CategoryCard({
  name,
  description,
  count,
  active = false,
  onClick,
  to,
  className,
}: {
  name: string;
  description?: string | null;
  count?: number;
  active?: boolean;
  onClick?: () => void;
  to?: string;
  className?: string;
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-2">
        <h3
          className={cn(
            'font-display text-lg font-medium',
            active ? 'text-[#F7F5F0]' : 'text-[#141414]',
          )}
        >
          {name}
        </h3>
        {count !== undefined && (
          <span
            className={cn(
              'text-xs tabular-nums shrink-0',
              active ? 'text-[#F7F5F0]/75' : 'text-[#5C5855]',
            )}
          >
            {count} buku
          </span>
        )}
      </div>
      {description && (
        <p
          className={cn(
            'mt-1.5 text-xs leading-relaxed line-clamp-2',
            active ? 'text-[#F7F5F0]/80' : 'text-[#5C5855]',
          )}
        >
          {description}
        </p>
      )}
    </>
  );

  const sharedClasses = cn(
    'block w-full text-left rounded-2xl border p-5 transition-all duration-200',
    active
      ? 'border-[#141414] bg-[#141414] text-[#F7F5F0]'
      : 'border-black/5 bg-[#FFFFFF] shadow-sm hover:shadow-md',
    className,
  );

  if (to) {
    return (
      <Link to={to} className={sharedClasses}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(sharedClasses, 'cursor-pointer')}
    >
      {inner}
    </button>
  );
}
