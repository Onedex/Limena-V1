import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LIMENA_BRAND } from '../../design-system/tokens';
import { cn } from '../../lib/utils';
import { useCart } from '../CartContext';
import { LimenaMark } from '../LimenaLogo';
import { Button } from '../ui/button';

export interface NavItem {
  to: string;
  label: string;
}

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { to: '/buku', label: 'Katalog' },
  { to: '/layanan', label: 'Layanan' },
  { to: '/artikel', label: 'Jurnal' },
  { to: '/tentang-kami', label: 'Tentang' },
];

export function EditorialMasthead({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'border-b border-[#d6cfc2] bg-[#ede7dc]/70 text-[#5b5650]',
        className,
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-7 flex items-center justify-between gap-2 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.09em] sm:tracking-[0.12em]">
        <span className="text-[#7a2328] font-semibold whitespace-nowrap shrink-0">
          {LIMENA_BRAND.edition}
        </span>
        <span className="whitespace-nowrap shrink-0 text-right">
          <span className="hidden sm:inline">{LIMENA_BRAND.legalEntity}</span>
          <span className="sm:hidden">Lintas Menara Nalar</span>
          <span aria-hidden="true"> · </span>
          <span>Surabaya</span>
        </span>
      </div>
    </div>
  );
}

export function NavigationMenu({
  items = PUBLIC_NAV_ITEMS,
  className,
}: {
  items?: NavItem[];
  className?: string;
}) {
  return (
    <nav
      aria-label="Navigasi utama"
      className={cn('hidden lg:flex items-center gap-7', className)}
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `text-[14px] font-medium whitespace-nowrap shrink-0 transition-all duration-200 ${
              isActive
                ? 'text-[#6B1D2A] font-semibold'
                : 'text-[#5C5855] hover:text-[#141414]'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function MobileNavigation({
  open,
  onClose,
  items = PUBLIC_NAV_ITEMS,
}: {
  open: boolean;
  onClose: () => void;
  items?: NavItem[];
}) {
  const { isAuthenticated, dbUser, signOut } = useAuth();
  const { totalCount } = useCart();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="lg:hidden fixed inset-x-0 top-[56px] bottom-0 z-50 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Menu navigasi utama"
    >
      <button
        type="button"
        aria-label="Tutup menu navigasi"
        onClick={onClose}
        className="absolute inset-0 bg-[#141414]/45 backdrop-blur-[3px] cursor-pointer"
      />
      <div className="relative z-10 rounded-b-2xl bg-[#FFFFFF] shadow-[0_16px_40px_rgba(20,20,20,0.14)] px-4 py-4 space-y-1 max-h-[calc(100dvh-56px)] overflow-y-auto">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-[#141414] hover:bg-[#F7F5F0] min-h-[44px] flex items-center transition-all duration-200"
        >
          {item.label}
        </Link>
      ))}
      <div className="pt-2.5 mt-2 border-t border-[#E2DDD3]/70 space-y-1">
        <Link
          to="/pustaka"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[42px] flex items-center transition-all duration-200"
        >
          Limena Pustaka
        </Link>
        <Link
          to="/karya"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[42px] flex items-center transition-all duration-200"
        >
          Limena Karya
        </Link>
        <Link
          to="/kontak"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[42px] flex items-center transition-all duration-200"
        >
          Kontak redaksi
        </Link>
        <Link
          to="/keranjang"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[42px] flex items-center justify-between transition-all duration-200"
        >
          <span>Keranjang belanja</span>
          <span className="text-[13px] font-semibold tabular-nums text-[#6B1D2A]">
            {totalCount}
          </span>
        </Link>
        {isAuthenticated && dbUser?.accountType === 'WRITER' && (
          <Link
            to="/penulis"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#161514] hover:bg-[#ede7dc] min-h-[40px] flex items-center"
          >
            Portal Mitra
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'CUSTOMER' && (
          <Link
            to="/pelanggan"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#161514] hover:bg-[#ede7dc] min-h-[40px] flex items-center"
          >
            Portal Pelanggan
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'ADMIN' && (
          <Link
            to="/admin"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#161514] hover:bg-[#ede7dc] min-h-[40px] flex items-center"
          >
            Dashboard Admin
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'SUPERADMIN' && (
          <Link
            to="/superadmin"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#161514] hover:bg-[#ede7dc] min-h-[40px] flex items-center"
          >
            Console Superadmin
          </Link>
        )}
      </div>
      <div className="pt-2.5 mt-2 border-t border-[#d6cfc2] space-y-2">
        {isAuthenticated ? (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              signOut();
              onClose();
            }}
          >
            Keluar ({dbUser?.email})
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" asChild>
              <Link to="/login" onClick={onClose}>
                Masuk
              </Link>
            </Button>
            <Button variant="default" asChild>
              <Link to="/register" onClick={onClose}>
                Daftar
              </Link>
            </Button>
          </div>
        )}
      </div>
      </div>
    </div>,
    document.body,
  );
}

export function MainHeader({
  navItems = PUBLIC_NAV_ITEMS,
}: {
  navItems?: NavItem[];
}) {
  const { isAuthenticated, accountType } = useAuth();
  const { totalCount, setIsOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const accountTarget =
    accountType === 'SUPERADMIN'
      ? '/superadmin'
      : accountType === 'ADMIN'
        ? '/admin'
        : accountType === 'WRITER'
          ? '/penulis'
          : '/pelanggan';

  const accountLabel =
    accountType === 'SUPERADMIN'
      ? 'Superadmin'
      : accountType === 'ADMIN'
        ? 'Admin'
        : accountType === 'WRITER'
          ? 'Portal Mitra'
          : 'Akun';

  return (
    <header className="sticky top-0 z-40 border-b border-[#141414]/[0.06] bg-[#F7F5F0]/85 backdrop-blur-md transition-colors">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Logo monogram LC + wordmark LIMENA */}
        <Link
          to="/"
          aria-label="LIMENA — Beranda"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] rounded-lg"
        >
          <LimenaMark
            mode="solid"
            size={26}
            inkColor="#141414"
            accentColor="#6B1D2A"
            title="LIMENA"
          />
          <span className="font-display text-[17px] font-medium tracking-[0.14em] text-[#141414] leading-none">
            LIMENA
          </span>
        </Link>

        {/* Zone 2: Clean single-line nav (desktop) */}
        <NavigationMenu items={navItems} />

        {/* Zone 3: Account (desktop) + Cart + Mobile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:block">
            {isAuthenticated ? (
              <Button
                variant={
                  accountType === 'ADMIN' || accountType === 'SUPERADMIN'
                    ? 'default'
                    : 'outline'
                }
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={() => navigate(accountTarget)}
              >
                {accountLabel}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
                asChild
              >
                <Link to="/login">Masuk</Link>
              </Button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={`Buka keranjang belanja (${totalCount} item)`}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.97] shadow-[0_2px_8px_rgba(20,20,20,0.12)] cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Keranjang</span>
            <span className="tabular-nums font-semibold">({totalCount})</span>
          </button>

          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-full bg-[#FFFFFF] text-[#141414] shadow-[0_1px_4px_rgba(20,20,20,0.08)] hover:bg-[#ECE8E0] transition-all duration-200 active:scale-[0.95] cursor-pointer"
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        items={navItems}
      />
    </header>
  );
}

export function MainFooter() {
  const { isAuthenticated, signOut } = useAuth();

  return (
    <footer className="bg-[#141414] text-[#F7F5F0] mt-14 lg:mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-8 space-y-10 sm:space-y-12">
        {/* 1. Kartu Ajakan Editorial (Top Banner di dalam Footer) */}
        <div className="relative overflow-hidden rounded-2xl bg-[#6B1D2A] bg-gradient-to-br from-[#6B1D2A] via-[#5A1723] to-[#3B1018] p-6 sm:p-9 lg:p-10 shadow-[0_14px_36px_rgba(0,0,0,0.28)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-[#F7F5F0]/10 blur-3xl"
          />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-2xl sm:text-[1.85rem] font-medium leading-tight text-[#F7F5F0]">
                Siap menerbitkan buku Anda?
              </h2>
              <p className="text-sm sm:text-[15px] text-[#F7F5F0]/80 leading-relaxed">
                Mulai perjalanan terbit Anda bersama Limena Karya melalui paket Narasi, Aksara, Terbit, Maestro, atau jasa Ghostwriting.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                size="default"
                className="bg-[#F7F5F0] text-[#141414] hover:bg-[#FFFFFF] font-semibold px-6"
                asChild
              >
                <Link to="/layanan">Lihat Paket Layanan</Link>
              </Button>
              <Button
                variant="outline"
                size="default"
                className="bg-transparent border-[#F7F5F0]/40 text-[#F7F5F0] hover:bg-[#F7F5F0]/12 hover:text-[#F7F5F0] hover:border-[#F7F5F0]/70 px-6"
                asChild
              >
                <Link to="/buku">Jelajahi Katalog</Link>
              </Button>
            </div>
          </div>
        </div>

        {/* 2 & 3. Brand Lockup + Grid 2 Kolom Mobile / 4 Kolom Desktop */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-8">
          <div className="col-span-2 md:col-span-1 space-y-3.5">
            <Link
              to="/"
              aria-label="LIMENA — Beranda"
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7F5F0]/50 rounded-lg"
            >
              <LimenaMark
                mode="solid"
                size={26}
                inkColor="#F7F5F0"
                accentColor="#F7F5F0"
                title="LIMENA"
              />
              <span className="font-display text-[17px] font-medium tracking-[0.14em] text-[#F7F5F0] leading-none">
                LIMENA
              </span>
            </Link>
            <p className="text-[13px] sm:text-sm text-neutral-400 leading-relaxed max-w-xs">
              Penerbit buku terpadu milik {LIMENA_BRAND.legalEntity}, menaungi Limena Pustaka dan Limena Karya.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <p className="text-xs font-semibold tracking-[0.04em] text-neutral-400">
              Jelajahi
            </p>
            <ul className="space-y-2.5 text-[#F7F5F0]/85">
              <li>
                <Link to="/buku" className="hover:text-[#F7F5F0] transition-colors">
                  Katalog Buku
                </Link>
              </li>
              <li>
                <Link to="/layanan" className="hover:text-[#F7F5F0] transition-colors">
                  Layanan Penerbitan
                </Link>
              </li>
              <li>
                <Link to="/artikel" className="hover:text-[#F7F5F0] transition-colors">
                  Artikel &amp; Esai
                </Link>
              </li>
              <li>
                <Link to="/tentang-kami" className="hover:text-[#F7F5F0] transition-colors">
                  Tentang Kami
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <p className="text-xs font-semibold tracking-[0.04em] text-neutral-400">
              Imprint &amp; Portal
            </p>
            <ul className="space-y-2.5 text-[#F7F5F0]/85">
              <li>
                <Link to="/pustaka" className="hover:text-[#F7F5F0] transition-colors">
                  Limena Pustaka
                </Link>
              </li>
              <li>
                <Link to="/karya" className="hover:text-[#F7F5F0] transition-colors">
                  Limena Karya
                </Link>
              </li>
              <li>
                <Link to="/portal/penulis" className="hover:text-[#F7F5F0] transition-colors">
                  Portal Mitra
                </Link>
              </li>
              <li>
                <Link to="/pelanggan" className="hover:text-[#F7F5F0] transition-colors">
                  Portal Pelanggan
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#F7F5F0] transition-colors">
                  Dashboard Redaksi
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-2 md:col-span-1 space-y-3 text-sm">
            <p className="text-xs font-semibold tracking-[0.04em] text-neutral-400">
              Akun &amp; Bantuan
            </p>
            <ul className="space-y-2.5 text-[#F7F5F0]/85">
              <li>
                <Link to="/kontak" className="hover:text-[#F7F5F0] transition-colors">
                  Hubungi Kami
                </Link>
              </li>
              <li>
                <Link to="/keranjang" className="hover:text-[#F7F5F0] transition-colors">
                  Keranjang Belanja
                </Link>
              </li>
              {!isAuthenticated ? (
                <li className="flex items-center gap-1.5 flex-wrap">
                  <Link to="/login" className="hover:text-[#F7F5F0] transition-colors">
                    Masuk
                  </Link>
                  <span aria-hidden="true" className="text-neutral-500">
                    /
                  </span>
                  <Link to="/register" className="hover:text-[#F7F5F0] transition-colors">
                    Daftar Akun
                  </Link>
                </li>
              ) : (
                <li>
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="text-left text-[#F7F5F0]/85 hover:text-[#F7F5F0] cursor-pointer transition-colors"
                  >
                    Keluar dari Sesi
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* 5. Bottom Bar Copyright yang Bersih */}
        <div className="border-t border-white/10 pt-5 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-neutral-400">
          <span>&copy; 2026 {LIMENA_BRAND.legalEntity}</span>
          <span>Surabaya, Indonesia</span>
        </div>
      </div>
    </footer>
  );
}
