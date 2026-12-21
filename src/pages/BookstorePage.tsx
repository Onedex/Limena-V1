import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, RotateCcw } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { CANONICAL_CATEGORY_NAMES } from '../lib/catalogConstants';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { Pagination, SearchBar } from '../components/ds/SearchAndFilters';
import { BookCard, type BookCardData } from '../components/ds/CatalogCards';

interface BookItem extends BookCardData {
  subtitle: string | null;
  isbn: string | null;
  pages: number;
  dimensions?: string | null;
  publishYear: number;
  synopsis: string;
  salesCount?: number;
}

interface BooksCatalogResponse {
  books: BookItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  filtersMeta: {
    categories: string[];
    years: number[];
    formats: string[];
  };
}

function dedupeBooks(items: BookItem[]): BookItem[] {
  const seenIds = new Set<number>();
  const seenKeys = new Set<string>();
  const result: BookItem[] = [];
  for (const book of items) {
    const key = (book.slug || book.title).trim().toLowerCase();
    if (seenIds.has(book.id) || seenKeys.has(key)) continue;
    seenIds.add(book.id);
    seenKeys.add(key);
    result.push(book);
  }
  return result;
}

const IMPRINT_CHIPS = [
  { id: 'ALL', label: 'Semua' },
  { id: 'PUSTAKA', label: 'Limena Pustaka' },
  { id: 'KARYA', label: 'Limena Karya' },
] as const;

export function BookstorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [imprint, setImprint] = useState<string>(
    searchParams.get('imprint') || 'ALL',
  );
  const [category, setCategory] = useState<string>(
    searchParams.get('category') || 'ALL',
  );
  const [sortBy, setSortBy] = useState<string>(
    searchParams.get('sort') || 'newest',
  );
  const [queryText, setQueryText] = useState<string>(
    searchParams.get('q') || '',
  );
  const [page, setPage] = useState<number>(1);

  const { addItem } = useCart();

  // Sync state when URL query changes from navigation links
  useEffect(() => {
    const nextImprint = searchParams.get('imprint') || 'ALL';
    const nextCategory = searchParams.get('category') || 'ALL';
    const nextSort = searchParams.get('sort') || 'newest';
    const nextQ = searchParams.get('q') || '';
    if (nextImprint !== imprint) setImprint(nextImprint);
    if (nextCategory !== category) setCategory(nextCategory);
    if (nextSort !== sortBy) setSortBy(nextSort);
    if (nextQ !== queryText) setQueryText(nextQ);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const { data, isLoading, isError, error, refetch } =
    useQuery<BooksCatalogResponse>({
      queryKey: ['bookstore-books', imprint, category, sortBy, queryText, page],
      queryFn: async () => {
        const params = new URLSearchParams();
        if (imprint !== 'ALL') params.set('imprint', imprint);
        if (category !== 'ALL') params.set('category', category);
        if (sortBy) params.set('sort', sortBy);
        if (queryText.trim()) params.set('q', queryText.trim());
        params.set('page', String(page));
        params.set('limit', '12');

        const res = await fetch(`/api/books?${params.toString()}`);
        if (!res.ok) throw new Error('Gagal memuat katalog buku.');
        return res.json();
      },
    });

  const uniqueBooks = useMemo(
    () => dedupeBooks(data?.books ?? []),
    [data?.books],
  );

  const categories = useMemo(
    () =>
      data?.filtersMeta?.categories?.length
        ? data.filtersMeta.categories
        : CANONICAL_CATEGORY_NAMES,
    [data],
  );

  const hasActiveFilter =
    imprint !== 'ALL' ||
    category !== 'ALL' ||
    sortBy !== 'newest' ||
    queryText.trim().length > 0;

  const updateUrlParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'ALL' || (key === 'sort' && value === 'newest')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const resetAllFilters = () => {
    setImprint('ALL');
    setCategory('ALL');
    setSortBy('newest');
    setQueryText('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const handleAddToCart = (book: BookCardData) => {
    addItem({
      bookId: book.id,
      slug: book.slug,
      title: book.title,
      authorName: book.authorName,
      imprint: book.imprint,
      priceIdr: book.priceIdr,
      coverUrl: book.coverUrl ?? null,
      maxStock: book.stock,
    });
  };

  return (
    <div className="bg-[#F7F5F0] min-h-[70vh]">
      <SeoHead
        title="Katalog Buku LIMENA — Limena Pustaka & Limena Karya"
        description="Jelajahi katalog resmi buku terbitan PT Lintas Menara Nalar berdasarkan judul, penulis, imprint, kategori, atau harga."
        canonicalPath="/buku"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-5 sm:space-y-7">
        {/* Compact Header */}
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#141414] leading-tight tracking-[-0.02em]">
            Katalog buku
          </h1>
          <p className="text-sm sm:text-[15px] text-[#5C5855] max-w-xl">
            Temukan buku kurasi Limena Pustaka dan terbitan mitra Limena Karya.
          </p>
        </div>

        {/* Modern Search + Compact Sort + Horizontal Scroll Filter Chips */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <SearchBar
              value={queryText}
              onChange={(val) => {
                setQueryText(val);
                setPage(1);
              }}
              placeholder="Cari judul buku, penulis, atau ISBN..."
              ariaLabel="Cari judul buku, penulis, atau ISBN"
              className="flex-1"
            />

            <div className="relative shrink-0 sm:w-48">
              <ArrowUpDown
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C5855]"
              />
              <select
                id="sort-books"
                aria-label="Urutkan buku"
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value;
                  setSortBy(next);
                  updateUrlParam('sort', next);
                }}
                className="h-11 w-full appearance-none rounded-full border border-black/5 bg-[#FFFFFF] pl-9 pr-8 text-[13px] font-medium text-[#141414] shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A]/25 cursor-pointer"
              >
                <option value="newest">Urutkan: Terbaru</option>
                <option value="popular">Urutkan: Terlaris</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] text-[#5C5855]"
              >
                ▾
              </span>
            </div>
          </div>

          {/* Horizontal scrollable chip bar: Imprint + Categories */}
          <div
            role="region"
            aria-label="Filter imprint dan kategori buku"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-1"
          >
            {IMPRINT_CHIPS.map((chip) => {
              const isActive = imprint === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setImprint(chip.id);
                    updateUrlParam('imprint', chip.id);
                  }}
                  className={`h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                    isActive
                      ? chip.id === 'KARYA'
                        ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-sm'
                        : 'bg-[#141414] text-[#F7F5F0] shadow-sm'
                      : 'bg-[#FFFFFF] text-[#141414] border border-black/5 shadow-[0_1px_4px_rgba(20,20,20,0.04)] hover:bg-[#ECE8E0]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="h-5 w-px bg-[#141414]/15 shrink-0 mx-0.5"
            />

            {categories.map((cat) => {
              const isActive = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    const next = isActive ? 'ALL' : cat;
                    setCategory(next);
                    updateUrlParam('category', next);
                  }}
                  className={`h-9 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                    isActive
                      ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-sm'
                      : 'bg-[#FFFFFF] text-[#5C5855] border border-black/5 shadow-[0_1px_4px_rgba(20,20,20,0.04)] hover:text-[#141414] hover:bg-[#ECE8E0]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[12px] font-semibold text-[#6B1D2A] hover:bg-[#6B1D2A]/10 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        {isLoading && <LoadingState label="Memuat katalog buku..." rows={4} />}
        {isError && (
          <ErrorState
            message={
              error instanceof Error ? error.message : 'Gagal memuat katalog.'
            }
            onRetry={() => refetch()}
          />
        )}

        {data && uniqueBooks.length === 0 && (
          <EmptyState
            title="Buku tidak ditemukan"
            description="Tidak ada judul yang cocok dengan pencarian atau filter saat ini."
            actionLabel="Reset filter"
            onAction={resetAllFilters}
          />
        )}

        {data && uniqueBooks.length > 0 && (
          <div className="space-y-6">
            <p className="text-[13px] text-[#5C5855] tabular-nums">
              Menampilkan{' '}
              <strong className="font-semibold text-[#141414]">
                {uniqueBooks.length}
              </strong>{' '}
              dari{' '}
              <strong className="font-semibold text-[#141414]">
                {data.total}
              </strong>{' '}
              judul buku
            </p>

            {/* Grid Toko Buku Online Modern: 2 kolom mobile, 3 tablet, 4 desktop */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-5 items-stretch">
              {uniqueBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>

            {data.totalPages > 1 && (
              <Pagination
                currentPage={data.page}
                totalPages={data.totalPages}
                totalItems={data.total}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
