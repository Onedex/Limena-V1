import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

export function SectionHeading({
  eyebrow,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  accent = 'navy',
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  accent?: 'navy' | 'pustaka' | 'karya';
  className?: string;
}) {
  const eyebrowColor =
    accent === 'pustaka'
      ? 'text-[#6B1D2A]'
      : accent === 'karya'
        ? 'text-[#141414]'
        : 'text-[#5C5855]';

  return (
    <div
      className={cn(
        'flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#141414]',
        className,
      )}
    >
      <div className="max-w-2xl space-y-2">
        {eyebrow && (
          <p className={cn('type-eyebrow', eyebrowColor)}>
            {eyebrow}
          </p>
        )}
        <h2 className="type-section-heading text-[#141414]">
          {title}
        </h2>
        {description && (
          <p className="font-editorial text-sm sm:text-base text-[#5C5855] leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#141414] hover:text-[#6B1D2A] whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
      {actionLabel && !actionTo && onAction && (
        <Button variant="outline" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function HeroSection({
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
  metrics,
  imageSrc,
  imageAlt,
  accent = 'pustaka',
  className,
}: {
  eyebrow: string;
  title: string;
  description: string;
  primaryAction: { label: string; to?: string; onClick?: () => void };
  secondaryAction?: { label: string; to?: string; onClick?: () => void };
  metrics?: Array<{ value: string; label: string }>;
  imageSrc?: string;
  imageAlt?: string;
  accent?: 'pustaka' | 'karya' | 'navy';
  className?: string;
}) {
  const primaryVariant =
    accent === 'karya' ? 'karya' : accent === 'pustaka' ? 'pustaka' : 'default';

  return (
    <section className={cn('border-b border-[#D8D2C8] bg-[#FFFFFF]', className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <p className="type-eyebrow text-[#6B1D2A]">
              {eyebrow}
            </p>
            <h1 className="type-display text-[#141414]">
              {title}
            </h1>
            <p className="font-editorial text-base sm:text-lg text-[#5C5855] leading-relaxed max-w-2xl">
              {description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {primaryAction.to ? (
                <Button variant={primaryVariant} size="lg" asChild>
                  <Link to={primaryAction.to}>{primaryAction.label}</Link>
                </Button>
              ) : (
                <Button
                  variant={primaryVariant}
                  size="lg"
                  onClick={primaryAction.onClick}
                >
                  {primaryAction.label}
                </Button>
              )}

              {secondaryAction &&
                (secondaryAction.to ? (
                  <Button variant="outline" size="lg" asChild>
                    <Link to={secondaryAction.to}>{secondaryAction.label}</Link>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={secondaryAction.onClick}
                  >
                    {secondaryAction.label}
                  </Button>
                ))}
            </div>
          </div>

          {metrics && metrics.length > 0 && (
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[#D8D2C8]">
              {metrics.map((metric) => (
                <div key={metric.label}>
                  <p className="font-display text-xl sm:text-2xl font-normal text-[#141414] tabular-nums whitespace-nowrap">
                    {metric.value}
                  </p>
                  <p className="type-metadata mt-1">{metric.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          {imageSrc ? (
            <div className="h-full min-h-[260px] overflow-hidden rounded-none border border-[#D8D2C8] bg-[#E8E3DA]">
              <img
                src={imageSrc}
                alt={imageAlt || title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="h-full min-h-[260px] rounded-none border border-[#141414] bg-[#141414] p-8 text-[#F7F5F0] flex flex-col justify-between">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#F7F5F0]/65">
                PT Lintas Menara Nalar
              </p>
              <p className="font-display text-2xl font-normal leading-snug text-[#F7F5F0]">
                &ldquo;Setiap gagasan punya ruang untuk tumbuh.&rdquo;
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F7F5F0]/60 border-t border-[#F7F5F0]/15 pt-4">
                Surabaya · Edisi 01 · 2026
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
