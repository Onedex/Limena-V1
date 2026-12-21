import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full font-sans text-[13px] font-semibold tracking-normal transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] shadow-[0_2px_10px_rgba(20,20,20,0.12)] hover:shadow-[0_4px_14px_rgba(107,29,42,0.2)]',
        pustaka:
          'bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] shadow-[0_2px_10px_rgba(20,20,20,0.12)]',
        karya:
          'bg-[#FFFFFF] text-[#141414] border border-[#E2DDD3] hover:border-[#141414] hover:bg-[#F7F5F0]',
        outline:
          'bg-[#FFFFFF] text-[#141414] border border-[#141414]/18 hover:border-[#141414] hover:bg-[#141414] hover:text-[#F7F5F0]',
        ghost: 'text-[#141414] hover:bg-[#ECE8E0]',
        destructive: 'bg-[#6B1D2A] text-[#F7F5F0] hover:bg-[#4A121C]',
        link: 'text-[#6B1D2A] hover:text-[#4A121C] underline-offset-4 hover:underline p-0 h-auto rounded-none text-[13px]',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-9 px-4 text-[13px]',
        lg: 'h-12 px-6 text-[14px]',
        icon: 'h-9 w-9',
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
