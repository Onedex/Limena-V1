import React from 'react';

export type LimenaLogoVariant =
  | 'master-horizontal'
  | 'master-stacked'
  | 'master-reverse'
  | 'pustaka-horizontal'
  | 'pustaka-stacked-obsidian'
  | 'pustaka-stacked-maroon'
  | 'karya-horizontal'
  | 'karya-stacked-ivory'
  | 'karya-stacked-stone';

export type LimenaMonoVariant = 'black' | 'white';

export interface LimenaMarkProps {
  /** 'solid' untuk Master / Limena Pustaka; 'outline' untuk Limena Karya */
  mode?: 'solid' | 'outline';
  /** Warna struktur simbol */
  inkColor?: string;
  /** Warna titik nalar belah ketupat */
  accentColor?: string;
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Simbol resmi "Gerbang Menara Nalar" — Pedoman Identitas Merek Limena Edisi 01 · 2026.
 * Geometri vektor terkunci (tanpa distorsi, tanpa gradien, tanpa bayangan 3D).
 */
export function LimenaMark({
  mode = 'solid',
  inkColor = '#141414',
  accentColor = '#6B1D2A',
  size = 36,
  className,
  title = 'Simbol Gerbang Menara Nalar Limena',
}: LimenaMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
      role="img"
      aria-label={title}
    >
      {mode === 'solid' ? (
        <>
          <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill={inkColor} />
          <path
            d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z"
            fill={inkColor}
          />
          <polygon points="76,12 87,23 76,34 65,23" fill={accentColor} />
        </>
      ) : (
        <>
          <path
            d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z"
            fill="none"
            stroke={inkColor}
            strokeWidth="5"
          />
          <path
            d="M45 76 L45 48 C45 32 57 22 71 22"
            fill="none"
            stroke={inkColor}
            strokeWidth="4.2"
          />
          <polygon points="76,13 86,23 76,33 66,23" fill={accentColor} />
        </>
      )}
    </svg>
  );
}

export interface LimenaLogoProps {
  variant?: LimenaLogoVariant;
  width?: number;
  className?: string;
  showEntityTag?: boolean;
}

const SERIF_STACK = "Georgia, 'Palatino Linotype', 'Book Antiqua', Palatino, serif";
const SANS_STACK = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

/**
 * Lockup logo resmi Limena (Master Brand, Limena Pustaka, Limena Karya).
 * Selalu gunakan varian ini — jangan menggabungkan kedua nama imprint dalam satu lockup.
 */
export function LimenaLogo({
  variant = 'master-horizontal',
  width,
  className,
  showEntityTag = false,
}: LimenaLogoProps) {
  if (variant === 'master-horizontal' && showEntityTag) {
    const w = width ?? 360;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={w}
        viewBox="0 0 500 122"
        className={className}
        style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
        role="img"
        aria-label="Logo Utama Limena — PT Lintas Menara Nalar"
      >
        <g transform="translate(0, 10)">
          <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#141414" />
          <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#141414" />
          <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
        </g>
        <text x="122" y="69" fill="#141414" fontFamily={SERIF_STACK} fontSize="62" letterSpacing="9">
          LIMENA
        </text>
        <line x1="124" y1="86" x2="218" y2="86" stroke="#6B1D2A" strokeWidth="2.5" />
        <text
          x="232"
          y="90"
          fill="#5C5855"
          fontFamily={SANS_STACK}
          fontSize="11.5"
          fontWeight="600"
          letterSpacing="3"
        >
          PT LINTAS MENARA NALAR
        </text>
      </svg>
    );
  }

  switch (variant) {
    case 'master-reverse': {
      const w = width ?? 200;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 360 112"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Utama Limena Reverse"
        >
          <g transform="translate(8, 11)">
            <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#F7F5F0" />
            <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#F7F5F0" />
            <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
          </g>
          <text x="118" y="67" fill="#F7F5F0" fontFamily={SERIF_STACK} fontSize="44" letterSpacing="7">
            LIMENA
          </text>
          <line x1="120" y1="81" x2="342" y2="81" stroke="#6B1D2A" strokeWidth="2.5" />
        </svg>
      );
    }

    case 'master-stacked': {
      const w = width ?? 180;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 220 152"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Utama Limena Stacked"
        >
          <g transform="translate(68, 8) scale(0.84)">
            <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#141414" />
            <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#141414" />
            <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
          </g>
          <text
            x="110"
            y="120"
            textAnchor="middle"
            fill="#141414"
            fontFamily={SERIF_STACK}
            fontSize="30"
            letterSpacing="5.5"
          >
            LIMENA
          </text>
          <line x1="68" y1="133" x2="152" y2="133" stroke="#6B1D2A" strokeWidth="2" />
        </svg>
      );
    }

    case 'pustaka-horizontal': {
      const w = width ?? 210;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 380 120"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Limena Pustaka Horizontal"
        >
          <g transform="translate(8, 12)">
            <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#141414" />
            <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#141414" />
            <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
          </g>
          <text x="118" y="64" fill="#141414" fontFamily={SERIF_STACK} fontSize="42" letterSpacing="6.5">
            LIMENA
          </text>
          <line x1="120" y1="77" x2="352" y2="77" stroke="#6B1D2A" strokeWidth="2.6" />
          <text
            x="120"
            y="99"
            fill="#6B1D2A"
            fontFamily={SANS_STACK}
            fontSize="14"
            fontWeight="700"
            letterSpacing="6"
          >
            PUSTAKA
          </text>
        </svg>
      );
    }

    case 'pustaka-stacked-obsidian': {
      const w = width ?? 190;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 240 164"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Limena Pustaka Stacked Obsidian"
        >
          <g transform="translate(80, 6) scale(0.8)">
            <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#F7F5F0" />
            <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#F7F5F0" />
            <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
          </g>
          <text
            x="120"
            y="114"
            textAnchor="middle"
            fill="#F7F5F0"
            fontFamily={SERIF_STACK}
            fontSize="28"
            letterSpacing="5"
          >
            LIMENA
          </text>
          <line x1="60" y1="127" x2="180" y2="127" stroke="#6B1D2A" strokeWidth="3" />
          <text
            x="120"
            y="148"
            textAnchor="middle"
            fill="#F7F5F0"
            fontFamily={SANS_STACK}
            fontSize="13"
            fontWeight="600"
            letterSpacing="5.2"
          >
            PUSTAKA
          </text>
        </svg>
      );
    }

    case 'pustaka-stacked-maroon': {
      const w = width ?? 190;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 240 164"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Limena Pustaka Stacked Maroon"
        >
          <g transform="translate(80, 6) scale(0.8)">
            <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#F7F5F0" />
            <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#F7F5F0" />
            <polygon points="76,12 87,23 76,34 65,23" fill="#141414" />
          </g>
          <text
            x="120"
            y="114"
            textAnchor="middle"
            fill="#F7F5F0"
            fontFamily={SERIF_STACK}
            fontSize="28"
            letterSpacing="5"
          >
            LIMENA
          </text>
          <line x1="60" y1="127" x2="180" y2="127" stroke="#F7F5F0" strokeWidth="2.5" />
          <text
            x="120"
            y="148"
            textAnchor="middle"
            fill="#F7F5F0"
            fontFamily={SANS_STACK}
            fontSize="13"
            fontWeight="600"
            letterSpacing="5.2"
          >
            PUSTAKA
          </text>
        </svg>
      );
    }

    case 'karya-horizontal': {
      const w = width ?? 210;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 380 120"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Limena Karya Horizontal"
        >
          <g transform="translate(8, 12)">
            <path
              d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z"
              fill="none"
              stroke="#141414"
              strokeWidth="5"
            />
            <path
              d="M45 76 L45 48 C45 32 57 22 71 22"
              fill="none"
              stroke="#141414"
              strokeWidth="4.2"
            />
            <polygon points="76,13 86,23 76,33 66,23" fill="#6B1D2A" />
          </g>
          <text x="118" y="64" fill="#141414" fontFamily={SERIF_STACK} fontSize="42" letterSpacing="6.5">
            LIMENA
          </text>
          <line x1="120" y1="77" x2="352" y2="77" stroke="#6B1D2A" strokeWidth="1.2" />
          <text
            x="120"
            y="99"
            fill="#5C5855"
            fontFamily={SANS_STACK}
            fontSize="14"
            letterSpacing="6.4"
          >
            KARYA
          </text>
        </svg>
      );
    }

    case 'karya-stacked-ivory':
    case 'karya-stacked-stone': {
      const w = width ?? 190;
      const subFill = variant === 'karya-stacked-stone' ? '#141414' : '#5C5855';
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 240 164"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Limena Karya Stacked"
        >
          <g transform="translate(80, 6) scale(0.8)">
            <path
              d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z"
              fill="none"
              stroke="#141414"
              strokeWidth="5"
            />
            <path
              d="M45 76 L45 48 C45 32 57 22 71 22"
              fill="none"
              stroke="#141414"
              strokeWidth="4.2"
            />
            <polygon points="76,13 86,23 76,33 66,23" fill="#6B1D2A" />
          </g>
          <text
            x="120"
            y="114"
            textAnchor="middle"
            fill="#141414"
            fontFamily={SERIF_STACK}
            fontSize="28"
            letterSpacing="5"
          >
            LIMENA
          </text>
          <line x1="74" y1="127" x2="166" y2="127" stroke="#6B1D2A" strokeWidth="1.2" />
          <text
            x="120"
            y="148"
            textAnchor="middle"
            fill={subFill}
            fontFamily={SANS_STACK}
            fontSize="13"
            letterSpacing="5.4"
          >
            KARYA
          </text>
        </svg>
      );
    }

    case 'master-horizontal':
    default: {
      const w = width ?? 180;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={w}
          viewBox="0 0 360 112"
          className={className}
          style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
          role="img"
          aria-label="Logo Utama Limena Horizontal"
        >
          <g transform="translate(8, 11)">
            <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#141414" />
            <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#141414" />
            <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
          </g>
          <text x="118" y="67" fill="#141414" fontFamily={SERIF_STACK} fontSize="44" letterSpacing="7">
            LIMENA
          </text>
          <line x1="120" y1="81" x2="342" y2="81" stroke="#6B1D2A" strokeWidth="2" />
        </svg>
      );
    }
  }
}

export function LimenaLogoMono({
  variant = 'black',
  width = 180,
  className,
}: {
  variant?: LimenaMonoVariant;
  width?: number;
  className?: string;
}) {
  const fill = variant === 'white' ? '#FFFFFF' : '#000000';
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      viewBox="0 0 360 112"
      className={className}
      style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
      role="img"
      aria-label={`Logo Monokrom Limena ${variant === 'white' ? 'Putih' : 'Hitam'}`}
    >
      <g transform="translate(8, 11)">
        <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill={fill} />
        <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill={fill} />
        <polygon points="76,12 87,23 76,34 65,23" fill={fill} />
      </g>
      <text x="118" y="67" fill={fill} fontFamily={SERIF_STACK} fontSize="44" letterSpacing="7">
        LIMENA
      </text>
      <line x1="120" y1="81" x2="342" y2="81" stroke={fill} strokeWidth="2" />
    </svg>
  );
}

export function LimenaStamp({
  variant = 'spine',
  size = 48,
  className,
}: {
  variant?: 'spine' | 'avatar' | 'square';
  size?: number;
  className?: string;
}) {
  if (variant === 'avatar') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className={className}
        style={{ display: 'block', flexShrink: 0 }}
        role="img"
        aria-label="Avatar Limena"
      >
        <circle cx="50" cy="50" r="49" fill="#141414" />
        <g transform="translate(18, 17) scale(0.64)">
          <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#F7F5F0" />
          <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#F7F5F0" />
          <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
        </g>
      </svg>
    );
  }

  if (variant === 'square') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className={className}
        style={{ display: 'block', flexShrink: 0 }}
        role="img"
        aria-label="Ikon Persegi Limena"
      >
        <rect x="2" y="2" width="96" height="96" fill="#6B1D2A" />
        <g transform="translate(18, 17) scale(0.64)">
          <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#F7F5F0" />
          <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#F7F5F0" />
          <polygon points="76,12 87,23 76,34 65,23" fill="#141414" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
      role="img"
      aria-label="Cap Punggung Buku Limena"
    >
      <rect x="4" y="4" width="92" height="92" fill="none" stroke="#141414" strokeWidth="2.5" />
      <g transform="translate(15, 14) scale(0.7)">
        <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#141414" />
        <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#141414" />
        <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
      </g>
    </svg>
  );
}
