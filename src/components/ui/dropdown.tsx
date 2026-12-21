import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DropdownContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const DropdownContext = createContext<DropdownContextValue | null>(null);

export function DropdownMenu({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <DropdownContext.Provider value={{ open, setOpen }}>
      <div ref={rootRef} className={cn('relative inline-block text-left', className)}>
        {children}
      </div>
    </DropdownContext.Provider>
  );
}

export function DropdownMenuTrigger({
  children,
  className,
  showChevron = true,
}: {
  children: React.ReactNode;
  className?: string;
  showChevron?: boolean;
}) {
  const ctx = useContext(DropdownContext);
  if (!ctx) throw new Error('DropdownMenuTrigger must be inside DropdownMenu');

  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={ctx.open}
      onClick={() => ctx.setOpen((prev) => !prev)}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-4 py-2 h-10 text-xs font-mono uppercase tracking-[0.08em] font-medium text-[#141414] hover:border-[#141414] hover:bg-[#F7F5F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] cursor-pointer transition-colors',
        className,
      )}
    >
      <span>{children}</span>
      {showChevron && (
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-[#5C5855] transition-transform duration-150',
            ctx.open && 'rotate-180',
          )}
        />
      )}
    </button>
  );
}

export function DropdownMenuContent({
  children,
  align = 'left',
  className,
}: {
  children: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}) {
  const ctx = useContext(DropdownContext);
  if (!ctx || !ctx.open) return null;

  return (
    <div
      role="menu"
      className={cn(
        'absolute z-40 mt-1.5 min-w-[220px] rounded-none border border-[#141414] bg-[#FFFFFF] py-1',
        align === 'right' ? 'right-0' : 'left-0',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function DropdownMenuLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'px-3.5 py-2 font-mono text-[10px] font-semibold tracking-[0.14em] uppercase text-[#5C5855]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function DropdownMenuSeparator() {
  return <div role="separator" className="my-1 border-t border-[#D8D2C8]" />;
}

export function DropdownMenuItem({
  children,
  onSelect,
  destructive = false,
  className,
}: {
  children: React.ReactNode;
  onSelect?: () => void;
  destructive?: boolean;
  className?: string;
}) {
  const ctx = useContext(DropdownContext);
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onSelect?.();
        ctx?.setOpen(false);
      }}
      className={cn(
        'w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors cursor-pointer',
        destructive
          ? 'text-[#6B1D2A] hover:bg-[#6B1D2A] hover:text-[#F7F5F0]'
          : 'text-[#141414] hover:bg-[#E8E3DA]',
        className,
      )}
    >
      {children}
    </button>
  );
}
