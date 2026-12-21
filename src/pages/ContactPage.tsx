import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, CheckCircle2, Clock, Mail, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input, Label, SelectInput, Textarea } from '../components/ui/primitives';
import { SeoHead } from '../components/SeoHead';
import { LIMENA_ADDRESS_TIERS, LIMENA_BRAND } from '../design-system/tokens';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.'),
  email: z.string().trim().email('Alamat email tidak valid.'),
  phone: z.string().trim().optional(),
  topic: z.enum([
    'UMUM',
    'REDAKSI_PUSTAKA',
    'LAYANAN_KARYA',
    'PEMESANAN_BUKU',
    'KERJA_SAMA',
  ]),
  subject: z.string().trim().min(4, 'Subjek pesan minimal 4 karakter.'),
  message: z.string().trim().min(15, 'Pesan minimal 15 karakter.'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const [submitting, setSubmitting] = useState(false);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      topic: 'UMUM',
      subject: '',
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim pesan.');
      }
      setTicketCode(data.inquiry.code);
      form.reset();
      toast.success(data.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <SeoHead
        title="Hubungi Kami — PT Lintas Menara Nalar (LIMENA)"
        description="Hubungi redaksi Limena Pustaka, konsultan layanan Limena Karya, atau layanan pelanggan toko buku PT Lintas Menara Nalar di Surabaya."
        canonicalPath="/kontak"
      />

      <div className="max-w-2xl space-y-3 pb-8 border-b border-[#141414]">
        <p className="type-eyebrow">Hubungi Redaksi &amp; Layanan Pelanggan</p>
        <h1 className="type-page-title">Kontak {LIMENA_BRAND.legalEntity}</h1>
        <p className="font-editorial text-lg text-[#5C5855] leading-relaxed">
          Sampaikan pertanyaan mengenai pengiriman naskah, konsultasi penerbitan
          Limena Karya, pengadaan buku perpustakaan, atau kemitraan media.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-5 space-y-6 border border-[#141414] bg-[#FFFFFF] p-8">
          <div className="space-y-5">
            <h2 className="font-editorial text-2xl font-normal text-[#141414] pb-4 border-b border-[#D8D2C8]">
              Kantor &amp; Meja Redaksi
            </h2>
            <dl className="space-y-5 text-sm text-[#5C5855]">
              <div className="flex items-start gap-3">
                <Building2 className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-1" />
                <div>
                  <dt className="type-tech-label text-[#141414]">Perusahaan</dt>
                  <dd className="mt-1">{LIMENA_BRAND.legalEntity} (Penerbit LIMENA)</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-1" />
                <div>
                  <dt className="type-tech-label text-[#141414]">Alamat Resmi</dt>
                  <dd className="mt-1 leading-relaxed">
                    {LIMENA_ADDRESS_TIERS.tier4.value}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-1" />
                <div>
                  <dt className="type-tech-label text-[#141414]">Surat Elektronik</dt>
                  <dd className="mt-1 font-mono text-xs">
                    redaksi@limena.id · karya@limena.id
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-1" />
                <div>
                  <dt className="type-tech-label text-[#141414]">Jam Operasional</dt>
                  <dd className="mt-1">Senin – Jumat, 09.00 – 17.00 WIB</dd>
                </div>
              </div>
            </dl>
          </div>
        </aside>

        <section className="lg:col-span-7 border border-[#D8D2C8] bg-[#FFFFFF] p-8">
          {ticketCode ? (
            <div className="py-8 space-y-4">
              <div className="flex items-center gap-3 text-[#1E4D3B]">
                <CheckCircle2 className="h-6 w-6" />
                <h2 className="font-editorial text-2xl font-normal text-[#141414]">
                  Pesan Berhasil Terkirim
                </h2>
              </div>
              <p className="font-editorial text-base text-[#5C5855] leading-relaxed">
                Terima kasih telah menghubungi LIMENA. Nomor referensi pesan
                Anda adalah{' '}
                <strong className="font-mono text-[#141414]">{ticketCode}</strong>.
                Tim kami akan menanggapi dalam 1–2 hari kerja.
              </p>
              <Button variant="outline" onClick={() => setTicketCode(null)}>
                Kirim Pesan Lainnya
              </Button>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <h2 className="font-editorial text-2xl font-normal text-[#141414] pb-4 border-b border-[#D8D2C8]">
                Formulir Pesan Langsung
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="contact-name">Nama Lengkap</Label>
                  <Input
                    id="contact-name"
                    placeholder="Nama lengkap Anda"
                    {...form.register('name')}
                  />
                  {form.formState.errors.name && (
                    <p className="mt-1 text-xs text-[#6B1D2A]">
                      {form.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="contact-email">Alamat Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="nama@email.com"
                    {...form.register('email')}
                  />
                  {form.formState.errors.email && (
                    <p className="mt-1 text-xs text-[#6B1D2A]">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="contact-phone">Telepon / WhatsApp (Opsional)</Label>
                  <Input
                    id="contact-phone"
                    placeholder="0812..."
                    {...form.register('phone')}
                  />
                </div>
                <div>
                  <Label htmlFor="contact-topic">Divisi Tujuan</Label>
                  <SelectInput id="contact-topic" {...form.register('topic')}>
                    <option value="UMUM">Informasi Umum LIMENA</option>
                    <option value="REDAKSI_PUSTAKA">
                      Redaksi &amp; Naskah Limena Pustaka
                    </option>
                    <option value="LAYANAN_KARYA">
                      Layanan &amp; Cetak Limena Karya
                    </option>
                    <option value="PEMESANAN_BUKU">
                      Pemesanan Buku &amp; Pengadaan
                    </option>
                    <option value="KERJA_SAMA">
                      Kerja Sama &amp; Media
                    </option>
                  </SelectInput>
                </div>
              </div>

              <div>
                <Label htmlFor="contact-subject">Subjek</Label>
                <Input
                  id="contact-subject"
                  placeholder="Ringkasan topik pesan"
                  {...form.register('subject')}
                />
                {form.formState.errors.subject && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.subject.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="contact-message">Isi Pesan</Label>
                <Textarea
                  id="contact-message"
                  rows={5}
                  placeholder="Tuliskan pertanyaan atau kebutuhan penerbitan Anda..."
                  {...form.register('message')}
                />
                {form.formState.errors.message && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.message.message}
                  </p>
                )}
              </div>

              <Button type="submit" variant="default" size="lg" disabled={submitting}>
                {submitting ? 'Mengirim pesan...' : 'Kirim Pesan'}
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
