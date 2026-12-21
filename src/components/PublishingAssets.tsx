import React from 'react';
import { BookCover } from './BookCover';
import { LimenaLogo, LimenaLogoMono, LimenaStamp } from './LimenaLogo';
import { SectionHeading } from './ds';
import { LIMENA_ADDRESS_TIERS, LIMENA_BRAND } from '../design-system/tokens';

const SERIF_FONT = "Georgia, 'Palatino Linotype', 'Book Antiqua', Palatino, serif";
const SANS_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO_FONT = "ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, monospace";

export function PublishingAssetsSection() {
  return (
    <section id="publishing-assets" className="space-y-12 scroll-mt-20">
      <SectionHeading
        eyebrow="06 · Aset Penerbitan & Standar Produksi"
        title="Sampul, Punggung Buku, Kolofon, Katalog & Promosi"
        description="Acuan datar 2D resmi sesuai Pedoman Identitas Merek Limena — Edisi 01 · 2026 (Bab 07–10). Tidak mencakup generator kolofon maupun spesifikasi cetak di luar pedoman."
        accent="pustaka"
      />

      {/* A. Blueprint Anatomi Punggung Buku (Bab 07) */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141414] pb-2">
          <h3 className="font-display text-xl font-normal text-[#141414]">
            A. Blueprint Anatomi Punggung Buku (Datar 2D)
          </h3>
          <span className="type-metadata">Bab 07 · Tanpa efek 3D / drop shadow</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* < 6 mm */}
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] flex flex-col">
            <div className="bg-[#F7F5F0] border-b border-[#D8D2C8] py-6 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="120"
                height="270"
                viewBox="0 0 120 270"
                className="block shrink-0"
                role="img"
                aria-label="Blueprint punggung kurang dari 6 mm"
              >
                <line x1="48" y1="14" x2="72" y2="14" stroke="#5C5855" strokeWidth="1" />
                <text x="60" y="10" textAnchor="middle" fill="#141414" fontFamily={MONO_FONT} fontSize="8">
                  &lt; 6 mm
                </text>
                <rect x="48" y="24" width="24" height="232" fill="#141414" />
                <rect x="48" y="218" width="24" height="38" fill="#6B1D2A" />
                <line x1="34" y1="24" x2="44" y2="24" stroke="#6B1D2A" strokeWidth="0.8" />
                <line x1="34" y1="256" x2="44" y2="256" stroke="#6B1D2A" strokeWidth="0.8" />
                <text x="30" y="140" textAnchor="end" fill="#5C5855" fontFamily={MONO_FONT} fontSize="7.5">
                  POLOS
                </text>
              </svg>
            </div>
            <div className="p-5 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#141414]">
                &lt; 6 mm · Tipis / Buklet
              </p>
              <p className="text-xs text-[#5C5855] leading-relaxed">
                Kosong tanpa teks untuk mencegah teks meleset ke sampul depan atau belakang saat penjilidan lem panas.
              </p>
            </div>
          </div>

          {/* 6-10 mm */}
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] flex flex-col">
            <div className="bg-[#F7F5F0] border-b border-[#D8D2C8] py-6 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="140"
                height="270"
                viewBox="0 0 140 270"
                className="block shrink-0"
                role="img"
                aria-label="Blueprint punggung 6 sampai 10 mm"
              >
                <line x1="50" y1="14" x2="90" y2="14" stroke="#5C5855" strokeWidth="1" />
                <text x="70" y="10" textAnchor="middle" fill="#141414" fontFamily={MONO_FONT} fontSize="8">
                  6–10 mm
                </text>
                <rect x="50" y="24" width="40" height="232" fill="#F7F5F0" stroke="#141414" strokeWidth="1" />
                <text
                  transform="translate(70,118) rotate(90)"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#141414"
                  fontFamily={SERIF_FONT}
                  fontSize="9"
                  letterSpacing="1.2"
                >
                  JUDUL RINGKAS
                </text>
                <line x1="56" y1="204" x2="84" y2="204" stroke="#6B1D2A" strokeWidth="1.2" />
                <g transform="translate(58, 214) scale(0.24)">
                  <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#141414" />
                  <path d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z" fill="#141414" />
                  <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
                </g>
              </svg>
            </div>
            <div className="p-5 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#141414]">
                6–10 mm · Ringkas
              </p>
              <p className="text-xs text-[#5C5855] leading-relaxed">
                Maksimal 1 baris judul singkat (arah atas ke bawah) ditambah monogram ikon{' '}
                <strong className="text-[#141414]">Gerbang Menara Nalar</strong> di kaki.
              </p>
            </div>
          </div>

          {/* >= 10 mm */}
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] flex flex-col">
            <div className="bg-[#F7F5F0] border-b border-[#D8D2C8] py-6 flex items-center justify-center gap-5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="66"
                height="270"
                viewBox="0 0 66 270"
                className="block shrink-0"
                role="img"
                aria-label="Blueprint Pustaka minimal 10 mm"
              >
                <text x="33" y="10" textAnchor="middle" fill="#141414" fontFamily={MONO_FONT} fontSize="7.5">
                  PUSTAKA
                </text>
                <rect x="6" y="24" width="54" height="232" fill="#141414" />
                <rect x="6" y="198" width="54" height="58" fill="#6B1D2A" />
                <text transform="translate(33,110) rotate(90)" textAnchor="middle" dominantBaseline="middle">
                  <tspan fill="#F7F5F0" fontFamily={SERIF_FONT} fontSize="8.5" letterSpacing="0.8">
                    JUDUL BUKU
                  </tspan>
                  <tspan fill="#D8D2C8" fontFamily={SANS_FONT} fontSize="6.8">
                    {' '}
                    · PENULIS
                  </tspan>
                </text>
                <g transform="translate(22, 206) scale(0.22)">
                  <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="#F7F5F0" />
                  <polygon points="76,12 87,23 76,34 65,23" fill="#141414" />
                </g>
                <text x="33" y="238" textAnchor="middle" fill="#F7F5F0" fontFamily={SERIF_FONT} fontSize="7" letterSpacing="1.1">
                  LIMENA
                </text>
                <text x="33" y="248" textAnchor="middle" fill="#F7F5F0" fontFamily={SANS_FONT} fontSize="4.6" letterSpacing="1.3">
                  PUSTAKA
                </text>
              </svg>

              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="66"
                height="270"
                viewBox="0 0 66 270"
                className="block shrink-0"
                role="img"
                aria-label="Blueprint Karya minimal 10 mm"
              >
                <text x="33" y="10" textAnchor="middle" fill="#141414" fontFamily={MONO_FONT} fontSize="7.5">
                  KARYA
                </text>
                <rect x="6" y="24" width="54" height="232" fill="#F7F5F0" stroke="#141414" strokeWidth="1" />
                <line x1="12" y1="198" x2="54" y2="198" stroke="#6B1D2A" strokeWidth="1.4" />
                <text transform="translate(33,110) rotate(90)" textAnchor="middle" dominantBaseline="middle">
                  <tspan fill="#141414" fontFamily={SERIF_FONT} fontSize="8.5" letterSpacing="0.8">
                    JUDUL BUKU
                  </tspan>
                  <tspan fill="#5C5855" fontFamily={SANS_FONT} fontSize="6.8">
                    {' '}
                    · PENULIS
                  </tspan>
                </text>
                <g transform="translate(22, 206) scale(0.22)">
                  <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill="none" stroke="#141414" strokeWidth="6" />
                  <polygon points="76,12 87,23 76,34 65,23" fill="#6B1D2A" />
                </g>
                <text x="33" y="238" textAnchor="middle" fill="#141414" fontFamily={SERIF_FONT} fontSize="7" letterSpacing="1.1">
                  LIMENA
                </text>
                <text x="33" y="248" textAnchor="middle" fill="#6B1D2A" fontFamily={SANS_FONT} fontSize="4.6" letterSpacing="1.3">
                  KARYA
                </text>
              </svg>
            </div>
            <div className="p-5 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#141414]">
                &ge; 10 mm · Standar Penuh
              </p>
              <p className="text-xs text-[#5C5855] leading-relaxed">
                Judul &amp; penulis (top-to-bottom) serta blok logo kompak{' '}
                <strong className="text-[#141414]">Limena Pustaka</strong> atau{' '}
                <strong className="text-[#141414]">Limena Karya</strong> terkunci di zona bawah.
              </p>
            </div>
          </div>
        </div>

        {/* Static Caliper Formula */}
        <div className="border border-[#D8D2C8] bg-[#E8E3DA]/55 p-6 space-y-2">
          <p className="type-eyebrow text-[#6B1D2A]">
            Rumus Estimasi Ketebalan Punggung (Statis)
          </p>
          <p className="font-mono text-sm sm:text-base font-semibold text-[#141414]">
            Tebal (mm) = (Jumlah Halaman &divide; 2) &times; Ketebalan per Lembar + (2 &times; Tebal Karton Sampul)
          </p>
          <p className="text-xs text-[#5C5855] leading-relaxed">
            Acuan caliper: <strong className="text-[#141414]">Bookpaper 57 gsm</strong> &approx; 0,075 mm &middot;{' '}
            <strong className="text-[#141414]">HVS 70–80 gsm</strong> &approx; 0,095–0,105 mm &middot;{' '}
            <strong className="text-[#141414]">Art Carton sampul</strong> &approx; 0,25–0,30 mm. Konfirmasi akhir wajib lewat{' '}
            <em>dummy</em> cetak percetakan.
          </p>
        </div>

        {/* Do / Don't */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-[#D8D2C8] border-t-2 border-t-[#1E4D3B] bg-[#FFFFFF] p-6 space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1E4D3B]">
              Aturan Wajib Punggung
            </p>
            <ul className="space-y-2 text-xs text-[#141414] leading-relaxed list-disc pl-4">
              <li>Orientasi teks selalu atas ke bawah (<em>top-to-bottom</em>).</li>
              <li>Margin kepala &amp; kaki &ge; 12 mm; area aman engsel kiri/kanan 1,5–2 mm.</li>
              <li>Kunci posisi logo di kaki agar sejajar rapi di rak buku.</li>
            </ul>
          </div>
          <div className="border border-[#D8D2C8] border-t-2 border-t-[#6B1D2A] bg-[#FFFFFF] p-6 space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B1D2A]">
              Larangan Punggung
            </p>
            <ul className="space-y-2 text-xs text-[#141414] leading-relaxed list-disc pl-4">
              <li>Dilarang mencantumkan alamat, URL, atau ISBN pada punggung buku.</li>
              <li>Dilarang memutar arah teks secara acak antar judul.</li>
              <li>Dilarang menambahkan drop shadow atau efek 3D.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* B. Template Sampul, Pratinjau & Metadata Buku */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141414] pb-2">
          <h3 className="font-display text-xl font-normal text-[#141414]">
            B. Template Sampul, Metadata &amp; Cap Monogram
          </h3>
          <span className="type-metadata">Rasio 60/30/10 &middot; Alamat Tingkat 1 (Surabaya)</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 border border-[#D8D2C8] bg-[#E8E3DA]/45 p-4 space-y-2">
            <BookCover
              title="Ruang Ambang Kesadaran"
              authorName="Contoh Penulis"
              imprint="PUSTAKA"
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5855] pt-1">
              Limena Pustaka · Solid Obsidian
            </p>
          </div>
          <div className="lg:col-span-3 border border-[#D8D2C8] bg-[#E8E3DA]/45 p-4 space-y-2">
            <BookCover
              title="Catatan Metodologi Terapan"
              authorName="Contoh Penulis"
              imprint="KARYA"
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5855] pt-1">
              Limena Karya · Outline Ivory
            </p>
          </div>

          <div className="lg:col-span-6 border border-[#D8D2C8] bg-[#FFFFFF] divide-y divide-[#D8D2C8]">
            <div className="p-5 space-y-1">
              <p className="type-eyebrow text-[#6B1D2A]">Template Metadata Bibliografi</p>
              <p className="font-display text-lg font-normal text-[#141414]">
                Struktur Bidang Baku Katalog &amp; Halaman Detail Buku
              </p>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-5 text-xs">
              <div>
                <dt className="type-tech-label">Entitas</dt>
                <dd className="mt-1 text-[#141414] font-medium">{LIMENA_BRAND.legalEntity}</dd>
              </div>
              <div>
                <dt className="type-tech-label">Imprint</dt>
                <dd className="mt-1 text-[#141414]">Limena Pustaka / Karya</dd>
              </div>
              <div>
                <dt className="type-tech-label">Kota Sampul</dt>
                <dd className="mt-1 text-[#141414]">{LIMENA_ADDRESS_TIERS.tier1.value}</dd>
              </div>
              <div>
                <dt className="type-tech-label">ISBN / Barcode</dt>
                <dd className="mt-1 font-mono text-[#5C5855]">Wajib di sampul belakang</dd>
              </div>
              <div>
                <dt className="type-tech-label">Ukuran Min. Logo</dt>
                <dd className="mt-1 font-mono text-[#5C5855]">18 mm (wordmark) · 6 mm (ikon)</dd>
              </div>
              <div>
                <dt className="type-tech-label">Ruang Aman</dt>
                <dd className="mt-1 font-mono text-[#5C5855]">1u sekeliling logo</dd>
              </div>
            </dl>
            <div className="p-5 flex flex-wrap items-center justify-between gap-4 bg-[#F7F5F0]">
              <div className="flex items-center gap-4">
                <LimenaStamp variant="spine" size={40} />
                <LimenaStamp variant="avatar" size={40} />
                <LimenaStamp variant="square" size={40} />
              </div>
              <div className="flex items-center gap-4">
                <LimenaLogoMono variant="black" width={116} />
                <div className="bg-[#141414] px-3 py-2">
                  <LimenaLogoMono variant="white" width={104} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* C. Tata Kelola Kolofon & Halaman Informasi Penerbit (Bab 09) */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141414] pb-2">
          <h3 className="font-display text-xl font-normal text-[#141414]">
            C. Tata Kelola Kolofon &amp; Informasi Penerbit (Naskah Studio)
          </h3>
          <span className="type-metadata">Bab 09 · Tanpa generator kolofon internal</span>
        </div>

        <div className="border border-[#D8D2C8] border-l-2 border-l-[#6B1D2A] bg-[#FFFFFF] p-5 text-sm text-[#141414] leading-relaxed">
          <strong className="font-semibold">Kebijakan Tunggal:</strong> Pedoman ini{' '}
          <strong>tidak menyediakan generator kolofon</strong>. Seluruh halaman hak cipta dan kolofon dibuat terpusat melalui aplikasi{' '}
          <strong>Naskah Studio</strong> agar selalu sinkron dengan metadata ISBN dan kontrak penerbitan.
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 border border-[#D8D2C8] bg-[#FFFFFF] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#141414] bg-[#E8E3DA]/60 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5855]">
                  <th className="py-3 px-4 font-semibold">Parameter Baku</th>
                  <th className="py-3 px-4 font-semibold">Nilai untuk Naskah Studio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8D2C8]">
                <tr>
                  <td className="py-3 px-4 font-medium text-[#141414] whitespace-nowrap">Entitas Hukum</td>
                  <td className="py-3 px-4 text-[#5C5855]">{LIMENA_BRAND.legalEntity}</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#141414] whitespace-nowrap">Pilihan Imprint</td>
                  <td className="py-3 px-4 text-[#5C5855]">
                    <code className="font-mono text-[#141414]">Limena Pustaka</code> atau{' '}
                    <code className="font-mono text-[#141414]">Limena Karya</code> (terkunci 2 pilihan)
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#141414] whitespace-nowrap">Tingkat Alamat</td>
                  <td className="py-3 px-4 text-[#5C5855]">
                    Tingkat 4 ({LIMENA_ADDRESS_TIERS.tier4.value}) untuk ISBN/hukum &middot; Tingkat 2 (
                    <code className="font-mono text-[#141414]">{LIMENA_ADDRESS_TIERS.tier2.value}</code>) untuk baris kota ringkas
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#141414] whitespace-nowrap">Palet Kolofon</td>
                  <td className="py-3 px-4 text-[#5C5855]">
                    Obsidian (<code className="font-mono text-[#141414]">#141414</code>) &amp; Warm Slate (
                    <code className="font-mono text-[#141414]">#5C5855</code>) di atas putih/ivory
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#141414] whitespace-nowrap">Hierarki Tipografi</td>
                  <td className="py-3 px-4 text-[#5C5855]">
                    Serif untuk judul buku; Sans-serif bersih untuk rincian hak cipta &amp; teknis
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
            <p className="type-eyebrow text-[#141414]">Checklist Pra-Cetak Statis</p>
            <ul className="space-y-3 text-xs text-[#141414] leading-relaxed">
              <li className="flex gap-2.5">
                <span className="font-mono text-[#5C5855] shrink-0" aria-hidden="true">&#9633;</span>
                <span>Imprint terkunci hanya <strong>Limena Pustaka</strong> atau <strong>Limena Karya</strong>.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[#5C5855] shrink-0" aria-hidden="true">&#9633;</span>
                <span>Logo menggunakan file SVG resmi dengan ruang aman 1u dan ukuran minimum terpenuhi.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[#5C5855] shrink-0" aria-hidden="true">&#9633;</span>
                <span>Kolofon telah digenerate dari aplikasi <strong>Naskah Studio</strong> dengan alamat Tingkat 4 resmi.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[#5C5855] shrink-0" aria-hidden="true">&#9633;</span>
                <span>Tebal punggung buku telah dikonfirmasi melalui <em>dummy</em> cetak percetakan.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* D. Template Promosi, Gaya Bahasa & Format Serah Terima (Bab 08 & 10) */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141414] pb-2">
          <h3 className="font-display text-xl font-normal text-[#141414]">
            D. Template Promosi Buku &amp; Format Serah Terima File
          </h3>
          <span className="type-metadata">Bab 08 &amp; 10 · Jernih, tenang, bebas hype</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Promo template Pustaka */}
          <div className="border border-[#141414] bg-[#141414] text-[#F7F5F0] p-7 space-y-5 border-t-2 border-t-[#6B1D2A]">
            <div className="flex items-start justify-between gap-3">
              <LimenaLogo variant="pustaka-stacked-obsidian" width={112} />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F7F5F0]/70">
                Template Promosi · Kurasi
              </span>
            </div>
            <blockquote className="font-editorial text-lg leading-relaxed text-[#F7F5F0]">
              &ldquo;Memahami cara kerja pikiran bukan untuk mengendalikan semua hal, melainkan berhenti terseret oleh pola yang tidak kita sadari.&rdquo;
            </blockquote>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F7F5F0]/65 pt-3 border-t border-[#F7F5F0]/15">
              Terbitan Limena Pustaka &middot; {LIMENA_ADDRESS_TIERS.tier1.value}
            </p>
          </div>

          {/* Promo template Karya */}
          <div className="border border-[#D8D2C8] bg-[#F7F5F0] text-[#141414] p-7 space-y-5 border-t-2 border-t-[#141414]">
            <div className="flex items-center justify-between gap-3">
              <LimenaLogo variant="karya-horizontal" width={150} />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
                Template Promosi · Layanan
              </span>
            </div>
            <blockquote className="font-editorial text-lg leading-relaxed text-[#141414]">
              &ldquo;Naskah Anda layak terbaca dengan standar penyuntingan, tata letak, dan distribusi yang terukur. Kami mendampingi prosesnya hingga siap cetak.&rdquo;
            </blockquote>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5855] pt-3 border-t border-[#D8D2C8]">
              Layanan Limena Karya &middot; {LIMENA_ADDRESS_TIERS.tier2.value}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-2">
            <p className="type-eyebrow text-[#6B1D2A]">Pemisahan Etalase</p>
            <p className="text-xs text-[#5C5855] leading-relaxed">
              Hindari mempromosikan paket jasa <em>Limena Karya</em> dengan gaya iklan komersial di etalase utama yang sedang membahas buku kurasi <em>Limena Pustaka</em>.
            </p>
          </div>
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-2">
            <p className="type-eyebrow text-[#6B1D2A]">Format Serah Terima</p>
            <p className="text-xs text-[#5C5855] leading-relaxed">
              Digital: <code className="font-mono text-[#141414]">SVG</code> mandiri &amp;{' '}
              <code className="font-mono text-[#141414]">RGB PNG</code>. Cetak:{' '}
              <code className="font-mono text-[#141414]">PDF/X-1a</code> mode warna{' '}
              <code className="font-mono text-[#141414]">CMYK</code> dengan <em>bleed</em> 3 mm.
            </p>
          </div>
          <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-2">
            <p className="type-eyebrow text-[#6B1D2A]">Audit Akhir Distribusi</p>
            <p className="text-xs text-[#5C5855] leading-relaxed">
              Periksa ejaan nama badan hukum, tingkat alamat sesuai kanal, konsistensi warna Maroon{' '}
              <code className="font-mono text-[#141414]">#6B1D2A</code>, dan kelengkapan barcode sampul belakang.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
