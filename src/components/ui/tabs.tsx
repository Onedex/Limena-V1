import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../lib/utils';

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & {
    variant?: 'segmented' | 'underline';
  }
>(({ className, variant = 'segmented', ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      variant === 'underline'
        ? 'flex items-center gap-7 border-b border-[#D8D2C8] overflow-x-auto'
        : 'inline-flex items-center gap-0 rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-0.5 overflow-x-auto max-w-full',
      className,
    )}
    {...props}
  />
));
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & {
    variant?: 'segmented' | 'underline';
  }
>(({ className, variant = 'segmented', ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'whitespace-nowrap shrink-0 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] cursor-pointer disabled:pointer-events-none disabled:opacity-50',
      variant === 'underline'
        ? 'pb-3 -mb-px border-b-2 border-transparent text-[#5C5855] hover:text-[#141414] data-[state=active]:border-[#6B1D2A] data-[state=active]:text-[#141414]'
        : 'rounded-none px-4 py-2 text-[#5C5855] hover:text-[#141414] data-[state=active]:bg-[#141414] data-[state=active]:text-[#F7F5F0]',
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('mt-5 focus-visible:outline-none', className)}
    {...props}
  />
));
TabsContent.displayName = 'TabsContent';
