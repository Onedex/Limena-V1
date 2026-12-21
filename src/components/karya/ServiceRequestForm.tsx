import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, Lock, Send } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import { isGhostwritingService } from '../../lib/karyaDomain';
import {
  calculateOrderTotal,
  humanizeServiceCopy,
  mapDbPackageCodeToV5Id,
} from '../../lib/karyaScheme';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';

export interface KaryaServiceOption {
  id: number;
  slug: string;
  code: string;
  name: string;
  category: string;
  basePriceIdr: number;
  estimatedDays: number;
  isGhostwriting?: boolean;
  packages?: Array<{
    id: string;
    code?: string;
    name: string;
    tier: string;
    priceIdr: number;
    turnaroundDays: number;
  }>;
  addons?: Array<{
    id: string;
    code?: string;
    name: string;
    description: string;
    priceIdr: number;
    estimatedDays: number;
  }>;
}

export interface ServiceRequestPrefill {
  serviceId?: number;
  packageId?: string;
  pageCountEstimate?: string;
  extraCopies?: number;
  selectedAddonIds?: string[];
}

interface ServiceRequestFormProps {
  services: KaryaServiceOption[];
  selectedServiceId?: number;
  prefill?: ServiceRequestPrefill | null;
  onSuccess?: (created: any) => void;
  compact?: boolean;
}

export function ServiceRequestForm({
  services,
  selectedServiceId,
  prefill,
  onSuccess,
  compact = false,
}: ServiceRequestFormProps) {
  const { isAuthenticated, dbUser } = useAuth();
  const [serviceId, setServiceId] = useState<number>(
    selectedServiceId || services[0]?.id || 1,
  );
  const [packageId, setPackageId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [extraCopies, setExtraCopies] = useState<string>('0');

  const [contactName, setContactName] = useState(dbUser?.name || '');
  const [contactEmail, setContactEmail] = useState(dbUser?.email || '');
  const [contactPhone, setContactPhone] = useState(dbUser?.phone || '');
  const [projectTitle, setProjectTitle] = useState('');
  const [requirements, setRequirements] = useState('');
  const [targetOutcome, setTargetOutcome] = useState('');
  const [wordCountEstimate, setWordCountEstimate] = useState('');
  const [pageCountEstimate, setPageCountEstimate] = useState('');
  const [targetDeadline, setTargetDeadline] = useState('');
  const [referencesText, setReferencesText] = useState('');

  // Ghostwriting-specific state
  const [bookIdea, setBookIdea] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [writingGoal, setWritingGoal] = useState('');
  const [interviewNeeded, setInterviewNeeded] = useState(true);
  const [interviewNotes, setInterviewNotes] = useState('');
  const [gwReferences, setGwReferences] = useState('');
  const [gwTargetWords, setGwTargetWords] = useState('35000');
  const [researchNeeded, setResearchNeeded] = useState(true);
  const [researchNotes, setResearchNotes] = useState('');

  const [uploadedAssetId, setUploadedAssetId] = useState<number | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (selectedServiceId && selectedServiceId > 0) {
      setServiceId(selectedServiceId);
      if (!prefill || prefill.serviceId !== selectedServiceId) {
        setPackageId('');
        setSelectedAddonIds([]);
      }
    }
  }, [selectedServiceId, prefill]);

  useEffect(() => {
    if (prefill) {
      if (prefill.serviceId && prefill.serviceId > 0) setServiceId(prefill.serviceId);
      if (prefill.packageId !== undefined) setPackageId(prefill.packageId);
      if (prefill.pageCountEstimate !== undefined) setPageCountEstimate(prefill.pageCountEstimate);
      if (prefill.extraCopies !== undefined) setExtraCopies(String(prefill.extraCopies));
      if (prefill.selectedAddonIds) setSelectedAddonIds(prefill.selectedAddonIds);
    }
  }, [prefill]);

  useEffect(() => {
    if (dbUser) {
      setContactName((prev) => prev || dbUser.name || '');
      setContactEmail((prev) => prev || dbUser.email || '');
      setContactPhone((prev) => prev || dbUser.phone || '');
    }
  }, [dbUser]);

  const activeService = services.find((s) => s.id === serviceId) ?? services[0];
  const isGw = activeService
    ? Boolean(activeService.isGhostwriting || isGhostwritingService(activeService))
    : false;

  const selectedPkg = activeService?.packages?.find((p) => p.id === packageId);
  const v5ProductId =
    mapDbPackageCodeToV5Id(selectedPkg?.code) ??
    (activeService?.code === 'LK-NRK' ? 'LK-SRV-NRK' : null);

  const selectedAddons = (activeService?.addons ?? []).filter((a) =>
    selectedAddonIds.includes(a.id),
  );
  const certPubPhysical = selectedAddons.some(
    (a) => a.code === 'ADD-CERT-PUB' || a.name.toLowerCase().includes('penerbitan'),
  );
  const certHkiPhysical = selectedAddons.some(
    (a) => a.code === 'ADD-CERT-HKI' || a.name.toLowerCase().includes('hki'),
  );
  const v5Estimate = v5ProductId
    ? calculateOrderTotal({
        productId: v5ProductId,
        pages: Number(pageCountEstimate) > 0 ? Number(pageCountEstimate) : 100,
        extraCopies: Number(extraCopies) > 0 ? Number(extraCopies) : 0,
        certPubPhysical,
        certHkiPhysical,
      })
    : null;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAuthenticated) {
      toast.error('Silakan masuk terlebih dahulu untuk mengunggah dokumen.');
      return;
    }
    try {
      const res = await authFetch('/api/files', {
        method: 'POST',
        body: JSON.stringify({
          originalName: file.name,
          mimeType: file.type || 'application/pdf',
          sizeBytes: file.size,
          entityType: 'SERVICE_REQUEST',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah dokumen.');
      setUploadedAssetId(data.file.id);
      setUploadedFileName(data.file.originalName);
      toast.success(`File "${data.file.originalName}" siap dilampirkan.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Silakan masuk terlebih dahulu untuk mengirim permintaan layanan.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch('/api/karya/requests', {
        method: 'POST',
        body: JSON.stringify({
          serviceId,
          packageId: packageId || null,
          selectedAddonIds,
          contactName,
          contactEmail,
          contactPhone: contactPhone || null,
          projectTitle,
          requirements,
          targetOutcome: targetOutcome || null,
          wordCountEstimate: wordCountEstimate ? Number(wordCountEstimate) : null,
          pageCountEstimate: pageCountEstimate ? Number(pageCountEstimate) : null,
          targetDeadline: targetDeadline || null,
          referencesText: referencesText || null,
          supportingFileAssetId: uploadedAssetId,
          ghostwritingBrief: isGw
            ? {
                bookIdea,
                targetAudience,
                writingGoal,
                interviewNeeded,
                interviewNotes: interviewNotes || undefined,
                references: gwReferences || referencesText || undefined,
                targetWordCount: gwTargetWords ? Number(gwTargetWords) : undefined,
                researchNeeded,
                researchNotes: researchNotes || undefined,
              }
            : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim permintaan layanan.');

      toast.success(
        `Permintaan ${data.serviceRequest.code} terkirim. Tim Limena Karya akan meninjau sebelum menerbitkan quotation.`,
      );
      setProjectTitle('');
      setRequirements('');
      setTargetOutcome('');
      setReferencesText('');
      setBookIdea('');
      setTargetAudience('');
      setWritingGoal('');
      setInterviewNotes('');
      setGwReferences('');
      setResearchNotes('');
      setUploadedAssetId(null);
      setUploadedFileName('');
      setSelectedAddonIds([]);
      onSuccess?.(data.serviceRequest);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!isAuthenticated && (
        <div className="rounded-xl border border-[#6B1D2A]/20 bg-[#F7F5F0] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#141414]">
          <span className="inline-flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#6B1D2A] shrink-0" />
            Masuk dengan akun Anda agar permintaan layanan tersimpan di Portal Pelanggan.
          </span>
          <Button size="sm" variant="default" className="rounded-full" asChild>
            <Link to="/login">Masuk / Daftar</Link>
          </Button>
        </div>
      )}

      <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
        <div className={compact ? '' : 'sm:col-span-2'}>
          <Label htmlFor="karya-svc-select">Jenis Layanan Limena Karya</Label>
          <SelectInput
            id="karya-svc-select"
            value={String(serviceId)}
            onChange={(e) => {
              setServiceId(Number(e.target.value));
              setPackageId('');
              setSelectedAddonIds([]);
            }}
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {humanizeServiceCopy(s.name)} — Mulai {formatIdr(s.basePriceIdr)}
              </option>
            ))}
          </SelectInput>
        </div>

        {(activeService?.packages?.length ?? 0) > 0 && (
          <div className={compact ? '' : 'sm:col-span-2'}>
            <Label htmlFor="karya-pkg-select">Pilihan Paket (Opsional)</Label>
            <SelectInput
              id="karya-pkg-select"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
            >
              <option value="">Penawaran kustom sesuai kebutuhan proyek</option>
              {activeService!.packages!.map((p) => (
                <option key={p.id} value={p.id}>
                  {humanizeServiceCopy(p.name)} ({humanizeServiceCopy(p.tier)}) — {formatIdr(p.priceIdr)} · ±{p.turnaroundDays} hari
                </option>
              ))}
            </SelectInput>
          </div>
        )}

        <div>
          <Label htmlFor="karya-name">Nama Lengkap *</Label>
          <Input
            id="karya-name"
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Nama lengkap Anda"
          />
        </div>
        <div>
          <Label htmlFor="karya-email">Email Aktif *</Label>
          <Input
            id="karya-email"
            type="email"
            required
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="nama@domain.com"
          />
        </div>
        <div>
          <Label htmlFor="karya-phone">Nomor Telepon / WhatsApp</Label>
          <Input
            id="karya-phone"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="08xxxxxxxxxx"
          />
        </div>
        <div>
          <Label htmlFor="karya-deadline">Target Deadline</Label>
          <Input
            id="karya-deadline"
            type="date"
            value={targetDeadline}
            onChange={(e) => setTargetDeadline(e.target.value)}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="karya-title">Judul Proyek / Buku *</Label>
        <Input
          id="karya-title"
          required
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          placeholder="Contoh: Biografi 25 Tahun Perjalanan Wirausaha"
        />
      </div>

      <div>
        <Label htmlFor="karya-req">Deskripsi Kebutuhan *</Label>
        <Textarea
          id="karya-req"
          required
          rows={3}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          placeholder="Jelaskan kondisi naskah saat ini, gaya bahasa, spesifikasi cetak, atau kebutuhan khusus lainnya..."
        />
      </div>

      <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-3 gap-4'}>
        <div>
          <Label htmlFor="karya-outcome">Target Hasil</Label>
          <Input
            id="karya-outcome"
            value={targetOutcome}
            onChange={(e) => setTargetOutcome(e.target.value)}
            placeholder="Mis: PDF siap cetak + EPUB"
          />
        </div>
        <div>
          <Label htmlFor="karya-words">Estimasi Kata</Label>
          <Input
            id="karya-words"
            type="number"
            min={0}
            value={wordCountEstimate}
            onChange={(e) => setWordCountEstimate(e.target.value)}
            placeholder="Contoh: 35000"
          />
        </div>
        <div>
          <Label htmlFor="karya-pages">Estimasi Halaman</Label>
          <Input
            id="karya-pages"
            type="number"
            min={0}
            value={pageCountEstimate}
            onChange={(e) => setPageCountEstimate(e.target.value)}
            placeholder="Contoh: 200"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="karya-refs">Referensi Buku / Gaya Visual</Label>
        <Textarea
          id="karya-refs"
          rows={2}
          value={referencesText}
          onChange={(e) => setReferencesText(e.target.value)}
          placeholder="Tautan, judul buku pembanding, atau referensi gaya penulisan/desain..."
        />
      </div>

      {/* Add-ons selectable from DB */}
      {(activeService?.addons?.length ?? 0) > 0 && (
        <div className="space-y-2 border border-[#D8D2C8] bg-[#F7F5F0] p-4">
          <p className="type-tech-label text-[#141414]">
            Add-on Sertifikat Fisik Opsional (Sertifikat Digital Sudah Termasuk)
          </p>
          <div className="space-y-2">
            {activeService!.addons!.map((addon) => (
              <label
                key={addon.id}
                className="flex items-start justify-between gap-3 text-xs bg-[#FFFFFF] border border-[#D8D2C8] p-3 cursor-pointer hover:border-[#141414] transition-colors"
              >
                <span className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={selectedAddonIds.includes(addon.id)}
                    onChange={() => toggleAddon(addon.id)}
                    className="mt-0.5 accent-[#6B1D2A]"
                  />
                  <span>
                    <strong className="text-[#141414] block">{addon.name}</strong>
                    <span className="text-[#5C5855]">{addon.description}</span>
                  </span>
                </span>
                <span className="font-mono font-semibold text-[#6B1D2A] whitespace-nowrap tabular-nums">
                  +{formatIdr(addon.priceIdr)}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {v5Estimate && (
        <div className="border border-[#141414] bg-[#FFFFFF] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between border-b border-[#D8D2C8] pb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A] font-semibold">
              Estimasi Otomatis Katalog v5 ({v5Estimate.product.sku})
            </span>
            <span className="font-mono text-[10px] text-[#5C5855]">
              {v5Estimate.totalCopies} eks cetak · {v5Estimate.pages} hal
            </span>
          </div>
          <div className="flex justify-between text-[#5C5855]">
            <span>Harga Dasar ({v5Estimate.product.name})</span>
            <span className="font-mono tabular-nums text-[#141414]">{formatIdr(v5Estimate.product.price)}</span>
          </div>
          {v5Estimate.addonPagesCost > 0 && (
            <div className="flex justify-between text-[#5C5855]">
              <span>Add-on Halaman ({v5Estimate.blocks} blok × 100 hal)</span>
              <span className="font-mono tabular-nums text-[#141414]">+{formatIdr(v5Estimate.addonPagesCost)}</span>
            </div>
          )}
          {v5Estimate.narakaryaPagesCost > 0 && (
            <div className="flex justify-between text-[#5C5855]">
              <span>Kelebihan Halaman Ghostwriting ({v5Estimate.extraPages} hal × Rp1.000)</span>
              <span className="font-mono tabular-nums text-[#141414]">+{formatIdr(v5Estimate.narakaryaPagesCost)}</span>
            </div>
          )}
          {v5Estimate.extraCopiesCost > 0 && (
            <div className="flex justify-between text-[#5C5855]">
              <span>Tambahan Cetak ({v5Estimate.extraCopies} eks)</span>
              <span className="font-mono tabular-nums text-[#141414]">+{formatIdr(v5Estimate.extraCopiesCost)}</span>
            </div>
          )}
          {v5Estimate.certsCost > 0 && (
            <div className="flex justify-between text-[#5C5855]">
              <span>Add-on Sertifikat Fisik</span>
              <span className="font-mono tabular-nums text-[#141414]">+{formatIdr(v5Estimate.certsCost)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-[#141414] font-semibold text-sm">
            <span className="text-[#141414]">Estimasi Total</span>
            <span className="font-mono tabular-nums text-[#6B1D2A]">{formatIdr(v5Estimate.total)}</span>
          </div>
        </div>
      )}

      {/* Ghostwriting-specific mandatory section */}
      {isGw && (
        <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#F7F5F0] p-5 space-y-4">
          <div>
            <p className="type-eyebrow">Brief Khusus Layanan Ghostwriting</p>
            <p className="text-xs text-[#5C5855] mt-1">
              Seluruh hak cipta dan kredit penulis akan diatur secara tertulis
              di dalam kontrak kerja sama — tidak otomatis berpindah tanpa
              persetujuan tertulis.
            </p>
          </div>

          <div>
            <Label htmlFor="gw-idea">Ide Buku Utama *</Label>
            <Textarea
              id="gw-idea"
              required={isGw}
              rows={3}
              value={bookIdea}
              onChange={(e) => setBookIdea(e.target.value)}
              placeholder="Ceritakan premis, topik utama, dan kisah atau gagasan yang ingin diangkat..."
            />
          </div>

          <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
            <div>
              <Label htmlFor="gw-audience">Target Pembaca *</Label>
              <Input
                id="gw-audience"
                required={isGw}
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Mis: Pemimpin bisnis, profesional muda"
              />
            </div>
            <div>
              <Label htmlFor="gw-words">Target Jumlah Kata</Label>
              <Input
                id="gw-words"
                type="number"
                min={1000}
                value={gwTargetWords}
                onChange={(e) => setGwTargetWords(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="gw-goal">Tujuan Penulisan Buku *</Label>
            <Input
              id="gw-goal"
              required={isGw}
              value={writingGoal}
              onChange={(e) => setWritingGoal(e.target.value)}
              placeholder="Mis: Dokumentasi kepemimpinan, branding institusi, edukasi publik"
            />
          </div>

          <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
            <div className="space-y-2 border border-[#D8D2C8] bg-[#FFFFFF] p-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#141414] cursor-pointer">
                <input
                  type="checkbox"
                  checked={interviewNeeded}
                  onChange={(e) => setInterviewNeeded(e.target.checked)}
                  className="accent-[#6B1D2A]"
                />
                Memerlukan sesi wawancara
              </label>
              <Input
                value={interviewNotes}
                onChange={(e) => setInterviewNotes(e.target.value)}
                placeholder="Jumlah narasumber / jadwal pilihan"
              />
            </div>
            <div className="space-y-2 border border-[#D8D2C8] bg-[#FFFFFF] p-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#141414] cursor-pointer">
                <input
                  type="checkbox"
                  checked={researchNeeded}
                  onChange={(e) => setResearchNeeded(e.target.checked)}
                  className="accent-[#6B1D2A]"
                />
                Memerlukan riset literatur/data
              </label>
              <Input
                value={researchNotes}
                onChange={(e) => setResearchNotes(e.target.value)}
                placeholder="Ruang lingkup riset yang diharapkan"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="gw-refs">Referensi Narasumber / Dokumen Pendukung</Label>
            <Textarea
              id="gw-refs"
              rows={2}
              value={gwReferences}
              onChange={(e) => setGwReferences(e.target.value)}
              placeholder="Cantumkan sumber riset, artikel terdahulu, atau buku referensi utama..."
            />
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="karya-file">File Pendukung (PDF / DOCX, Opsional)</Label>
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="karya-file"
            className="inline-flex items-center gap-2 border border-[#D8D2C8] bg-[#F7F5F0] px-3.5 py-2 text-xs font-medium text-[#141414] hover:border-[#141414] cursor-pointer transition-colors"
          >
            <FileUp className="h-4 w-4" />
            Unggah Dokumen Pendukung
          </label>
          <input
            id="karya-file"
            type="file"
            accept=".pdf,.doc,.docx,.txt"
            className="sr-only"
            onChange={handleUploadFile}
          />
          <span className="text-xs text-[#5C5855] truncate max-w-xs">
            {uploadedFileName || 'Brief, outline, atau contoh naskah awal'}
          </span>
        </div>
      </div>

      <Button
        type="submit"
        variant="default"
        size="lg"
        className="w-full"
        disabled={submitting || !isAuthenticated}
      >
        <Send className="h-4 w-4" />
        {submitting
          ? 'Mengirim Permintaan...'
          : isGw
            ? 'Ajukan Proyek Ghostwriting'
            : `Ajukan Layanan ${activeService?.name || ''}`}
      </Button>
    </form>
  );
}
