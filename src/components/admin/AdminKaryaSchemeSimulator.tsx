import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import { Button } from '../ui/button';
import { Input, Label } from '../ui/primitives';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/primitives';
import { DEFAULT_KARYA_PARAMS, runMonthlySimulation, type KaryaSchemeParams } from '../../lib/karyaScheme';

export function AdminKaryaSchemeSimulator() {
  const [params, setParams] = useState<KaryaSchemeParams>(DEFAULT_KARYA_PARAMS);
  const [volumes, setVolumes] = useState<Record<string, number>>({
    'LK-PKG-NAR': 2,
    'LK-PKG-AKS': 3,
    'LK-PKG-TER': 4,
    'LK-PKG-MAE': 1,
    'LK-SRV-NRK': 2,
    'LK-CMB-NRK-NAR': 1,
    'LK-CMB-NRK-AKS': 1,
    'LK-CMB-NRK-TER': 1,
    'LK-CMB-NRK-MAE': 1,
  });

  const schemeQuery = useQuery({
    queryKey: ['admin-karya-scheme'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/karya/scheme');
      if (!res.ok) throw new Error('Gagal memuat skema Limena Karya.');
      return res.json();
    },
  });

  const simulation = runMonthlySimulation({ volumes, params });

  const handleParamChange = (key: keyof KaryaSchemeParams, val: string) => {
    const num = Number(val);
    if (!Number.isNaN(num)) {
      setParams((prev) => ({ ...prev, [key]: num }));
    }
  };

  const handleVolumeChange = (code: string, val: string) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setVolumes((prev) => ({ ...prev, [code]: num }));
  };

  const handleExportCsv = () => {
    const rows = [
      ['Kode Produk', 'Nama Produk', 'Kategori', 'Harga Jual (IDR)', 'Eks Cetak', 'HPP Unit (IDR)', 'Fee Penulis (IDR)', 'Pool PT (IDR)', 'Margin PT (%)', 'BEP (Eks)', 'Volume Bln', 'Pendapatan Bln (IDR)'],
      ...simulation.results.map((r) => [
        r.code,
        r.name,
        r.category,
        r.price,
        r.copies,
        r.hppUnit,
        r.feePenulis,
        r.poolPt,
        r.marginPct.toFixed(2),
        r.bepUnits,
        r.monthlyQty,
        r.grossRevenue,
      ]),
    ];
    const csvContent = '\uFEFF' + rows.map((e) => e.join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `simulasi-skema-limena-karya-v5-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Laporan simulasi CSV v5 berhasil diunduh.');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#141414] pb-6">
        <div>
          <p className="type-eyebrow text-[#6B1D2A]">Modul Finansial &amp; Produksi v5</p>
          <h2 className="type-page-title text-[#141414]">Skema Produk &amp; Simulasi Limena Karya</h2>
          <p className="font-editorial text-sm text-[#5C5855] max-w-2xl mt-1">
            Kalkulator model ekonomi v5, HPP, fee operasional per order, royalti katalog, dan pembagian dividen Hima &amp; Yudha sesuai Pedoman Resmi Edisi 2026.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setParams(DEFAULT_KARYA_PARAMS);
              toast.info('Parameter dikembalikan ke nilai default resmi.');
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Reset Parameter
          </Button>
          <Button variant="pustaka" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Ekspor CSV
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-2">
          <p className="type-tech-label text-[#5C5855]">Total Omzet Bulanan</p>
          <p className="font-mono text-2xl font-semibold text-[#141414] tabular-nums">
            {formatIdr(simulation.summary.totalGrossRevenue)}
          </p>
          <p className="text-xs text-[#5C5855]">Seluruh 9 Produk v5</p>
        </div>
        <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-2">
          <p className="type-tech-label text-[#5C5855]">Total Pool PT (Margin)</p>
          <p className="font-mono text-2xl font-semibold text-[#6B1D2A] tabular-nums">
            {formatIdr(simulation.summary.totalPoolPt)}
          </p>
          <p className="text-xs text-[#5C5855]">Akumulasi margin bersih PT</p>
        </div>
        <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-2">
          <p className="type-tech-label text-[#5C5855]">Dividen Hima ({params.dividendHimaPct}%)</p>
          <p className="font-mono text-2xl font-semibold text-[#141414] tabular-nums">
            {formatIdr(simulation.summary.dividendHima)}
          </p>
          <p className="text-xs text-[#5C5855]">Porsi pemegang saham utama</p>
        </div>
        <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-2">
          <p className="type-tech-label text-[#5C5855]">Dividen Yudha ({params.dividendYudhaPct}%)</p>
          <p className="font-mono text-2xl font-semibold text-[#141414] tabular-nums">
            {formatIdr(simulation.summary.dividendYudha)}
          </p>
          <p className="text-xs text-[#5C5855]">Porsi pemegang saham mitra</p>
        </div>
      </div>

      {/* Parameter Control Panel (Admin Only) */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-[#6B1D2A]" />
            <CardTitle>Parameter v5 Model Ekonomi Limena Karya</CardTitle>
          </div>
          <CardDescription>
            Ubah parameter operasional dan persentase pembagian hasil di bawah ini untuk melihat penyesuaian otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <Label className="text-xs font-mono">Fee Operasional per Order (Rp)</Label>
              <Input
                type="number"
                value={params.operationalFee}
                onChange={(e) => handleParamChange('operationalFee', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-mono">Royalty Katalog (%)</Label>
              <Input
                type="number"
                step="0.1"
                value={params.royaltyCatalogPct}
                onChange={(e) => handleParamChange('royaltyCatalogPct', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-mono">Dividen Hima (%)</Label>
              <Input
                type="number"
                step="1"
                value={params.dividendHimaPct}
                onChange={(e) => handleParamChange('dividendHimaPct', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-mono">Dividen Yudha (%)</Label>
              <Input
                type="number"
                step="1"
                value={params.dividendYudhaPct}
                onChange={(e) => handleParamChange('dividendYudhaPct', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Product Economics Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Struktur 9 Produk v5 &amp; Unit Economics</CardTitle>
              <CardDescription>Rincian harga jual v5, eks cetak, HPP, fee penulis, dan Pool PT per unit.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#141414] bg-[#E8E3DA]/60 font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855]">
                  <th className="py-3 px-3">Kode</th>
                  <th className="py-3 px-3">Nama Produk</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3 text-right">Harga Jual</th>
                  <th className="py-3 px-3 text-right">Eks Cetak</th>
                  <th className="py-3 px-3 text-right">HPP Unit</th>
                  <th className="py-3 px-3 text-right">Fee Penulis</th>
                  <th className="py-3 px-3 text-right">Pool PT</th>
                  <th className="py-3 px-3 text-right">Margin PT</th>
                  <th className="py-3 px-3 text-right">BEP (Eks)</th>
                  <th className="py-3 px-3 text-center">Vol. Bln</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8D2C8]">
                {simulation.results.map((r) => (
                  <tr key={r.code} className="hover:bg-[#F7F5F0]">
                    <td className="py-3 px-3 font-mono font-semibold text-[#141414]">{r.code}</td>
                    <td className="py-3 px-3 font-medium text-[#141414]">{r.name}</td>
                    <td className="py-3 px-3 font-mono text-[10px] text-[#5C5855]">{r.category}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">{formatIdr(r.price)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.copies} eks</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5855]">{formatIdr(r.hppUnit)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5855]">{formatIdr(r.feePenulis)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#6B1D2A] font-medium">{formatIdr(r.poolPt)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.marginPct.toFixed(1)}%</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.bepUnits} eks</td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min="0"
                        className="w-16 border border-[#D8D2C8] bg-[#FFFFFF] px-2 py-1 text-center font-mono text-xs"
                        value={volumes[r.code] ?? 0}
                        onChange={(e) => handleVolumeChange(r.code, e.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Financial Breakdown Card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Ringkasan Laporan Bulanan v5</CardTitle>
            <CardDescription>Akumulasi omzet, Pool PT, dan alokasi dividen pemegang saham</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Total Omzet Bulanan</span>
              <span className="font-mono font-semibold text-[#141414]">{formatIdr(simulation.summary.totalGrossRevenue)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Total Pool PT</span>
              <span className="font-mono font-semibold text-[#6B1D2A]">{formatIdr(simulation.summary.totalPoolPt)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Dividen Hima ({params.dividendHimaPct}%)</span>
              <span className="font-mono font-semibold text-[#141414]">{formatIdr(simulation.summary.dividendHima)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#5C5855]">Dividen Yudha ({params.dividendYudhaPct}%)</span>
              <span className="font-mono font-semibold text-[#141414]">{formatIdr(simulation.summary.dividendYudha)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ketentuan Operasional &amp; Format</CardTitle>
            <CardDescription>Catatan kepatuhan Pedoman Resmi Limena Karya Edisi 2026</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#5C5855]">
            <p>• Seluruh 9 produk v5 menggunakan harga dasar fix dan kalkulasi halaman/eksemplar tambahan otomatis.</p>
            <p>• Fee operasional dihitung Rp5.000 per 100 halaman per pesanan.</p>
            <p>• Sertifikat cetak fisik (penerbitan Rp15.000, HKI Rp10.000) tersedia sebagai add-on opsional saat checkout.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
