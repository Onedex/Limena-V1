import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-none text-xs font-mono font-semibold uppercase tracking-[0.1em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A]',
        pustaka: 'bg-[#141414] text-[#F7F5F0] border border-[#141414] hover:bg-[#6B1D2A] hover:border-[#6B1D2A]',
        karya: 'bg-[#F7F5F0] text-[#141414] border border-[#141414] hover:bg-[#E8E3DA]',
        outline:
          'border border-[#D8D2C8] bg-[#FFFFFF] text-[#141414] hover:border-[#141414] hover:bg-[#141414] hover:text-[#F7F5F0]',
        ghost: 'text-[#141414] hover:bg-[#E8E3DA]',
        destructive: 'bg-[#6B1D2A] text-[#F7F5F0] hover:bg-[#4A121C]',
        link: 'text-[#6B1D2A] hover:text-[#4A121C] underline-offset-4 hover:underline p-0 h-auto normal-case font-sans tracking-normal text-sm',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-9 px-3.5 text-[11px]',
        lg: 'h-11 px-6 text-xs',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
