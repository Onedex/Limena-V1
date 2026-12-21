import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { StatusBadge } from '../ds';

export function AdminKaryaServicesPanel() {
  const queryClient = useQueryClient();

  // Service editor
  const [openSvc, setOpenSvc] = useState(false);
  const [editingSvc, setEditingSvc] = useState<any | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Editorial');
  const [summary, setSummary] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [scopeText, setScopeText] = useState('');
  const [reqText, setReqText] = useState('');
  const [basePriceIdr, setBasePriceIdr] = useState('5000000');
  const [estimatedDays, setEstimatedDays] = useState('14');
  const [isActive, setIsActive] = useState(true);

  // Package dialog
  const [pkgTargetSvc, setPkgTargetSvc] = useState<any | null>(null);
  const [pkgCode, setPkgCode] = useState('');
  const [pkgName, setPkgName] = useState('');
  const [pkgTier, setPkgTier] = useState<'STANDARD' | 'PROFESSIONAL' | 'INSTITUTIONAL'>('STANDARD');
  const [pkgPrice, setPkgPrice] = useState('6500000');
  const [pkgDays, setPkgDays] = useState('14');
  const [pkgFeatures, setPkgFeatures] = useState('');

  // Add-on dialog
  const [openAddon, setOpenAddon] = useState(false);
  const [editingAddon, setEditingAddon] = useState<any | null>(null);
  const [addonServiceId, setAddonServiceId] = useState<string>('');
  const [addonCode, setAddonCode] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonPrice, setAddonPrice] = useState('1500000');
  const [addonDays, setAddonDays] = useState('3');

  const query = useQuery({
    queryKey: ['admin-karya-catalog'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/karya/catalog');
      if (!res.ok) throw new Error('Gagal memuat katalog layanan Limena Karya.');
      return res.json();
    },
  });

  const services: any[] = query.data?.services ?? [];
  const addons: any[] = query.data?.addons ?? [];

  const saveSvcMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const scopeItems = scopeText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const requirementsList = reqText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      const res = await authFetch('/api/admin/karya/services', {
        method: 'POST',
        body: JSON.stringify({
          id: editingSvc?.id,
          code,
          name,
          category,
          summary,
          deliverables,
          scopeItems,
          requirementsList,
          basePriceIdr: Number(basePriceIdr),
          estimatedDays: Number(estimatedDays),
          isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan layanan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Layanan Limena Karya tersimpan.');
      setOpenSvc(false);
      queryClient.invalidateQueries({ queryKey: ['admin-karya-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['services-catalog-full'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addPkgMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/service-packages', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: pkgTargetSvc.id,
          code: pkgCode,
          name: pkgName,
          tier: pkgTier,
          priceIdr: Number(pkgPrice),
          turnaroundDays: Number(pkgDays),
          featuresSummary: pkgFeatures,
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menambahkan paket.');
      return data;
    },
    onSuccess: () => {
      toast.success('Paket layanan ditambahkan.');
      setPkgTargetSvc(null);
      setPkgCode('');
      setPkgName('');
      setPkgFeatures('');
      queryClient.invalidateQueries({ queryKey: ['admin-karya-catalog'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deletePkgMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/service-packages/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus paket.');
    },
    onSuccess: () => {
      toast.success('Paket dihapus.');
      queryClient.invalidateQueries({ queryKey: ['admin-karya-catalog'] });
    },
  });

  const saveAddonMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/karya/addons', {
        method: 'POST',
        body: JSON.stringify({
          id: editingAddon?.id,
          serviceId: addonServiceId ? Number(addonServiceId) : null,
          code: addonCode,
          name: addonName,
          description: addonDesc,
          priceIdr: Number(addonPrice),
          estimatedDays: Number(addonDays),
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan add-on.');
      return data;
    },
    onSuccess: () => {
      toast.success('Add-on layanan tersimpan.');
      setOpenAddon(false);
      queryClient.invalidateQueries({ queryKey: ['admin-karya-catalog'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteAddonMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/karya/addons/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus add-on.');
    },
    onSuccess: () => {
      toast.success('Add-on dihapus.');
      queryClient.invalidateQueries({ queryKey: ['admin-karya-catalog'] });
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl font-normal text-[#141414]">
            Katalog {services.length} Layanan, Paket &amp; Add-on
          </h2>
          <p className="text-xs text-[#5C5855]">
            Seluruh tarif dasar, paket, dan add-on dikelola langsung dari database (tidak hardcoded).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEditingAddon(null);
              setAddonServiceId('');
              setAddonCode('');
              setAddonName('');
              setAddonDesc('');
              setAddonPrice('1500000');
              setAddonDays('3');
              setOpenAddon(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Add-on
          </Button>
          <Button
            variant="default"
            onClick={() => {
              setEditingSvc(null);
              setCode('');
              setName('');
              setCategory('Editorial');
              setSummary('');
              setDeliverables('');
              setScopeText('');
              setReqText('');
              setBasePriceIdr('5000000');
              setEstimatedDays('14');
              setIsActive(true);
              setOpenSvc(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Layanan
          </Button>
        </div>
      </div>

      {/* 9 Services Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {services.map((svc: any) => (
          <div key={svc.id} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-[#5C5855]">
                  {svc.code} · {svc.category}
                </p>
                <h3 className="font-editorial text-xl font-normal text-[#141414]">
                  {svc.name}
                </h3>
              </div>
              <StatusBadge
                status={svc.isActive ? 'ACTIVE' : 'DRAFT'}
                label={svc.isActive ? 'Aktif' : 'Nonaktif'}
                tone={svc.isActive ? 'karya' : 'neutral'}
              />
            </div>
            <p className="text-xs text-[#5C5855] line-clamp-2">{svc.summary}</p>
            <p className="text-xs font-mono text-[#141414] tabular-nums">
              Tarif dasar {formatIdr(svc.basePriceIdr)} · Estimasi {svc.estimatedDays} hari kerja
            </p>
            {(svc.packages ?? []).length > 0 && (
              <div className="border-t border-[#D8D2C8] pt-2 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C5855]">
                  Paket ({svc.packages.length})
                </p>
                {svc.packages.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between text-xs bg-[#F7F5F0] rounded-none px-2.5 py-1.5">
                    <span>
                      <strong className="text-[#141414]">{p.name}</strong> ({p.tier}) —{' '}
                      <span className="tabular-nums">{formatIdr(p.priceIdr)}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Hapus paket ${p.name}`}
                      onClick={() => deletePkgMutation.mutate(p.id)}
                      className="text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingSvc(svc);
                  setCode(svc.code);
                  setName(svc.name);
                  setCategory(svc.category);
                  setSummary(svc.summary);
                  setDeliverables(svc.deliverables);
                  setScopeText((svc.scopeItems ?? []).join('\n'));
                  setReqText((svc.requirementsList ?? []).join('\n'));
                  setBasePriceIdr(String(svc.basePriceIdr));
                  setEstimatedDays(String(svc.estimatedDays));
                  setIsActive(Boolean(svc.isActive));
                  setOpenSvc(true);
                }}
              >
                Edit Layanan &amp; Harga
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPkgTargetSvc(svc)}>
                + Tambah Paket
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Add-ons Management Section */}
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Daftar Add-on Layanan ({addons.length})
            </h3>
            <p className="text-xs text-[#5C5855]">
              Add-on dapat dipasang khusus untuk satu layanan atau berlaku umum.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {addons.map((a: any) => {
            const svc = services.find((s) => s.id === a.serviceId);
            return (
              <div key={a.id} className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#5C5855]">
                      {a.code} · {svc ? svc.name : 'Semua Layanan'}
                    </p>
                    <p className="text-sm font-semibold text-[#141414]">{a.name}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus add-on ${a.name}`}
                    onClick={() => deleteAddonMutation.mutate(a.id)}
                    className="text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[#5C5855]">{a.description}</p>
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="font-mono font-semibold text-[#6B1D2A] tabular-nums">
                    {formatIdr(a.priceIdr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddon(a);
                      setAddonServiceId(a.serviceId ? String(a.serviceId) : '');
                      setAddonCode(a.code);
                      setAddonName(a.name);
                      setAddonDesc(a.description);
                      setAddonPrice(String(a.priceIdr));
                      setAddonDays(String(a.estimatedDays ?? 0));
                      setOpenAddon(true);
                    }}
                    className="font-medium text-[#6B1D2A] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Service Edit Dialog */}
      <Dialog open={openSvc} onOpenChange={setOpenSvc}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSvc ? `Edit Layanan: ${editingSvc.name}` : 'Tambah Layanan Baru'}</DialogTitle>
            <DialogDescription>Perubahan harga dan cakupan langsung diterapkan ke halaman layanan publik.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => saveSvcMutation.mutate(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Kode</Label>
                <Input required value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              <div>
                <Label>Kategori</Label>
                <Input required value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Nama Layanan</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tarif Dasar (IDR)</Label>
                <Input type="number" required min={0} value={basePriceIdr} onChange={(e) => setBasePriceIdr(e.target.value)} />
              </div>
              <div>
                <Label>Estimasi Hari Kerja</Label>
                <Input type="number" required min={1} value={estimatedDays} onChange={(e) => setEstimatedDays(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Deskripsi Ringkas</Label>
              <Textarea required rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
            </div>
            <div>
              <Label>Hasil Akhir (Deliverables)</Label>
              <Textarea required rows={2} value={deliverables} onChange={(e) => setDeliverables(e.target.value)} />
            </div>
            <div>
              <Label>Cakupan Pekerjaan (1 baris per poin)</Label>
              <Textarea rows={3} value={scopeText} onChange={(e) => setScopeText(e.target.value)} />
            </div>
            <div>
              <Label>Persyaratan Pelanggan (1 baris per poin)</Label>
              <Textarea rows={2} value={reqText} onChange={(e) => setReqText(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Layanan aktif ditampilkan ke pelanggan
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpenSvc(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={saveSvcMutation.isPending}>Simpan Layanan</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Package Dialog */}
      <Dialog open={Boolean(pkgTargetSvc)} onOpenChange={(o) => !o && setPkgTargetSvc(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Paket: {pkgTargetSvc?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => addPkgMutation.mutate(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Kode Paket</Label>
                <Input required value={pkgCode} onChange={(e) => setPkgCode(e.target.value)} placeholder="EDT-PRO" />
              </div>
              <div>
                <Label>Tier</Label>
                <SelectInput value={pkgTier} onChange={(e) => setPkgTier(e.target.value as any)}>
                  <option value="STANDARD">STANDARD</option>
                  <option value="PROFESSIONAL">PROFESSIONAL</option>
                  <option value="INSTITUTIONAL">INSTITUTIONAL</option>
                </SelectInput>
              </div>
            </div>
            <div>
              <Label>Nama Paket</Label>
              <Input required value={pkgName} onChange={(e) => setPkgName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Harga Paket (IDR)</Label>
                <Input type="number" required value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} />
              </div>
              <div>
                <Label>Durasi (Hari)</Label>
                <Input type="number" required value={pkgDays} onChange={(e) => setPkgDays(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Ringkasan Fitur Paket</Label>
              <Textarea required rows={2} value={pkgFeatures} onChange={(e) => setPkgFeatures(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPkgTargetSvc(null)}>Batal</Button>
              <Button type="submit" variant="default" disabled={addPkgMutation.isPending}>Tambah Paket</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add-on Dialog */}
      <Dialog open={openAddon} onOpenChange={setOpenAddon}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingAddon ? 'Edit Add-on Layanan' : 'Tambah Add-on Layanan'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => saveAddonMutation.mutate(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Kode Add-on</Label>
                <Input required value={addonCode} onChange={(e) => setAddonCode(e.target.value)} placeholder="ADD-EXT" />
              </div>
              <div>
                <Label>Layanan Terkait</Label>
                <SelectInput value={addonServiceId} onChange={(e) => setAddonServiceId(e.target.value)}>
                  <option value="">Berlaku untuk semua layanan</option>
                  {services.map((s) => (
                    <option key={s.id} value={String(s.id)}>{s.name}</option>
                  ))}
                </SelectInput>
              </div>
            </div>
            <div>
              <Label>Nama Add-on</Label>
              <Input required value={addonName} onChange={(e) => setAddonName(e.target.value)} />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <Textarea required rows={2} value={addonDesc} onChange={(e) => setAddonDesc(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Harga (IDR)</Label>
                <Input type="number" required min={0} value={addonPrice} onChange={(e) => setAddonPrice(e.target.value)} />
              </div>
              <div>
                <Label>Tambahan Hari</Label>
                <Input type="number" required min={0} value={addonDays} onChange={(e) => setAddonDays(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpenAddon(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={saveAddonMutation.isPending}>Simpan Add-on</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
