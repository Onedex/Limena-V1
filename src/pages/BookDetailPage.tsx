import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ExternalLink,
  Minus,
  Plus,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { BookCover } from '../components/BookCover';
import { ErrorState, LoadingState } from '../components/StateViews';
import { formatIdr } from '../lib/domain';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { buildBookJsonLd } from '../lib/seo';
import { LIMENA_BRAND } from '../design-system/tokens';
import { BookGrid, type BookCardData } from '../components/ds/CatalogCards';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

interface BookFormatOption {
  formatType: string;
  isbn: string | null;
  priceIdr: number;
  weightGrams: number | null;
  dimensions: string | null;
  isAvailable: boolean;
}

interface BookDetail {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  imprint: string;
  authorName: string;
  authorSlug: string;
  category: string;
  isbn: string | null;
  priceIdr: number;
  stock: number;
  pages: number;
  dimensions: string | null;
  publishYear: number;
  coverUrl: string | null;
  synopsis: string;
  tableOfContents: string | null;
  previewExcerpt: string | null;
}

interface BookDetailResponse {
  book: BookDetail;
  formats: BookFormatOption[];
  author: {
    slug: string;
    penName: string;
    affiliation: string | null;
    expertise: string | null;
    biography: string | null;
    avatarUrl: string | null;
  };
  relatedBooks: BookCardData[];
  externalListings?: Array<{
    id: string;
    channelCode: string;
    channelName: string;
    channelType: string;
    externalUrl: string;
    channelPriceIdr: number | null;
  }>;
}

export function BookDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [selectedFormatType, setSelectedFormatType] = useState<string>('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const { addItem } = useCart();

  const { data, isLoading, isError, error, refetch } =
    useQuery<BookDetailResponse>({
      queryKey: ['book-detail', slug],
      queryFn: async () => {
        const res = await fetch(`/api/books/${slug}`);
        if (!res.ok) throw new Error('Buku tidak ditemukan dalam katalog.');
        return res.json();
      },
      enabled: Boolean(slug),
    });

  useEffect(() => {
    if (data?.formats?.length) {
      setSelectedFormatType(data.formats[0].formatType);
    }
  }, [data]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
        <LoadingState label="Memuat detail buku..." rows={5} />
      </div>
    );
  }

  if (isError || !data?.book) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <Link
          to="/buku"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5C5855] hover:text-[#141414]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke katalog buku
        </Link>
        <ErrorState
          message={
            error instanceof Error ? error.message : 'Buku tidak tersedia.'
          }
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { book, formats, author, relatedBooks, externalListings = [] } = data;
  const isKarya = book.imprint === 'KARYA';
  const activeFormat =
    formats.find((f) => f.formatType === selectedFormatType) ?? formats[0];
  const activePrice = activeFormat?.priceIdr ?? book.priceIdr;
  const activeIsbn = activeFormat?.isbn ?? book.isbn;
  const activeDimensions =
    activeFormat?.dimensions ?? book.dimensions ?? '14 x 21 cm';

  const formatLabel = (fmt: string) =>
    fmt === 'PAPERBACK'
      ? 'Paperback (Softcover)'
      : fmt === 'HARDCOVER'
        ? 'Hardcover koleksi'
        : fmt;

  const handleAdd = (goToCheckout: boolean) => {
    addItem(
      {
        bookId: book.id,
        slug: book.slug,
        title: activeFormat
          ? `${book.title} (${activeFormat.formatType})`
          : book.title,
        authorName: book.authorName,
        imprint: book.imprint,
        priceIdr: activePrice,
        coverUrl: book.coverUrl,
        maxStock: book.stock,
      },
      qty,
    );
    if (goToCheckout) {
      navigate('/checkout');
    }
  };

  return (
    <div className="bg-[#F7F5F0]">
      <SeoHead
        title={`${book.title} — ${book.authorName}`}
        description={book.synopsis}
        canonicalPath={`/buku/${book.slug}`}
        ogType="book"
        jsonLd={buildBookJsonLd(window.location.origin, {
          ...book,
          priceIdr: activePrice,
          isbn: activeIsbn,
        })}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10 sm:space-y-14">
        <Link
          to="/buku"
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#5C5855] hover:text-[#141414] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke katalog buku
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-start">
          {/* Left: Portrait 2:3 Book Cover */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-[#FFFFFF] border border-black/5 shadow-sm p-5 sm:p-7">
              <div className="mx-auto max-w-[300px] sm:max-w-[340px] rounded-xl overflow-hidden shadow-[0_14px_36px_rgba(20,20,20,0.16)]">
                <BookCover
                  coverUrl={book.coverUrl}
                  title={book.title}
                  authorName={book.authorName}
                  imprint={book.imprint}
                  aspect="portrait"
                  showTitleOnFallback
                />
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="default"
              className="w-full h-11 rounded-full"
              onClick={() => setPreviewOpen(true)}
            >
              <BookOpen className="h-4 w-4" />
              Baca pratinjau buku
            </Button>
          </div>

          {/* Right: Complete Bibliographic & Purchase Module */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isKarya
                      ? 'bg-[#6B1D2A]/10 text-[#6B1D2A]'
                      : 'bg-[#141414] text-[#F7F5F0]'
                  }`}
                >
                  {isKarya ? 'Limena Karya' : 'Limena Pustaka'}
                </span>
                <Link
                  to={`/buku?category=${encodeURIComponent(book.category)}`}
                  className="rounded-full bg-[#FFFFFF] border border-black/5 px-3 py-1 text-xs font-medium text-[#5C5855] hover:text-[#141414] transition-colors"
                >
                  {book.category}
                </Link>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-medium text-[#141414] leading-tight tracking-[-0.02em]">
                {book.title}
              </h1>

              {book.subtitle && (
                <p className="font-display italic text-base sm:text-lg text-[#5C5855]">
                  {book.subtitle}
                </p>
              )}

              <p className="text-sm text-[#5C5855]">
                Oleh{' '}
                <Link
                  to={`/penulis/${author.slug}`}
                  className="font-semibold text-[#141414] hover:text-[#6B1D2A] underline underline-offset-4 decoration-[#6B1D2A]/40 transition-colors"
                >
                  {book.authorName}
                </Link>
              </p>
            </div>

            {/* Modern Purchase Card */}
            <div className="rounded-2xl bg-[#FFFFFF] border border-black/5 shadow-sm p-5 sm:p-6 space-y-5">
              {formats.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#5C5855]">
                    Pilih format edisi
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {formats.map((fmt) => {
                      const active =
                        (activeFormat?.formatType ?? '') === fmt.formatType;
                      return (
                        <button
                          key={fmt.formatType}
                          type="button"
                          onClick={() => setSelectedFormatType(fmt.formatType)}
                          className={`rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                            active
                              ? 'bg-[#141414] text-[#F7F5F0] shadow-sm'
                              : 'bg-[#F7F5F0] text-[#141414] hover:bg-[#ECE8E0]'
                          }`}
                        >
                          {formatLabel(fmt.formatType)} ·{' '}
                          <span className="tabular-nums">
                            {formatIdr(fmt.priceIdr)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-baseline justify-between gap-3 pt-4 border-t border-[#E2DDD3]/70">
                <div>
                  <p className="text-xs text-[#5C5855]">Harga resmi</p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#141414] tabular-nums mt-0.5">
                    {formatIdr(activePrice)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${
                    book.stock > 0
                      ? 'bg-[#1E563F]/10 text-[#1E563F]'
                      : 'bg-[#6B1D2A]/10 text-[#6B1D2A]'
                  }`}
                >
                  {book.stock > 0 ? `Tersedia ${book.stock} eks` : 'Stok habis'}
                </span>
              </div>

              {/* Mobile-first large action buttons */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center rounded-full bg-[#F7F5F0] p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="h-10 w-10 rounded-full flex items-center justify-center text-[#141414] hover:bg-[#ECE8E0] cursor-pointer transition-colors"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQty((q) => Math.min(Math.max(1, book.stock), q + 1))
                      }
                      className="h-10 w-10 rounded-full flex items-center justify-center text-[#141414] hover:bg-[#ECE8E0] cursor-pointer transition-colors"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <Button
                    size="lg"
                    disabled={book.stock <= 0}
                    onClick={() => handleAdd(false)}
                    className="flex-1 h-12 rounded-full bg-[#6B1D2A] text-[#FFFFFF] hover:bg-[#4A121C] text-sm font-semibold shadow-sm"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {book.stock > 0 ? 'Tambah ke Keranjang' : 'Stok Habis'}
                  </Button>
                </div>

                <Button
                  variant="outline"
                  size="lg"
                  disabled={book.stock <= 0}
                  onClick={() => handleAdd(true)}
                  className="w-full h-11 rounded-full"
                >
                  Beli sekarang
                </Button>
              </div>

              {externalListings.length > 0 && (
                <div className="pt-4 border-t border-[#E2DDD3]/70 space-y-2.5">
                  <p className="text-xs font-semibold text-[#5C5855]">
                    Tersedia juga di
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {externalListings.map((listing) => (
                      <a
                        key={listing.id}
                        href={listing.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-medium text-[#141414] hover:bg-[#ECE8E0] hover:text-[#6B1D2A] transition-colors"
                      >
                        <span>{listing.channelName}</span>
                        {listing.channelPriceIdr != null && (
                          <span className="text-[#5C5855] tabular-nums">
                            {formatIdr(listing.channelPriceIdr)}
                          </span>
                        )}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Book Specifications */}
            <div className="rounded-2xl bg-[#FFFFFF] border border-black/5 shadow-sm p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-medium text-[#141414]">
                Spesifikasi buku
              </h2>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs text-[#5C5855]">ISBN</dt>
                  <dd className="font-medium text-[#141414] mt-0.5 tabular-nums">
                    {activeIsbn || 'Dalam proses'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5C5855]">Tahun terbit</dt>
                  <dd className="font-medium text-[#141414] mt-0.5 tabular-nums">
                    {book.publishYear}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5C5855]">Jumlah halaman</dt>
                  <dd className="font-medium text-[#141414] mt-0.5 tabular-nums">
                    {book.pages} halaman
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5C5855]">Dimensi</dt>
                  <dd className="font-medium text-[#141414] mt-0.5">
                    {activeDimensions}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5C5855]">Format</dt>
                  <dd className="font-medium text-[#141414] mt-0.5">
                    {activeFormat ? formatLabel(activeFormat.formatType) : 'Paperback'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5C5855]">Penerbit</dt>
                  <dd className="font-medium text-[#141414] mt-0.5">
                    {LIMENA_BRAND.legalEntity}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Synopsis */}
            <div className="space-y-2.5">
              <h2 className="font-display text-xl font-medium text-[#141414]">
                Sinopsis
              </h2>
              <p className="text-[15px] text-[#141414]/85 leading-relaxed max-w-prose">
                {book.synopsis}
              </p>
            </div>

            {/* Table of Contents */}
            {book.tableOfContents && (
              <div className="rounded-2xl bg-[#FFFFFF] border border-black/5 shadow-sm p-5 sm:p-6 space-y-2.5">
                <h2 className="font-display text-lg font-medium text-[#141414]">
                  Daftar isi
                </h2>
                <div className="text-sm text-[#141414]/85 whitespace-pre-line leading-loose">
                  {book.tableOfContents}
                </div>
              </div>
            )}

            {/* Author Profile Card */}
            <div className="rounded-2xl bg-[#FFFFFF] border border-black/5 shadow-sm p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="h-11 w-11 rounded-full bg-[#141414] text-[#F7F5F0] font-display text-base font-medium flex items-center justify-center shrink-0">
                    {author.penName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((n) => n[0]?.toUpperCase())
                      .join('')}
                  </div>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B1D2A]">
                      <UserCheck className="h-3.5 w-3.5" />
                      Profil penulis
                    </p>
                    <h3 className="font-display text-lg font-medium text-[#141414]">
                      {author.penName}
                    </h3>
                  </div>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/penulis/${author.slug}`}>
                    Lihat profil
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
              {author.affiliation && (
                <p className="text-xs font-medium text-[#5C5855]">
                  {author.affiliation}
                </p>
              )}
              {author.biography && (
                <p className="text-sm text-[#5C5855] leading-relaxed">
                  {author.biography}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Related Books */}
        {relatedBooks.length > 0 && (
          <section className="pt-8 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-2xl font-medium text-[#141414]">
                Buku terkait lainnya
              </h2>
              <Link
                to={`/buku?category=${encodeURIComponent(book.category)}`}
                className="text-[13px] font-semibold text-[#6B1D2A] hover:text-[#141414] transition-colors"
              >
                Jelajahi kategori →
              </Link>
            </div>
            <BookGrid
              books={relatedBooks}
              columns={4}
              onAddToCart={(b) =>
                addItem({
                  bookId: b.id,
                  slug: b.slug,
                  title: b.title,
                  authorName: b.authorName,
                  imprint: b.imprint,
                  priceIdr: b.priceIdr,
                  coverUrl: b.coverUrl ?? null,
                  maxStock: b.stock,
                })
              }
            />
          </section>
        )}
      </div>

      {/* Book Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-medium text-[#141414]">
              Pratinjau: {book.title}
            </DialogTitle>
            <DialogDescription>
              Kutipan pembuka resmi terbitan{' '}
              {isKarya ? 'Limena Karya' : 'Limena Pustaka'} · Oleh{' '}
              {book.authorName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            {book.tableOfContents && (
              <div className="rounded-xl bg-[#F7F5F0] p-5">
                <p className="text-xs font-semibold text-[#5C5855] mb-2">
                  Struktur daftar isi
                </p>
                <p className="text-sm text-[#141414]/85 whitespace-pre-line leading-relaxed">
                  {book.tableOfContents}
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#6B1D2A]">
                Cuplikan bab pembuka
              </p>
              <div className="text-[15px] text-[#141414] whitespace-pre-line leading-relaxed">
                {book.previewExcerpt || book.synopsis}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#E2DDD3]">
              <Button variant="outline" onClick={() => setPreviewOpen(false)}>
                Tutup pratinjau
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
