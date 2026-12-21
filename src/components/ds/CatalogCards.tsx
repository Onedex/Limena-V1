import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock, ShoppingBag, UserCheck } from 'lucide-react';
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

export function BookCard({
  book,
  onAddToCart,
  className,
}: {
  book: BookCardData;
  onAddToCart?: (book: BookCardData) => void;
  className?: string;
}) {
  const isKarya = book.imprint === 'KARYA';

  return (
    <article
      className={cn(
        'group flex flex-col justify-between rounded-none border border-[#D8D2C8] bg-[#FFFFFF] overflow-hidden transition-colors duration-150 hover:border-[#141414]',
        className,
      )}
    >
      <div>
        <Link to={`/buku/${book.slug}`} className="block border-b border-[#D8D2C8]">
          <BookCover
            coverUrl={book.coverUrl}
            title={book.title}
            authorName={book.authorName}
            imprint={book.imprint}
          />
        </Link>

        <div className="p-5 space-y-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5855]">
            <span
              className={cn(
                'font-semibold',
                isKarya ? 'text-[#141414]' : 'text-[#6B1D2A]',
              )}
            >
              {isKarya ? 'Limena Karya' : 'Limena Pustaka'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{book.category}</span>
          </div>

          <Link to={`/buku/${book.slug}`} className="block">
            <h3 className="font-display text-lg font-normal leading-snug text-[#141414] group-hover:text-[#6B1D2A] transition-colors line-clamp-2">
              {book.title}
            </h3>
          </Link>

          {book.authorSlug ? (
            <Link
              to={`/penulis/${book.authorSlug}`}
              className="block text-xs text-[#5C5855] hover:text-[#141414] hover:underline underline-offset-4"
            >
              {book.authorName}
            </Link>
          ) : (
            <p className="text-xs text-[#5C5855]">{book.authorName}</p>
          )}
        </div>
      </div>

      <div className="px-5 pb-5 pt-3.5 border-t border-[#D8D2C8] flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-sm font-semibold text-[#141414] tabular-nums">
            {formatIdr(book.priceIdr)}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#5C5855] tabular-nums">
            {book.stock > 0 ? `Stok ${book.stock} eks` : 'Habis terjual'}
          </p>
        </div>
        {onAddToCart ? (
          <Button
            size="sm"
            variant="outline"
            disabled={book.stock <= 0}
            onClick={() => onAddToCart(book)}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Beli
          </Button>
        ) : (
          <Button size="sm" variant="outline" asChild>
            <Link to={`/buku/${book.slug}`}>Detail</Link>
          </Button>
        )}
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
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className={cn('grid gap-6', gridCols, className)}>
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
        'rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 flex flex-col justify-between gap-5',
        className,
      )}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-none bg-[#141414] text-[#F7F5F0] font-display text-lg font-normal flex items-center justify-center shrink-0">
            {initials || 'LN'}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-normal text-[#141414] truncate">
              {display}
            </h3>
            <p className="text-xs text-[#5C5855] truncate">
              {affiliation || 'Penulis Kontributor LIMENA'}
            </p>
          </div>
        </div>

        {biography && (
          <p className="font-editorial text-sm text-[#5C5855] leading-relaxed line-clamp-3">
            {biography}
          </p>
        )}
      </div>

      <div className="pt-3.5 border-t border-[#D8D2C8] flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.06em] text-[#5C5855]">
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
        'rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-6 flex flex-col justify-between gap-5 transition-colors hover:border-[#141414]',
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5855]">
          <span className="font-semibold text-[#6B1D2A]">{category}</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3 w-3" />
            ±{estimatedDays} hari kerja
          </span>
        </div>

        <h3 className="font-display text-xl font-normal text-[#141414]">
          {formattedIndex}
          {name}
        </h3>

        <p className="font-editorial text-sm text-[#5C5855] leading-relaxed">
          {summary}
        </p>

        {deliverables && (
          <p className="text-xs text-[#5C5855] leading-relaxed pt-3 border-t border-[#D8D2C8]">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-[#141414]">
              Luaran:{' '}
            </span>
            {deliverables}
          </p>
        )}
      </div>

      <div className="pt-4 border-t border-[#D8D2C8] flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855]">
            Mulai dari
          </p>
          <p className="font-mono text-sm font-semibold text-[#141414] tabular-nums">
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
        'rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 flex flex-col justify-between gap-5 transition-colors hover:border-[#141414]',
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855]">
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
          <span className="tabular-nums">{readMinutes} mnt</span>
        </div>

        <h3 className="font-display text-xl font-normal leading-snug text-[#141414]">
          {title}
        </h3>

        <p className="font-editorial text-sm text-[#5C5855] leading-relaxed line-clamp-3">
          {excerpt}
        </p>
      </div>

      <div className="pt-3.5 border-t border-[#D8D2C8]">
        {to ? (
          <Link
            to={to}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#141414] hover:text-[#6B1D2A] transition-colors"
          >
            <span>Baca Selengkapnya</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onClick}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#141414] hover:text-[#6B1D2A] transition-colors cursor-pointer"
          >
            <span>Baca Selengkapnya</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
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
            'font-display text-lg font-normal',
            active ? 'text-[#F7F5F0]' : 'text-[#141414]',
          )}
        >
          {name}
        </h3>
        {count !== undefined && (
          <span
            className={cn(
              'font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums shrink-0',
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
    'block w-full text-left rounded-none border p-5 transition-colors',
    active
      ? 'border-[#141414] bg-[#141414] text-[#F7F5F0]'
      : 'border-[#D8D2C8] bg-[#FFFFFF] hover:border-[#141414]',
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
