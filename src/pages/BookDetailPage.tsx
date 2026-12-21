import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ExternalLink,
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
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
        <LoadingState label="Memuat detail terbitan..." rows={5} />
      </div>
    );
  }

  if (isError || !data?.book) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <Link
          to="/buku"
          className="inline-flex items-center gap-2 text-sm text-[#5C5855] hover:text-[#141414]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog Buku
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
        ? 'Hardcover Koleksi'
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
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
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

      <Link
        to="/buku"
        className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5855] hover:text-[#141414] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Katalog Buku LIMENA
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left Plate: Book Cover */}
        <div className="lg:col-span-5 space-y-4">
          <div className="border border-[#D8D2C8] bg-[#E8E3DA]/45 p-6 sm:p-8">
            <BookCover
              coverUrl={book.coverUrl}
              title={book.title}
              authorName={book.authorName}
              imprint={book.imprint}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setPreviewOpen(true)}
          >
            <BookOpen className="h-4 w-4" />
            Baca Pratinjau Buku (Bab 1 &amp; Daftar Isi)
          </Button>
        </div>

        {/* Right Plate: Bibliographic & Purchase Details */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3 pb-6 border-b border-[#141414]">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em]">
              <span
                className={
                  book.imprint === 'KARYA'
                    ? 'text-[#5C5855]'
                    : 'text-[#6B1D2A]'
                }
              >
                {book.imprint === 'KARYA'
                  ? 'Limena Karya'
                  : 'Limena Pustaka'}
              </span>
              <span aria-hidden="true" className="text-[#D8D2C8]">
                ·
              </span>
              <Link
                to={`/buku?category=${encodeURIComponent(book.category)}`}
                className="text-[#5C5855] hover:text-[#141414]"
              >
                {book.category}
              </Link>
            </div>

            <h1 className="type-page-title leading-tight">{book.title}</h1>
            {book.subtitle && (
              <p className="font-editorial italic text-lg text-[#5C5855]">
                {book.subtitle}
              </p>
            )}
            <p className="text-sm text-[#5C5855] pt-1">
              Penulis:{' '}
              <Link
                to={`/penulis/${author.slug}`}
                className="font-medium text-[#141414] underline underline-offset-4 decoration-[#6B1D2A] hover:text-[#6B1D2A]"
              >
                {book.authorName}
              </Link>
            </p>
          </div>

          {/* Format Picker + Purchase Module */}
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
            {formats.length > 0 && (
              <div className="space-y-2.5">
                <p className="type-tech-label">Pilih Format Edisi</p>
                <div className="flex flex-wrap gap-2">
                  {formats.map((fmt) => (
                    <button
                      key={fmt.formatType}
                      type="button"
                      onClick={() => setSelectedFormatType(fmt.formatType)}
                      className={`border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        (activeFormat?.formatType ?? '') === fmt.formatType
                          ? 'border-[#141414] bg-[#141414] text-[#F7F5F0]'
                          : 'border-[#D8D2C8] bg-[#FFFFFF] text-[#141414] hover:border-[#141414]'
                      }`}
                    >
                      {formatLabel(fmt.formatType)} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatIdr(fmt.priceIdr)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-baseline justify-between gap-4 pt-4 border-t border-[#D8D2C8]">
              <div>
                <p className="type-tech-label">Harga Resmi</p>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#141414] tabular-nums mt-1">
                  {formatIdr(activePrice)}
                </p>
              </div>
              <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#5C5855] tabular-nums">
                Tersedia {book.stock} eks
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center border border-[#141414] bg-[#FFFFFF]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="h-11 w-11 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] cursor-pointer transition-colors"
                  aria-label="Kurangi jumlah"
                >
                  -
                </button>
                <span className="w-10 text-center font-mono text-sm font-medium tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQty((q) => Math.min(Math.max(1, book.stock), q + 1))
                  }
                  className="h-11 w-11 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] cursor-pointer transition-colors"
                  aria-label="Tambah jumlah"
                >
                  +
                </button>
              </div>

              <Button
                variant="default"
                size="lg"
                disabled={book.stock <= 0}
                onClick={() => handleAdd(false)}
              >
                <ShoppingBag className="h-4 w-4" />
                {book.stock > 0 ? 'Tambah ke Keranjang' : 'Stok Habis'}
              </Button>

              <Button
                variant="outline"
                size="lg"
                disabled={book.stock <= 0}
                onClick={() => handleAdd(true)}
              >
                Beli Sekarang
              </Button>
            </div>

            {externalListings.length > 0 && (
              <div className="pt-4 border-t border-[#D8D2C8] space-y-2.5">
                <p className="type-tech-label">Kanal Penjualan Eksternal</p>
                <div className="flex flex-wrap gap-2">
                  {externalListings.map((listing) => (
                    <a
                      key={listing.id}
                      href={listing.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 border border-[#D8D2C8] bg-[#F7F5F0] px-3.5 py-2 text-xs font-medium text-[#141414] hover:border-[#6B1D2A] hover:text-[#6B1D2A] transition-colors"
                    >
                      <span>Beli di {listing.channelName}</span>
                      {listing.channelPriceIdr != null && (
                        <span className="font-mono text-[11px] text-[#5C5855] tabular-nums">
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

          {/* Complete Bibliographic Metadata */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 py-6 border-y border-[#D8D2C8] text-sm">
            <div>
              <dt className="type-tech-label">ISBN</dt>
              <dd className="font-mono text-xs text-[#141414] mt-1">
                {activeIsbn || 'Dalam proses'}
              </dd>
            </div>
            <div>
              <dt className="type-tech-label">Tahun Terbit</dt>
              <dd className="font-mono text-xs text-[#141414] mt-1 tabular-nums">
                {book.publishYear}
              </dd>
            </div>
            <div>
              <dt className="type-tech-label">Jumlah Halaman</dt>
              <dd className="font-mono text-xs text-[#141414] mt-1 tabular-nums">
                {book.pages} halaman
              </dd>
            </div>
            <div>
              <dt className="type-tech-label">Dimensi</dt>
              <dd className="font-mono text-xs text-[#141414] mt-1">
                {activeDimensions}
              </dd>
            </div>
            <div>
              <dt className="type-tech-label">Format</dt>
              <dd className="text-xs font-medium text-[#141414] mt-1">
                {activeFormat ? formatLabel(activeFormat.formatType) : 'Paperback'}
              </dd>
            </div>
            <div>
              <dt className="type-tech-label">Penerbit</dt>
              <dd className="text-xs font-medium text-[#141414] mt-1">
                {LIMENA_BRAND.legalEntity}
              </dd>
            </div>
          </dl>

          {/* Synopsis */}
          <div className="space-y-3">
            <h2 className="type-subheading">Deskripsi &amp; Sinopsis</h2>
            <p className="font-editorial text-base text-[#141414]/85 leading-relaxed max-w-prose">
              {book.synopsis}
            </p>
          </div>

          {/* Table of Contents */}
          {book.tableOfContents && (
            <div className="space-y-3 pt-6 border-t border-[#D8D2C8]">
              <h2 className="type-subheading">Daftar Isi</h2>
              <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 font-editorial text-sm text-[#141414]/85 whitespace-pre-line leading-loose">
                {book.tableOfContents}
              </div>
            </div>
          )}

          {/* Author Profile Box */}
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="h-11 w-11 border border-[#141414] bg-[#141414] text-[#F7F5F0] font-editorial text-lg flex items-center justify-center shrink-0">
                  {author.penName
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0]?.toUpperCase())
                    .join('')}
                </div>
                <div>
                  <p className="type-tech-label inline-flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-[#6B1D2A]" />
                    Profil Penulis
                  </p>
                  <h3 className="font-editorial text-xl font-normal text-[#141414]">
                    {author.penName}
                  </h3>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to={`/penulis/${author.slug}`}>
                  Lihat Profil
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
            {author.affiliation && (
              <p className="font-mono text-[11px] text-[#5C5855]">
                {author.affiliation}
              </p>
            )}
            {author.biography && (
              <p className="font-editorial text-sm text-[#5C5855] leading-relaxed">
                {author.biography}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Related Books */}
      {relatedBooks.length > 0 && (
        <section className="pt-12 border-t border-[#141414] space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="type-eyebrow">Katalog Terkait</p>
              <h2 className="type-section-heading">Terbitan Terkait Lainnya</h2>
            </div>
            <Link
              to={`/buku?category=${encodeURIComponent(book.category)}`}
              className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#141414] underline underline-offset-4 decoration-[#6B1D2A] hover:text-[#6B1D2A]"
            >
              Jelajahi Kategori Ini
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

      {/* Book Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl font-normal text-[#141414]">
              Pratinjau Buku: {book.title}
            </DialogTitle>
            <DialogDescription>
              Kutipan pembuka resmi terbitan{' '}
              {book.imprint === 'KARYA' ? 'Limena Karya' : 'Limena Pustaka'} ·
              Oleh {book.authorName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            {book.tableOfContents && (
              <div className="border border-[#D8D2C8] bg-[#F7F5F0] p-5">
                <p className="type-tech-label mb-2">Struktur Daftar Isi</p>
                <p className="font-editorial text-sm text-[#141414]/85 whitespace-pre-line leading-relaxed">
                  {book.tableOfContents}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <p className="type-eyebrow">Cuplikan Bab Pembuka</p>
              <div className="font-editorial text-base text-[#141414] whitespace-pre-line leading-relaxed">
                {book.previewExcerpt || book.synopsis}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#D8D2C8]">
              <Button variant="outline" onClick={() => setPreviewOpen(false)}>
                Tutup Pratinjau
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
