import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../components/CartContext';
import { BookCover } from '../components/BookCover';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/StateViews';
import { formatIdr } from '../lib/domain';
import { SeoHead } from '../components/SeoHead';

export function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, subtotalIdr, totalCount } =
    useCart();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SeoHead
        title="Keranjang Belanja — Toko Buku LIMENA"
        description="Tinjau buku pilihan Anda sebelum melanjutkan ke proses pemesanan dan penerbitan invoice resmi PT Lintas Menara Nalar."
        canonicalPath="/keranjang"
      />

      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#141414]">
        <div className="space-y-1.5">
          <p className="type-eyebrow">Toko Buku Resmi LIMENA</p>
          <h1 className="type-page-title">
            Keranjang Belanja{' '}
            <span className="font-mono text-2xl text-[#5C5855] tabular-nums">
              ({totalCount})
            </span>
          </h1>
        </div>
        {items.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearCart}
          >
            Kosongkan Keranjang
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Keranjang belanja Anda kosong"
          description="Jelajahi delapan kategori buku terkurasi dari Limena Pustaka dan mitra Limena Karya."
          actionLabel="Jelajahi Katalog Buku"
          onAction={() => navigate('/buku')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 border border-[#D8D2C8] bg-[#FFFFFF] divide-y divide-[#D8D2C8]">
            {items.map((item) => (
              <div
                key={item.bookId}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <Link
                    to={`/buku/${item.slug}`}
                    className="w-16 shrink-0 border border-[#D8D2C8]"
                  >
                    <BookCover
                      coverUrl={item.coverUrl}
                      title={item.title}
                      authorName={item.authorName}
                      imprint={item.imprint}
                    />
                  </Link>
                  <div className="min-w-0 space-y-1">
                    <Link
                      to={`/buku/${item.slug}`}
                      className="font-editorial text-lg font-normal text-[#141414] hover:text-[#6B1D2A] block truncate transition-colors"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-[#5C5855]">{item.authorName}</p>
                    <p className="font-mono text-xs font-semibold text-[#141414] tabular-nums">
                      {formatIdr(item.priceIdr)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="flex items-center border border-[#141414] bg-[#FFFFFF]">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.bookId, item.quantity - 1)}
                      aria-label={`Kurangi jumlah ${item.title}`}
                      className="h-9 w-9 flex items-center justify-center hover:bg-[#E8E3DA] cursor-pointer transition-colors"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-9 text-center font-mono text-xs font-medium tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.bookId, item.quantity + 1)}
                      aria-label={`Tambah jumlah ${item.title}`}
                      className="h-9 w-9 flex items-center justify-center hover:bg-[#E8E3DA] cursor-pointer transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="w-28 text-right font-mono text-sm font-semibold text-[#141414] tabular-nums">
                    {formatIdr(item.priceIdr * item.quantity)}
                  </p>

                  <button
                    type="button"
                    onClick={() => removeItem(item.bookId)}
                    aria-label={`Hapus ${item.title}`}
                    className="h-9 w-9 text-[#5C5855] hover:text-[#6B1D2A] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 border border-[#141414] bg-[#FFFFFF] p-6 space-y-5">
            <h2 className="font-editorial text-2xl font-normal text-[#141414]">
              Ringkasan Belanja
            </h2>

            <div className="space-y-3 text-sm border-y border-[#D8D2C8] py-4">
              <div className="flex justify-between text-[#5C5855]">
                <span>Total Buku</span>
                <span className="font-mono text-xs tabular-nums font-medium text-[#141414]">
                  {totalCount} eks
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#141414]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatIdr(subtotalIdr)}
                </span>
              </div>
            </div>

            <Button
              variant="default"
              size="lg"
              className="w-full"
              onClick={() => navigate('/checkout')}
            >
              <ShoppingBag className="h-4 w-4" />
              Lanjut ke Checkout
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button variant="outline" className="w-full" asChild>
              <Link to="/buku">Tambah Buku Lainnya</Link>
            </Button>
          </aside>
        </div>
      )}
    </div>
  );
}
