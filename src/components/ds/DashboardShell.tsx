import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, ExternalLink, Menu, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { LimenaLogo } from '../LimenaLogo';
import { Breadcrumb, type BreadcrumbItem } from '../ui/breadcrumb';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { EmptyState, LoadingState } from '../StateViews';

export interface SidebarNavItem {
  id: string;
  label: string;
  group?: string;
  to?: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export function DashboardSidebar({
  portalTitle,
  portalSubtitle,
  accent = 'navy',
  items,
  activeId,
  onSelect,
  footerContent,
  mobileOpen = false,
  onMobileClose,
}: {
  portalTitle: string;
  portalSubtitle: string;
  accent?: 'navy' | 'pustaka' | 'karya';
  items: SidebarNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  footerContent?: React.ReactNode;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const isDarkBrandHeader = accent === 'navy' || accent === 'pustaka';

  const activeBarClass =
    accent === 'pustaka'
      ? 'bg-[#6B1D2A] text-[#F7F5F0]'
      : accent === 'karya'
        ? 'bg-[#141414] text-[#F7F5F0]'
        : 'bg-[#141414] text-[#F7F5F0]';

  const hasGroups = items.some((it) => Boolean(it.group));

  const sidebarBody = (
    <div className="flex h-full max-h-screen sticky top-0 flex-col justify-between bg-[#FFFFFF] border-r border-[#D8D2C8] w-64">
      <div className="flex-1 flex flex-col min-h-0">
        <div
          className={cn(
            'px-5 py-5 border-b shrink-0 space-y-2',
            isDarkBrandHeader
              ? 'bg-[#141414] text-[#F7F5F0] border-[#141414] border-t-2 border-t-[#6B1D2A]'
              : 'bg-[#F7F5F0] text-[#141414] border-[#D8D2C8] border-t-2 border-t-[#141414]',
          )}
        >
          <Link to="/" aria-label="LIMENA — Beranda" className="inline-block">
            <LimenaLogo
              variant={accent === 'karya' ? 'karya-horizontal' : 'master-reverse'}
              width={accent === 'karya' ? 148 : 132}
            />
          </Link>
          <div className="pt-1">
            <p
              className={cn(
                'text-xs font-semibold tracking-wide',
                isDarkBrandHeader ? 'text-[#F7F5F0]' : 'text-[#141414]',
              )}
            >
              {portalTitle}
            </p>
            <p
              className={cn(
                'font-mono text-[10px] uppercase tracking-[0.1em]',
                isDarkBrandHeader ? 'text-[#F7F5F0]/65' : 'text-[#5C5855]',
              )}
            >
              {portalSubtitle}
            </p>
          </div>
        </div>

        <nav aria-label={portalTitle} className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {items.map((item, idx) => {
            const isActive = item.id === activeId;
            const prevGroup = idx > 0 ? items[idx - 1]?.group : undefined;
            const showGroupHeader = Boolean(item.group && item.group !== prevGroup);
            const classes = cn(
              'w-full flex items-center justify-between gap-2.5 rounded-none px-3 text-sm font-medium transition-colors text-left',
              hasGroups ? 'py-2 min-h-[38px] text-[13px]' : 'py-2.5 min-h-[42px]',
              isActive
                ? activeBarClass
                : 'text-[#141414] hover:bg-[#E8E3DA]',
            );

            const inner = item.to && !onSelect ? (
              <Link
                to={item.to}
                onClick={onMobileClose}
                className={classes}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {item.badge}
                  </span>
                )}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onSelect?.(item.id);
                  onMobileClose?.();
                }}
                className={cn(classes, 'cursor-pointer')}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {item.badge}
                  </span>
                )}
              </button>
            );

            return (
              <React.Fragment key={item.id}>
                {showGroupHeader && (
                  <p className="px-3 pt-4 pb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C5855]">
                    {item.group}
                  </p>
                )}
                {inner}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#D8D2C8] bg-[#F7F5F0] space-y-3 text-xs">
        {footerContent}
        <Link
          to="/"
          className="flex items-center justify-between text-[#5C5855] hover:text-[#141414] py-1 transition-colors"
        >
          <span>Kembali ke Website Publik</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{sidebarBody}</aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#141414]/60"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">
            {sidebarBody}
            <button
              type="button"
              aria-label="Tutup menu sidebar"
              onClick={onMobileClose}
              className="m-3 h-10 w-10 rounded-none border border-[#141414] bg-[#FFFFFF] text-[#141414] flex items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function DashboardHeader({
  breadcrumbs,
  title,
  subtitle,
  actions,
  onOpenSidebar,
  className,
}: {
  breadcrumbs: BreadcrumbItem[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onOpenSidebar?: () => void;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'border-b border-[#D8D2C8] bg-[#FFFFFF] px-4 sm:px-6 lg:px-8 py-5',
        className,
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {onOpenSidebar && (
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Buka navigasi portal"
              className="lg:hidden mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-[#D8D2C8] text-[#141414] hover:bg-[#E8E3DA] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <div className="space-y-1.5 min-w-0">
            <Breadcrumb items={breadcrumbs} />
            <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-[#141414] truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-[#5C5855] line-clamp-1">{subtitle}</p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  emptyTitle = 'Belum ada data tercatat',
  emptyDescription = 'Data akan tampil di tabel ini setelah entri baru ditambahkan.',
  className,
}: {
  data: T[];
  columns: Array<DataTableColumn<T>>;
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const getVal = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortKey, sortDir]);

  if (loading) {
    return <LoadingState label="Memuat tabel data..." rows={4} />;
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div
      className={cn(
        'rounded-none border border-[#D8D2C8] bg-[#FFFFFF] overflow-hidden',
        className,
      )}
    >
      {/* Desktop & Tablet Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={col.align === 'right' ? 'text-right' : 'text-left'}
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (sortKey === col.key) {
                          setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                        } else {
                          setSortKey(col.key);
                          setSortDir('asc');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#141414] hover:text-[#6B1D2A] cursor-pointer"
                    >
                      <span>{col.header}</span>
                      <ArrowDownUp className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    col.header
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((col) => (
                  <TableCell
                    key={col.key}
                    className={
                      col.align === 'right'
                        ? 'text-right tabular-nums'
                        : 'text-left'
                    }
                  >
                    {col.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Stacked Card Rows (< 768px) */}
      <div className="md:hidden divide-y divide-[#D8D2C8]">
        {sortedData.map((row) => (
          <div key={rowKey(row)} className="p-4 space-y-2.5 bg-[#FFFFFF]">
            {columns.map((col) => (
              <div
                key={col.key}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#5C5855] shrink-0">
                  {col.header}
                </span>
                <div className="text-right text-[#141414] tabular-nums">
                  {col.render(row)}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
