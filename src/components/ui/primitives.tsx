import * as React from 'react';
import { cn } from '../../lib/utils';

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-none border border-[#D8D2C8] bg-[#FFFFFF] text-[#141414]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('px-6 pt-6 pb-4 border-b border-[#D8D2C8]', className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'font-display text-xl font-normal tracking-tight text-[#141414]',
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('mt-1 text-sm text-[#5C5855] leading-relaxed', className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6', className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'px-6 py-4 border-t border-[#D8D2C8] flex items-center justify-between gap-4',
        className,
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#141414] placeholder:text-[#5C5855]/70 transition-colors focus-visible:outline-none focus-visible:border-[#141414] focus-visible:ring-1 focus-visible:ring-[#6B1D2A] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#6B1D2A]',
        className,
      )}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[100px] w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#5C5855]/70 transition-colors focus-visible:outline-none focus-visible:border-[#141414] focus-visible:ring-1 focus-visible:ring-[#6B1D2A] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#6B1D2A]',
        className,
      )}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export const SelectInput = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#141414] transition-colors focus-visible:outline-none focus-visible:border-[#141414] focus-visible:ring-1 focus-visible:ring-[#6B1D2A] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});
SelectInput.displayName = 'SelectInput';

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        'block font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5855] mb-1.5',
        className,
      )}
      {...props}
    />
  );
}
