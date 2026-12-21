import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LIMENA_ADDRESS_TIERS, LIMENA_BRAND } from '../../design-system/tokens';
import { cn } from '../../lib/utils';
import { useCart } from '../CartContext';
import { LimenaLogo } from '../LimenaLogo';
import { Button } from '../ui/button';

export interface NavItem {
  to: string;
  label: string;
}

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { to: '/buku', label: 'Katalog Buku' },
  { to: '/layanan', label: 'Layanan' },
  { to: '/artikel', label: 'Artikel' },
  { to: '/tentang-kami', label: 'Tentang Kami' },
];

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
      className={cn('hidden lg:flex items-center gap-8', className)}
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `text-[13px] font-medium tracking-[0.02em] whitespace-nowrap shrink-0 transition-colors duration-150 ${
              isActive
                ? 'text-[#141414] underline underline-offset-8 decoration-2 decoration-[#6B1D2A]'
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

  if (!open) return null;

  return (
    <div className="lg:hidden border-t border-[#141414] bg-[#F7F5F0] px-4 py-4 space-y-1">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onClose}
          className="rounded-none px-3 py-2.5 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] min-h-[44px] flex items-center transition-colors"
        >
          {item.label}
        </Link>
      ))}
      <Link
        to="/program-penulis"
        onClick={onClose}
        className="rounded-none px-3 py-2.5 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] min-h-[44px] flex items-center transition-colors"
      >
        Program Penulis
      </Link>
      <div className="pt-2 mt-2 border-t border-[#D8D2C8] space-y-0.5">
        <Link
          to="/pustaka"
          onClick={onClose}
          className="rounded-none px-3 py-2 text-sm text-[#5C5855] hover:bg-[#E8E3DA] hover:text-[#141414] min-h-[44px] flex items-center"
        >
          Limena Pustaka
        </Link>
        <Link
          to="/karya"
          onClick={onClose}
          className="rounded-none px-3 py-2 text-sm text-[#5C5855] hover:bg-[#E8E3DA] hover:text-[#141414] min-h-[44px] flex items-center"
        >
          Limena Karya
        </Link>
        <Link
          to="/kontak"
          onClick={onClose}
          className="rounded-none px-3 py-2 text-sm text-[#5C5855] hover:bg-[#E8E3DA] hover:text-[#141414] min-h-[44px] flex items-center"
        >
          Kontak Redaksi
        </Link>
        <Link
          to="/keranjang"
          onClick={onClose}
          className="rounded-none px-3 py-2 text-sm text-[#5C5855] hover:bg-[#E8E3DA] hover:text-[#141414] min-h-[44px] flex items-center justify-between"
        >
          <span>Keranjang Belanja</span>
          <span className="font-mono text-xs tabular-nums text-[#141414]">
            ({totalCount})
          </span>
        </Link>
        {isAuthenticated && dbUser?.accountType === 'WRITER' && (
          <Link
            to="/penulis"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] min-h-[44px] flex items-center"
          >
            Portal Penulis
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'CUSTOMER' && (
          <Link
            to="/pelanggan"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] min-h-[44px] flex items-center"
          >
            Portal Pelanggan
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'ADMIN' && (
          <Link
            to="/admin"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] min-h-[44px] flex items-center"
          >
            Dashboard Admin
          </Link>
        )}
        {isAuthenticated && dbUser?.accountType === 'SUPERADMIN' && (
          <Link
            to="/superadmin"
            onClick={onClose}
            className="rounded-none px-3 py-2 text-sm font-medium text-[#141414] hover:bg-[#E8E3DA] min-h-[44px] flex items-center"
          >
            Console Superadmin
          </Link>
        )}
      </div>
      <div className="pt-3 mt-2 border-t border-[#D8D2C8] space-y-2">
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
  );
}

export function MainHeader({
  navItems = PUBLIC_NAV_ITEMS,
}: {
  navItems?: NavItem[];
}) {
  const { isAuthenticated, dbUser, accountType } = useAuth();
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
      ? 'Console Superadmin'
      : accountType === 'ADMIN'
        ? 'Dashboard Admin'
        : accountType === 'WRITER'
          ? 'Portal Penulis'
          : 'Portal Pelanggan';

  return (
    <header className="sticky top-0 z-30 border-b border-[#D8D2C8] bg-[#F7F5F0]/95 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Official Brand Lockup */}
        <Link
          to="/"
          aria-label="LIMENA — Beranda"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A]"
        >
          <LimenaLogo variant="master-horizontal" width={144} />
        </Link>

        {/* Zone 2: Single-line Editorial Nav */}
        <NavigationMenu items={navItems} />

        {/* Zone 3: Account + Cart + Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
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
                <Link to="/login">Masuk Akun</Link>
              </Button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={`Buka keranjang belanja (${totalCount} item)`}
            className="inline-flex items-center justify-center gap-2 h-9 sm:h-9 px-3 rounded-none border border-[#141414] bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] hover:border-[#6B1D2A] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Keranjang</span>
            <span className="font-mono text-[11px] tabular-nums">
              ({totalCount})
            </span>
          </button>

          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] text-[#141414] hover:bg-[#E8E3DA] transition-colors cursor-pointer"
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
    <footer className="bg-[#141414] text-[#F7F5F0] border-t-2 border-[#6B1D2A] mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <Link to="/" aria-label="LIMENA — Beranda" className="inline-block">
            <LimenaLogo variant="master-reverse" width={156} />
          </Link>
          <p className="font-editorial text-sm text-[#F7F5F0]/80 max-w-md leading-relaxed">
            Platform penerbitan buku terpadu milik{' '}
            <strong className="font-semibold text-[#F7F5F0]">
              {LIMENA_BRAND.legalEntity}
            </strong>
            . Menaungi penerbit kurasi{' '}
            <span className="text-[#F7F5F0] underline decoration-[#6B1D2A] underline-offset-4">
              Limena Pustaka
            </span>{' '}
            dan layanan penerbitan profesional{' '}
            <span className="text-[#F7F5F0] underline decoration-[#F7F5F0]/40 underline-offset-4">
              Limena Karya
            </span>
            .
          </p>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#F7F5F0]/60">
            {LIMENA_BRAND.styleDirection} · {LIMENA_BRAND.edition}
          </p>
        </div>

        <div className="lg:col-span-2 space-y-3 text-sm">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F7F5F0]/60">
            Publik & Katalog
          </p>
          <ul className="space-y-2.5 text-[#F7F5F0]/85">
            <li>
              <Link to="/buku" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Katalog Buku
              </Link>
            </li>
            <li>
              <Link to="/layanan" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Layanan Penerbitan
              </Link>
            </li>
            <li>
              <Link to="/artikel" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Artikel & Esai
              </Link>
            </li>
            <li>
              <Link to="/program-penulis" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Program Penulis
              </Link>
            </li>
            <li>
              <Link to="/tentang-kami" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Tentang Kami
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3 text-sm">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F7F5F0]/60">
            Imprint & Portal
          </p>
          <ul className="space-y-2.5 text-[#F7F5F0]/85">
            <li>
              <Link to="/pustaka" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Limena Pustaka (Kurasi)
              </Link>
            </li>
            <li>
              <Link to="/karya" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Limena Karya (Layanan)
              </Link>
            </li>
            <li>
              <Link to="/portal/penulis" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Portal Penulis & Kurasi
              </Link>
            </li>
            <li>
              <Link to="/pelanggan" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Portal Pelanggan & Invoice
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Dashboard Redaksi & Admin
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-2 space-y-3 text-sm">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F7F5F0]/60">
            Bantuan & Akun
          </p>
          <ul className="space-y-2.5 text-[#F7F5F0]/85">
            <li>
              <Link to="/kontak" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Hubungi Kami
              </Link>
            </li>
            <li>
              <Link to="/keranjang" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Keranjang Belanja
              </Link>
            </li>
            {!isAuthenticated ? (
              <>
                <li>
                  <Link to="/login" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                    Masuk Akun
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                    Daftar Akun Baru
                  </Link>
                </li>
              </>
            ) : (
              <li>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="text-left text-[#F7F5F0]/80 hover:text-[#F7F5F0] hover:underline underline-offset-4 cursor-pointer transition-colors"
                >
                  Keluar dari Sesi
                </button>
              </li>
            )}
            <li>
              <Link to="/design-system" className="hover:text-[#F7F5F0] hover:underline underline-offset-4 transition-colors">
                Design System
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#F7F5F0]/15 py-5 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl flex flex-col sm:flex-row justify-between items-center gap-3 font-mono text-[11px] tracking-[0.06em] text-[#F7F5F0]/65">
        <span>
          &copy; {new Date().getFullYear()} {LIMENA_BRAND.legalEntity}. Seluruh hak cipta dilindungi.
        </span>
        <div className="flex items-center gap-5">
          <a href="/sitemap.xml" className="hover:text-[#F7F5F0] transition-colors">
            SITEMAP XML
          </a>
          <span>{LIMENA_ADDRESS_TIERS.tier2.value}</span>
        </div>
      </div>
    </footer>
  );
}
