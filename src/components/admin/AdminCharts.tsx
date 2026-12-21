import React from 'react';
import { formatIdr } from '../../lib/domain';
import type { MonthlyRevenuePoint } from '../../lib/adminDomain';

export interface OverviewChartsData {
  bookSales: Array<{
    title: string;
    shortTitle: string;
    imprint: string;
    units: number;
    revenueIdr: number;
  }>;
  manuscriptSubmissions: Array<{
    label: string;
    count: number;
    tone: string;
  }>;
  serviceActivity: Array<{
    name: string;
    shortName: string;
    total: number;
    active: number;
    completed: number;
  }>;
  monthlyRevenue: MonthlyRevenuePoint[];
}

/** Map any backend tone hex to the locked Swiss-Editorial palette */
function resolveSubmissionBarColor(label: string, idx: number): string {
  const lower = label.toLowerCase();
  if (lower.includes('terpilih') || lower.includes('pustaka') || lower.includes('diterima')) return '#6B1D2A';
  if (lower.includes('tawaran') || lower.includes('karya')) return '#141414';
  if (lower.includes('review')) return '#4A121C';
  if (lower.includes('diajukan')) return '#5C5855';
  if (lower.includes('revisi') || lower.includes('tolak')) return '#9E978D';
  const fallback = ['#5C5855', '#4A121C', '#6B1D2A', '#141414', '#9E978D'];
  return fallback[idx % fallback.length];
}

export function AdminOverviewCharts({ data }: { data: OverviewChartsData }) {
  const maxBookUnits = Math.max(
    1,
    ...data.bookSales.map((b) => Number(b.units || 0)),
  );
  const maxSubmissionCount = Math.max(
    1,
    ...data.manuscriptSubmissions.map((s) => Number(s.count || 0)),
  );
  const maxServiceTotal = Math.max(
    1,
    ...data.serviceActivity.map((s) => Number(s.total || 0)),
  );
  const maxMonthlyRevenue = Math.max(
    1000000,
    ...data.monthlyRevenue.map((m) => Number(m.totalIdr || 0)),
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* 1. Grafik Penjualan Buku */}
      <section className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#D8D2C8]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
              Katalog &amp; Penjualan
            </p>
            <h3 className="font-editorial text-xl font-normal text-[#141414] mt-0.5">
              Penjualan Buku Teratas
            </h3>
          </div>
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#141414]" />
              Pustaka
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#8A8379]" />
              Karya
            </span>
          </div>
        </div>

        <div className="space-y-3.5 pt-1">
          {data.bookSales.length === 0 ? (
            <p className="text-xs text-[#5C5855] py-8 text-center">
              Belum ada catatan penjualan buku.
            </p>
          ) : (
            data.bookSales.map((book) => {
              const pct = Math.max(6, Math.round((book.units / maxBookUnits) * 100));
              const barColor =
                book.imprint === 'KARYA' ? 'bg-[#8A8379]' : 'bg-[#141414]';
              return (
                <div key={book.title} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#141414] truncate">
                      {book.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#5C5855] tabular-nums shrink-0">
                      {book.units} eks · {formatIdr(book.revenueIdr)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#E8E3DA] overflow-hidden">
                    <div
                      className={`h-full ${barColor} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 2. Grafik Pengajuan Naskah */}
      <section className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="pb-3 border-b border-[#D8D2C8]">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6B1D2A]">
            Limena Pustaka · Kurasi
          </p>
          <h3 className="font-editorial text-xl font-normal text-[#141414] mt-0.5">
            Distribusi Pengajuan Naskah
          </h3>
        </div>

        <div className="pt-2">
          {(() => {
            const tickStep = maxSubmissionCount <= 5 ? 1 : Math.ceil(maxSubmissionCount / 4);
            const ticks: number[] = [];
            for (let t = 0; t <= maxSubmissionCount; t += tickStep) ticks.push(t);
            if (ticks[ticks.length - 1] !== maxSubmissionCount) ticks.push(maxSubmissionCount);
            const shortLabels: Record<string, string> = {
              Diajukan: 'Diajukan',
              'Dalam Review': 'Review',
              'Grade A (Diterima)': 'Terpilih',
              'Grade B (Karya)': 'Karya',
              'Revisi / Ditolak': 'Revisi/Arsip',
            };
            return (
              <svg
                viewBox="0 0 460 190"
                className="w-full h-48 overflow-visible"
                role="img"
                aria-label="Grafik pengajuan naskah berdasarkan status kurasi"
              >
                {ticks.map((tick) => {
                  const y = 140 - (tick / maxSubmissionCount) * 115;
                  return (
                    <g key={tick}>
                      <line
                        x1="32"
                        y1={y}
                        x2="450"
                        y2={y}
                        stroke="#D8D2C8"
                        strokeDasharray="2 3"
                      />
                      <text
                        x="24"
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#5C5855"
                        className="font-mono"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {data.manuscriptSubmissions.map((item, idx) => {
                  const slotWidth = 410 / Math.max(1, data.manuscriptSubmissions.length);
                  const barWidth = Math.min(44, slotWidth * 0.52);
                  const x = 40 + idx * slotWidth + (slotWidth - barWidth) / 2;
                  const height = Math.max(
                    item.count > 0 ? 8 : 2,
                    (item.count / maxSubmissionCount) * 115,
                  );
                  const y = 140 - height;
                  return (
                    <g key={item.label}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={height}
                        fill={resolveSubmissionBarColor(item.label, idx)}
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill="#141414"
                        className="font-mono"
                      >
                        {item.count}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="162"
                        textAnchor="middle"
                        fontSize="10"
                        fill="#5C5855"
                      >
                        {shortLabels[item.label] ?? item.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            );
          })()}
        </div>
      </section>

      {/* 3. Grafik Aktivitas Layanan Limena Karya */}
      <section className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#D8D2C8]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
              Limena Karya · Produksi
            </p>
            <h3 className="font-editorial text-xl font-normal text-[#141414] mt-0.5">
              Aktivitas Layanan Profesional
            </h3>
          </div>
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#6B1D2A]" />
              Aktif
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#141414]" />
              Selesai
            </span>
          </div>
        </div>

        <div className="space-y-3.5 pt-1">
          {data.serviceActivity.map((svc) => {
            const activePct = Math.round((svc.active / maxServiceTotal) * 100);
            const donePct = Math.round((svc.completed / maxServiceTotal) * 100);
            return (
              <div key={svc.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#141414] truncate">
                    {svc.name}
                  </span>
                  <span className="font-mono text-[11px] text-[#5C5855] tabular-nums shrink-0">
                    {svc.active} aktif · {svc.completed} selesai
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#E8E3DA] overflow-hidden flex">
                  {activePct > 0 && (
                    <div
                      className="h-full bg-[#6B1D2A]"
                      style={{ width: `${Math.max(4, activePct)}%` }}
                    />
                  )}
                  {donePct > 0 && (
                    <div
                      className="h-full bg-[#141414]"
                      style={{ width: `${Math.max(4, donePct)}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Grafik Pendapatan Bulanan */}
      <section className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#D8D2C8]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
              Keuangan · 6 Bulan Terakhir
            </p>
            <h3 className="font-editorial text-xl font-normal text-[#141414] mt-0.5">
              Akumulasi Pendapatan Bulanan
            </h3>
          </div>
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#141414]" />
              Buku
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#6B1D2A]" />
              Karya
            </span>
          </div>
        </div>

        <div className="pt-2">
          <svg
            viewBox="0 0 460 200"
            className="w-full h-48 overflow-visible"
            role="img"
            aria-label="Grafik pendapatan bulanan 6 bulan terakhir"
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = 148 - ratio * 118;
              const valJuta = ((maxMonthlyRevenue * ratio) / 1000000).toFixed(1);
              return (
                <g key={ratio}>
                  <line
                    x1="44"
                    y1={y}
                    x2="450"
                    y2={y}
                    stroke="#D8D2C8"
                    strokeDasharray="2 3"
                  />
                  <text
                    x="38"
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#5C5855"
                    className="font-mono"
                  >
                    {valJuta}jt
                  </text>
                </g>
              );
            })}

            {data.monthlyRevenue.map((pt, idx) => {
              const slotWidth = 400 / Math.max(1, data.monthlyRevenue.length);
              const barWidth = Math.min(36, slotWidth * 0.54);
              const x = 50 + idx * slotWidth + (slotWidth - barWidth) / 2;

              const karyaH = (pt.karyaIdr / maxMonthlyRevenue) * 118;
              const bookH = (pt.bookstoreIdr / maxMonthlyRevenue) * 118;
              const totalH = karyaH + bookH;
              const baseLine = 148;

              return (
                <g key={pt.month}>
                  {pt.bookstoreIdr > 0 && (
                    <rect
                      x={x}
                      y={baseLine - bookH}
                      width={barWidth}
                      height={Math.max(3, bookH)}
                      fill="#141414"
                    />
                  )}
                  {pt.karyaIdr > 0 && (
                    <rect
                      x={x}
                      y={baseLine - totalH}
                      width={barWidth}
                      height={Math.max(3, karyaH)}
                      fill="#6B1D2A"
                    />
                  )}
                  {totalH === 0 && (
                    <rect
                      x={x}
                      y={baseLine - 2}
                      width={barWidth}
                      height="2"
                      fill="#D8D2C8"
                    />
                  )}
                  <text
                    x={x + barWidth / 2}
                    y={Math.max(14, baseLine - totalH - 6)}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#141414"
                    className="font-mono"
                  >
                    {pt.totalIdr > 0
                      ? `${(pt.totalIdr / 1000000).toFixed(1)}jt`
                      : '0'}
                  </text>
                  <text
                    x={x + barWidth / 2}
                    y="168"
                    textAnchor="middle"
                    fontSize="10"
                    fill="#5C5855"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>
    </div>
  );
}
