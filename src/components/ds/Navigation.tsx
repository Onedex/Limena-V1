import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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

export const BOOKSTORE_URL = 'https://store.limena.id';

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { to: '/layanan', label: 'Paket Penerbitan' },
  { to: '/layanan?tab=ghostwriting', label: 'Ghostwriting' },
  { to: '/artikel', label: 'Jurnal' },
  { to: '/tentang-kami', label: 'Tentang' },
  { to: '/buku', label: 'Katalog Buku' },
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
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab');

  const isNavItemActive = (to: string) => {
    if (to === '/layanan?tab=ghostwriting') {
      return location.pathname === '/layanan' && tab === 'ghostwriting';
    }
    if (to === '/layanan') {
      return (
        (location.pathname === '/layanan' && tab !== 'ghostwriting') ||
        location.pathname.startsWith('/layanan/')
      );
    }
    if (to === '/buku') {
      return location.pathname === '/buku' || location.pathname.startsWith('/buku/');
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  return (
    <nav
      aria-label="Navigasi utama"
      className={cn('hidden lg:flex items-center gap-7', className)}
    >
      {items.map((item) => {
        const isActive = isNavItemActive(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors duration-200 ${
              isActive
                ? 'text-[#6B1D2A] font-semibold'
                : 'text-[#5C5855] hover:text-[#141414]'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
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
      {items
        .filter((item) => item.to !== '/buku')
        .map((item) => (
          <Link
            key={item.to}
            to={item.to}
            onClick={onClose}
            className="rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-[#141414] hover:bg-[#F7F5F0] min-h-[44px] flex items-center transition-colors duration-200"
          >
            {item.label}
          </Link>
        ))}
      <div className="pt-2.5 mt-2 border-t border-[#E2DDD3]/70 space-y-1">
        <Link
          to="/karya"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[44px] flex items-center transition-colors duration-200"
        >
          Tentang Limena Karya
        </Link>
        <Link
          to="/pustaka"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[44px] flex items-center transition-colors duration-200"
        >
          Limena Pustaka
        </Link>
        <Link
          to="/kontak"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[44px] flex items-center transition-colors duration-200"
        >
          Kontak redaksi
        </Link>
        <Link
          to="/keranjang"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[44px] flex items-center justify-between transition-colors duration-200"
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
            className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#141414] hover:bg-[#F7F5F0] min-h-[44px] flex items-center"
          >
            Portal Mitra
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'CUSTOMER' && (
          <Link
            to="/pelanggan"
            onClick={onClose}
            className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#141414] hover:bg-[#F7F5F0] min-h-[44px] flex items-center"
          >
            Portal Pelanggan
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'ADMIN' && (
          <Link
            to="/admin"
            onClick={onClose}
            className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#141414] hover:bg-[#F7F5F0] min-h-[44px] flex items-center"
          >
            Dashboard Admin
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'SUPERADMIN' && (
          <Link
            to="/superadmin"
            onClick={onClose}
            className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#141414] hover:bg-[#F7F5F0] min-h-[44px] flex items-center"
          >
            Console Superadmin
          </Link>
        )}
        <Link
          to="/buku"
          onClick={onClose}
          className="rounded-xl px-3.5 py-2.5 text-[14px] text-[#5C5855] hover:bg-[#F7F5F0] hover:text-[#141414] min-h-[44px] flex items-center transition-colors duration-200"
        >
          Katalog Buku
        </Link>
      </div>
      <div className="pt-2.5 mt-2 border-t border-[#E2DDD3] space-y-2">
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
  const { setIsOpen } = useCart();

  return (
    <footer className="bg-[#EFEAE1] text-[#141414] border-t border-[#141414]/[0.07] mt-14 lg:mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-8 space-y-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-8">
          <div className="col-span-2 md:col-span-1 space-y-3.5">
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
            <p className="text-[14px] text-[#5C5855] leading-relaxed max-w-xs">
              Penerbitan buku resmi di bawah naungan {LIMENA_BRAND.legalEntity}, menaungi layanan Limena Karya dan kurasi Limena Pustaka.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <p className="text-[13px] font-semibold text-[#141414]">
              Layanan
            </p>
            <ul className="space-y-2.5 text-[#5C5855]">
              <li>
                <Link to="/layanan" className="hover:text-[#6B1D2A] transition-colors">
                  Paket Penerbitan
                </Link>
              </li>
              <li>
                <Link to="/layanan?tab=ghostwriting" className="hover:text-[#6B1D2A] transition-colors">
                  Ghostwriting
                </Link>
              </li>
              <li>
                <Link to="/layanan?tab=bundel" className="hover:text-[#6B1D2A] transition-colors">
                  Paket Bundel
                </Link>
              </li>
              <li>
                <Link to="/karya" className="hover:text-[#6B1D2A] transition-colors">
                  Limena Karya
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <p className="text-[13px] font-semibold text-[#141414]">
              Tentang &amp; Portal
            </p>
            <ul className="space-y-2.5 text-[#5C5855]">
              <li>
                <Link to="/tentang-kami" className="hover:text-[#6B1D2A] transition-colors">
                  Tentang Kami
                </Link>
              </li>
              <li>
                <Link to="/artikel" className="hover:text-[#6B1D2A] transition-colors">
                  Artikel &amp; Esai
                </Link>
              </li>
              <li>
                <Link to="/pustaka" className="hover:text-[#6B1D2A] transition-colors">
                  Limena Pustaka
                </Link>
              </li>
              <li>
                <Link to="/pelanggan" className="hover:text-[#6B1D2A] transition-colors">
                  Portal Pelanggan
                </Link>
              </li>
              <li>
                <Link to="/portal/penulis" className="hover:text-[#6B1D2A] transition-colors">
                  Portal Mitra
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-2 md:col-span-1 space-y-3 text-sm">
            <p className="text-[13px] font-semibold text-[#141414]">
              Bantuan &amp; Akun
            </p>
            <ul className="space-y-2.5 text-[#5C5855]">
              <li>
                <Link to="/kontak" className="hover:text-[#6B1D2A] transition-colors">
                  Hubungi Kami
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setIsOpen(true)}
                  className="text-left text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer transition-colors"
                >
                  Pesanan Paket
                </button>
              </li>
              {!isAuthenticated ? (
                <li className="flex items-center gap-1.5 flex-wrap">
                  <Link to="/login" className="hover:text-[#6B1D2A] transition-colors">
                    Masuk
                  </Link>
                  <span aria-hidden="true" className="text-[#5C5855]/60">
                    /
                  </span>
                  <Link to="/register" className="hover:text-[#6B1D2A] transition-colors">
                    Daftar Akun
                  </Link>
                </li>
              ) : (
                <li>
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="text-left text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer transition-colors"
                  >
                    Keluar dari Sesi
                  </button>
                </li>
              )}
              <li>
                <a
                  href={BOOKSTORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#6B1D2A] transition-colors inline-flex items-center gap-1"
                >
                  Katalog Rilisan
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#141414]/[0.08] pt-5 pb-6 sm:pb-8 flex flex-col sm:flex-row justify-between items-center gap-2 text-[13px] text-[#5C5855]">
          <span>&copy; 2026 {LIMENA_BRAND.legalEntity}</span>
          <span>Surabaya, Indonesia</span>
        </div>
      </div>
    </footer>
  );
}
