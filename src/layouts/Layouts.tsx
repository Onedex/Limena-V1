import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  FileText,
  Layers,
  Package,
  Printer,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { CartDrawer } from '../components/CartDrawer';
import {
  DashboardHeader,
  DashboardSidebar,
  EditorialMasthead,
  MainFooter,
  MainHeader,
  type SidebarNavItem,
} from '../components/ds';
import type { BreadcrumbItem } from '../components/ui/breadcrumb';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#141414]">
      <MainHeader />
      <main className="flex-1">{children}</main>
      <MainFooter />
      <CartDrawer />
    </div>
  );
}

interface PortalLayoutProps {
  activeNavId: string;
  onNavSelect: (id: string) => void;
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  actions?: React.ReactNode;
  userLabel?: string;
  navItems?: SidebarNavItem[];
  children: React.ReactNode;
}

export function AdminLayout({
  activeNavId,
  onNavSelect,
  title,
  subtitle,
  breadcrumbs,
  actions,
  userLabel,
  navItems,
  children,
}: PortalLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const defaultItems: SidebarNavItem[] = [
    {
      id: 'curation',
      label: 'Kurasi Pustaka',
      icon: <BookOpen className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'karya',
      label: 'Layanan Karya',
      icon: <Briefcase className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'payments',
      label: 'Invoice & Bayar',
      icon: <CreditCard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'production',
      label: 'Produksi Buku',
      icon: <Printer className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'catalog',
      label: 'Katalog & Royalti',
      icon: <Layers className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#141414]">
      <DashboardSidebar
        portalTitle="Dashboard Administrator"
        portalSubtitle="PT Lintas Menara Nalar"
        accent="navy"
        items={navItems && navItems.length > 0 ? navItems : defaultItems}
        activeId={activeNavId}
        onSelect={onNavSelect}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        footerContent={
          userLabel ? (
            <div className="flex items-center gap-2 text-[#5C5855]">
              <ShieldCheck className="h-4 w-4 text-[#141414] shrink-0" />
              <span className="truncate font-medium text-[#141414]">{userLabel}</span>
            </div>
          ) : null
        }
      />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          breadcrumbs={breadcrumbs}
          title={title}
          subtitle={subtitle}
          actions={actions}
          onOpenSidebar={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AuthorLayout({
  activeNavId,
  onNavSelect,
  title,
  subtitle,
  breadcrumbs,
  actions,
  userLabel,
  navItems,
  children,
}: PortalLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const defaultItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard Mitra',
      icon: <FileText className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'production',
      label: 'Kontrak & Produksi',
      icon: <Printer className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'royalties',
      label: 'Royalti',
      icon: <TrendingUp className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#141414]">
      <DashboardSidebar
        portalTitle="Portal Mitra"
        portalSubtitle="Mitra Limena Karya"
        accent="pustaka"
        items={navItems && navItems.length > 0 ? navItems : defaultItems}
        activeId={activeNavId}
        onSelect={onNavSelect}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        footerContent={
          userLabel ? (
            <p className="text-[#141414] truncate font-medium">{userLabel}</p>
          ) : null
        }
      />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          breadcrumbs={breadcrumbs}
          title={title}
          subtitle={subtitle}
          actions={actions}
          onOpenSidebar={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function CustomerLayout({
  activeNavId,
  onNavSelect,
  title,
  subtitle,
  breadcrumbs,
  actions,
  userLabel,
  navItems,
  children,
}: PortalLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const defaultItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <Briefcase className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'invoices',
      label: 'Invoice & Pembayaran',
      icon: <CreditCard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'orders',
      label: 'Pesanan Toko Buku',
      icon: <Package className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#141414]">
      <DashboardSidebar
        portalTitle="Portal Pelanggan"
        portalSubtitle="Limena Karya"
        accent="karya"
        items={navItems && navItems.length > 0 ? navItems : defaultItems}
        activeId={activeNavId}
        onSelect={onNavSelect}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        footerContent={
          userLabel ? (
            <p className="text-[#141414] truncate font-medium">{userLabel}</p>
          ) : null
        }
      />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          breadcrumbs={breadcrumbs}
          title={title}
          subtitle={subtitle}
          actions={actions}
          onOpenSidebar={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
      <CartDrawer />
    </div>
  );
}
