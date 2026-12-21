import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Activity, Archive, Download, MailCheck, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { authFetch } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { formatIdr } from '../../lib/domain';
import { ACCOUNT_STATUS_LABELS, type AccountStatus } from '../../lib/authDomain';
import {
  PRODUCTION_WORKFLOW_STAGE_LABELS,
  PRODUCTION_WORKFLOW_STAGES,
} from '../../lib/productionDomain';
import { filterAndPaginateRecords, serializeCsvRows } from '../../lib/adminDomain';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  DataTable,
  FileUploader,
  Pagination,
  SearchBar,
  StatusBadge,
} from '../ds';
import { uploadAdminFile } from './adminUpload';

export function AdminArticlesModule() {
  const { hasPermission } = useAuth();
  const canPublish = hasPermission('cms:publish');
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<any | null>(null);
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Esai Redaksi');
  const [imprintCode, setImprintCode] = useState<'PUSTAKA' | 'KARYA'>('PUSTAKA');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [readMinutes, setReadMinutes] = useState('5');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [newCatName, setNewCatName] = useState('');

  const query = useQuery({
    queryKey: ['admin-cms'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/cms');
      if (!res.ok) throw new Error('Gagal memuat data artikel & CMS.');
      return res.json();
    },
  });

  const saveArticleMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch(
        editing ? `/api/admin/cms/articles/${editing.id}` : '/api/admin/cms/articles',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({
            title,
            category,
            imprintCode,
            excerpt,
            body,
            coverImageUrl: coverImageUrl || null,
            readMinutes: Number(readMinutes),
            isFeatured,
            isPublished,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan artikel.');
      return data;
    },
    onSuccess: () => {
      toast.success('Artikel berhasil disimpan.');
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-cms'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const archiveArticleMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/cms/articles/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mengarsipkan artikel.');
    },
    onSuccess: () => {
      toast.success('Artikel diarsipkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-cms'] });
    },
  });

  const addCatMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/cms/article-categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName }),
      });
      if (!res.ok) throw new Error('Gagal menambah kategori artikel.');
    },
    onSuccess: () => {
      setNewCatName('');
      toast.success('Kategori artikel ditambahkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-cms'] });
    },
  });

  const delCatMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/cms/article-categories/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus kategori.');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-cms'] }),
  });

  const paged = useMemo(
    () =>
      filterAndPaginateRecords(query.data?.articles ?? [], {
        search,
        searchFields: [(a: any) => a.title, (a: any) => a.category, (a: any) => a.authorName],
        page,
        pageSize: 8,
      }),
    [query.data?.articles, search, page],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Cari judul artikel atau kategori..." className="sm:max-w-sm" />
        {canPublish && (
          <Button
            variant="default"
            onClick={() => {
              setEditing(null);
              setTitle('');
              setCategory(query.data?.articleCategories?.[0]?.name ?? 'Esai Redaksi');
              setImprintCode('PUSTAKA');
              setExcerpt('');
              setBody('');
              setCoverImageUrl('');
              setReadMinutes('5');
              setIsFeatured(false);
              setIsPublished(true);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tulis Artikel
          </Button>
        )}
      </div>

      <DataTable
        loading={query.isLoading}
        data={paged.items}
        rowKey={(a: any) => a.id}
        columns={[
          {
            key: 'title',
            header: 'Judul & Penulis',
            render: (a: any) => (
              <div>
                <p className="font-semibold text-[#141414]">{a.title}</p>
                <p className="text-xs text-[#5C5855]">{a.category} · {a.imprintCode} · {a.authorName}</p>
              </div>
            ),
          },
          { key: 'read', header: 'Durasi', render: (a: any) => <span className="font-mono text-xs">{a.readMinutes} mnt</span> },
          {
            key: 'status',
            header: 'Status',
            render: (a: any) => (
              <StatusBadge
                status={a.isPublished ? 'ACTIVE' : 'DRAFT'}
                label={a.isPublished ? 'Terbit' : 'Draf'}
                tone={a.isPublished ? 'karya' : 'gold'}
              />
            ),
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (a: any) =>
              canPublish ? (
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(a);
                      setTitle(a.title);
                      setCategory(a.category);
                      setImprintCode(a.imprintCode || 'PUSTAKA');
                      setExcerpt(a.excerpt);
                      setBody(a.body);
                      setCoverImageUrl(a.coverImageUrl || '');
                      setReadMinutes(String(a.readMinutes || 5));
                      setIsFeatured(Boolean(a.isFeatured));
                      setIsPublished(Boolean(a.isPublished));
                      setOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => archiveArticleMutation.mutate(a.id)}>
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : null,
          },
        ]}
      />
      <Pagination currentPage={paged.page} totalPages={paged.totalPages} totalItems={paged.total} onPageChange={setPage} />

      <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-editorial text-lg font-normal text-[#141414]">Kategori Artikel</h3>
          {canPublish && (
            <form onSubmit={(e) => addCatMutation.mutate(e)} className="flex gap-2">
              <Input
                required
                placeholder="Nama kategori baru..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="h-9 text-xs w-52"
              />
              <Button type="submit" size="sm" variant="outline">Tambah</Button>
            </form>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(query.data?.articleCategories ?? []).map((cat: any) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-2 rounded-none border border-[#D8D2C8] bg-[#F7F5F0] px-3 py-1.5 text-xs text-[#141414]"
            >
              {cat.name}
              {canPublish && (
                <button
                  type="button"
                  onClick={() => delCatMutation.mutate(cat.id)}
                  className="text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit Artikel' : 'Tulis Artikel Baru'}</DialogTitle></DialogHeader>
          <form onSubmit={(e) => saveArticleMutation.mutate(e)} className="space-y-4">
            <div><Label>Judul Artikel</Label><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Kategori</Label>
                <SelectInput value={category} onChange={(e) => setCategory(e.target.value)}>
                  {(query.data?.articleCategories ?? []).map((c: any) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <Label>Imprint</Label>
                <SelectInput value={imprintCode} onChange={(e) => setImprintCode(e.target.value as any)}>
                  <option value="PUSTAKA">PUSTAKA</option>
                  <option value="KARYA">KARYA</option>
                </SelectInput>
              </div>
              <div>
                <Label>Menit Baca</Label>
                <Input type="number" min={1} value={readMinutes} onChange={(e) => setReadMinutes(e.target.value)} />
              </div>
            </div>
            <div><Label>Ringkasan / Excerpt</Label><Textarea required rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} /></div>
            <div><Label>Isi Artikel</Label><Textarea required rows={6} value={body} onChange={(e) => setBody(e.target.value)} /></div>
            <div><Label>URL Gambar Sampul (Opsional)</Label><Input value={coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} /></div>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                Terbitkan
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                Artikel Pilihan
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={saveArticleMutation.isPending}>Simpan Artikel</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminMediaLibraryModule() {
  const { hasPermission } = useAuth();
  const canPublish = hasPermission('cms:publish');
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);

  const query = useQuery({
    queryKey: ['admin-media'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/media');
      if (!res.ok) throw new Error('Gagal memuat pustaka media.');
      return res.json();
    },
  });

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      await uploadAdminFile(file, 'MEDIA');
      toast.success('Berkas berhasil diunggah ke pustaka media.');
      queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const archiveMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mengarsipkan media.');
    },
    onSuccess: () => {
      toast.success('Aset media diarsipkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    },
  });

  return (
    <div className="space-y-6">
      {canPublish && (
        <FileUploader
          label="Unggah Aset Baru ke Media Library"
          accept="image/*,.pdf,.epub,.docx"
          maxSizeMb={10}
          uploading={uploading}
          onFileSelect={handleUpload}
          helperText="Gambar, PDF, EPUB, atau dokumen redaksi hingga 10 MB."
        />
      )}

      <DataTable
        loading={query.isLoading}
        data={query.data?.media ?? []}
        rowKey={(m: any) => m.id}
        emptyTitle="Belum ada aset media tersimpan"
        columns={[
          {
            key: 'name',
            header: 'Berkas',
            render: (m: any) => (
              <div className="flex items-center gap-3">
                {String(m.mimeType).startsWith('image/') && (
                  <img
                    src={`/api/files/${m.id}/content`}
                    alt={m.originalName}
                    className="h-10 w-10 rounded-none object-cover border border-[#D8D2C8] shrink-0"
                  />
                )}
                <div>
                  <p className="font-medium text-[#141414]">{m.originalName}</p>
                  <p className="text-xs font-mono text-[#5C5855]">{m.entityType} · {m.mimeType}</p>
                </div>
              </div>
            ),
          },
          { key: 'size', header: 'Ukuran', align: 'right', render: (m: any) => <span className="font-mono text-xs">{Math.max(1, Math.round(m.sizeBytes / 1024))} KB</span> },
          { key: 'provider', header: 'Penyimpanan', render: (m: any) => <span className="font-mono text-xs text-[#5C5855]">{m.storageProvider}</span> },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (m: any) => (
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(`/api/files/${m.id}/content`);
                    toast.success('Tautan aset disalin.');
                  }}
                >
                  Salin URL
                </Button>
                {canPublish && (
                  <Button size="sm" variant="destructive" onClick={() => archiveMutation.mutate(m.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AdminUsersModule() {
  const { accountType } = useAuth();
  const isSuperadmin = accountType === 'SUPERADMIN';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openCreateWriter, setOpenCreateWriter] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [penName, setPenName] = useState('');
  const [phone, setPhone] = useState('');
  const [expertise, setExpertise] = useState('');
  const [invitePreview, setInvitePreview] = useState<{
    email: string;
    url: string;
  } | null>(null);

  const [activityTarget, setActivityTarget] = useState<any | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-v1-managed-users'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/users');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar pengguna.');
      return data;
    },
  });

  const activityQuery = useQuery({
    queryKey: ['admin-user-activity', activityTarget?.id],
    enabled: Boolean(activityTarget),
    queryFn: async () => {
      const res = await authFetch(`/api/admin/users/${activityTarget.id}/activity`);
      if (!res.ok) throw new Error('Gagal memuat log aktivitas.');
      return res.json();
    },
  });

  const createWriterMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/v1/admin/writers', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          penName: penName || undefined,
          phone: phone || undefined,
          expertise: expertise || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat akun Writer.');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Akun Writer dibuat dan undangan aktivasi telah diterbitkan.');
      setInvitePreview({
        email: data.user.email,
        url: data.invitation.activationUrlPreview,
      });
      setOpenCreateWriter(false);
      setName('');
      setEmail('');
      setPenName('');
      setPhone('');
      setExpertise('');
      queryClient.invalidateQueries({ queryKey: ['admin-v1-managed-users'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resendInviteMutation = useMutation({
    mutationFn: async (user: any) => {
      const res = await authFetch(`/api/v1/admin/users/${user.id}/resend-invitation`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim ulang undangan.');
      return { user, data };
    },
    onSuccess: ({ user, data }) => {
      toast.success(`Undangan aktivasi baru diterbitkan untuk ${user.email}.`);
      setInvitePreview({
        email: user.email,
        url: data.invitation.activationUrlPreview,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-v1-managed-users'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: number;
      status: 'ACTIVE' | 'SUSPENDED';
    }) => {
      const res = await authFetch(`/api/v1/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status akun.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status akun pengguna diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['admin-v1-managed-users'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const paged = useMemo(
    () =>
      filterAndPaginateRecords(usersQuery.data?.users ?? [], {
        search,
        searchFields: [
          (u: any) => u.name,
          (u: any) => u.email,
          (u: any) => u.accountType,
        ],
        page,
        pageSize: 10,
      }),
    [usersQuery.data?.users, search, page],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Cari nama, email, atau tipe akun..."
          className="sm:max-w-sm"
        />
        <div className="flex flex-wrap gap-2">
          {isSuperadmin && (
            <Button variant="outline" asChild>
              <Link to="/superadmin">Kelola Admin &amp; RBAC di Console Superadmin</Link>
            </Button>
          )}
          <Button variant="default" onClick={() => setOpenCreateWriter(true)}>
            <Plus className="h-4 w-4" />
            Undang Penulis (Writer)
          </Button>
        </div>
      </div>

      {invitePreview && (
        <div className="border border-[#141414] border-l-4 border-l-[#6B1D2A] bg-[#FFFFFF] p-4 text-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[#141414]">
              Tautan Aktivasi Writer ({invitePreview.email}):
            </p>
            <p className="font-mono text-[#6B1D2A] break-all mt-0.5">
              {invitePreview.url}
            </p>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link to={invitePreview.url}>Buka Link</Link>
          </Button>
        </div>
      )}

      <DataTable
        loading={usersQuery.isLoading}
        data={paged.items}
        rowKey={(u: any) => u.id}
        columns={[
          {
            key: 'name',
            header: 'Pengguna',
            render: (u: any) => (
              <div>
                <p className="font-semibold text-[#141414]">{u.name}</p>
                <p className="text-xs text-[#5C5855] font-mono">{u.email}</p>
              </div>
            ),
          },
          {
            key: 'accountType',
            header: 'Jenis Akun',
            render: (u: any) => (
              <div className="text-xs">
                <span className="font-mono font-semibold text-[#141414]">
                  {u.accountType}
                </span>
                {u.departmentCode && (
                  <p className="text-[11px] text-[#5C5855]">{u.departmentCode}</p>
                )}
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status Akun',
            render: (u: any) => (
              <StatusBadge
                status={u.accountStatus || (u.isActive ? 'ACTIVE' : 'INACTIVE')}
                label={
                  ACCOUNT_STATUS_LABELS[(u.accountStatus as AccountStatus) || 'ACTIVE'] ||
                  u.accountStatus
                }
                tone={
                  u.accountStatus === 'ACTIVE'
                    ? 'karya'
                    : u.accountStatus === 'INVITATION_SENT'
                      ? 'gold'
                      : 'coral'
                }
              />
            ),
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (u: any) => (
              <div className="flex flex-wrap justify-end gap-2">
                {u.accountType === 'WRITER' && u.accountStatus === 'INVITATION_SENT' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => resendInviteMutation.mutate(u)}
                  >
                    <MailCheck className="h-3.5 w-3.5" />
                    Kirim Ulang
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setActivityTarget(u)}>
                  <Activity className="h-3.5 w-3.5" />
                  Aktivitas
                </Button>
                <Button
                  size="sm"
                  variant={u.accountStatus === 'ACTIVE' ? 'destructive' : 'karya'}
                  onClick={() =>
                    statusMutation.mutate({
                      id: u.id,
                      status: u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                    })
                  }
                >
                  {u.accountStatus === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan'}
                </Button>
              </div>
            ),
          },
        ]}
      />
      <Pagination
        currentPage={paged.page}
        totalPages={paged.totalPages}
        totalItems={paged.total}
        onPageChange={setPage}
      />

      <Dialog open={openCreateWriter} onOpenChange={setOpenCreateWriter}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat &amp; Undang Akun Writer</DialogTitle>
            <DialogDescription>
              Email Writer tidak boleh sama dengan email Customer yang sudah terdaftar. Sistem akan menerbitkan tautan aktivasi sekali pakai.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => createWriterMutation.mutate(e)} className="space-y-4">
            <div>
              <Label>Nama Lengkap</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Alamat Email Writer</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Nama Pena (Opsional)</Label>
                <Input value={penName} onChange={(e) => setPenName(e.target.value)} />
              </div>
              <div>
                <Label>Telepon (Opsional)</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Bidang Keahlian (Opsional)</Label>
              <Input value={expertise} onChange={(e) => setExpertise(e.target.value)} />
            </div>
            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={createWriterMutation.isPending}
            >
              {createWriterMutation.isPending
                ? 'Memproses...'
                : 'Buat Akun Writer & Terbitkan Undangan'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(activityTarget)} onOpenChange={(o) => !o && setActivityTarget(null)}>
        <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Aktivitas Akun: {activityTarget?.name}</DialogTitle>
            <DialogDescription>
              {activityTarget?.email} · {activityTarget?.accountType}
            </DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-[#D8D2C8] text-xs">
            {(activityQuery.data?.logs ?? []).length === 0 ? (
              <p className="py-6 text-[#5C5855] text-center">
                Belum ada jejak aktivitas tercatat untuk akun ini.
              </p>
            ) : (
              activityQuery.data.logs.map((log: any) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-semibold text-[#141414]">{log.action}</p>
                    <p className="text-[#5C5855]">
                      {log.entityType} #{log.entityId}
                    </p>
                  </div>
                  <span className="font-mono text-[#5C5855] shrink-0">
                    {new Date(log.createdAt).toLocaleString('id-ID')}
                  </span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminRolesModule() {
  const { refreshProfile, accountType } = useAuth();
  const isSuperadmin = accountType === 'SUPERADMIN';
  const queryClient = useQueryClient();
  const [openRole, setOpenRole] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const query = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/roles');
      if (!res.ok) throw new Error('Gagal memuat matriks role dan permission.');
      return res.json();
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify({ code: newCode, name: newName, description: newDesc }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat role baru.');
      return data;
    },
    onSuccess: () => {
      toast.success('Role baru ditambahkan.');
      setOpenRole(false);
      setNewCode('');
      setNewName('');
      setNewDesc('');
      queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePermissionMutation = useMutation({
    mutationFn: async ({
      roleId,
      nextCodes,
    }: {
      roleId: string;
      nextCodes: string[];
    }) => {
      const res = await authFetch(`/api/admin/roles/${roleId}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissionCodes: nextCodes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui permission.');
      return data;
    },
    onSuccess: async () => {
      toast.success('Matriks permission disimpan dan langsung berlaku.');
      await queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
      await refreshProfile();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const rolesList: any[] = query.data?.roles ?? [];
  const permsList: any[] = query.data?.permissions ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#141414] mt-0.5 shrink-0" />
          <div>
            <h3 className="font-editorial text-lg font-normal text-[#141414]">
              Matriks Hak Akses (RBAC Ketat)
            </h3>
            <p className="text-xs text-[#5C5855]">
              Hanya Superadmin yang dapat mengubah matriks permission dan mengelola hak akses Admin di Console Superadmin.
            </p>
          </div>
        </div>
        {isSuperadmin && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/superadmin">Atur Izin Per-Admin</Link>
            </Button>
            <Button size="sm" variant="default" onClick={() => setOpenRole(true)}>
              <Plus className="h-3.5 w-3.5" />
              Tambah Role
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F7F5F0] border-b border-[#D8D2C8]">
            <tr>
              <th className="py-3 px-4 font-semibold text-[#141414] min-w-[230px]">
                Permission
              </th>
              {rolesList.map((r) => (
                <th key={r.id} className="py-3 px-3 text-center font-mono text-[#141414]">
                  {r.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8D2C8]">
            {permsList.map((perm) => (
              <tr key={perm.id}>
                <td className="py-2.5 px-4">
                  <p className="font-mono font-semibold text-[#141414]">{perm.code}</p>
                  <p className="text-[11px] text-[#5C5855]">{perm.description}</p>
                </td>
                {rolesList.map((r) => {
                  const checked = (r.permissionCodes ?? []).includes(perm.code);
                  return (
                    <td key={r.id} className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`${r.code} - ${perm.code}`}
                        checked={checked}
                        disabled={!isSuperadmin || togglePermissionMutation.isPending}
                        onChange={() => {
                          const current: string[] = r.permissionCodes ?? [];
                          const nextCodes = checked
                            ? current.filter((c) => c !== perm.code)
                            : [...current, perm.code];
                          togglePermissionMutation.mutate({ roleId: r.id, nextCodes });
                        }}
                        className="h-4 w-4 accent-[#6B1D2A] cursor-pointer disabled:cursor-not-allowed"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={openRole} onOpenChange={setOpenRole}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Role Baru</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => createRoleMutation.mutate(e)} className="space-y-4">
            <div>
              <Label>Kode Role</Label>
              <Input
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="FINANCE"
              />
            </div>
            <div>
              <Label>Nama Role</Label>
              <Input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Tim Keuangan"
              />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <Textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
            </div>
            <Button type="submit" variant="default" className="w-full">
              Simpan Role
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Production stage labels imported from productionDomain.ts (11-stage workflow)

export function AdminReportsModule() {
  const [reportTab, setReportTab] = useState('executive');

  const executiveQuery = useQuery({
    queryKey: ['admin-reports'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/reports/executive');
      if (!res.ok) throw new Error('Gagal memuat laporan eksekutif.');
      return res.json();
    },
  });

  const comprehensiveQuery = useQuery({
    queryKey: ['admin-reports-comprehensive'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/reports');
      if (!res.ok) throw new Error('Gagal memuat laporan analitik terpadu.');
      return res.json();
    },
  });

  const marketplaceQuery = useQuery({
    queryKey: ['admin-reports-marketplace'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/reports/marketplace');
      if (!res.ok) throw new Error('Gagal memuat laporan marketplace.');
      return res.json();
    },
  });

  const downloadCsv = () => {
    const entries: any[] =
      comprehensiveQuery.data?.royaltySummary?.entries ??
      executiveQuery.data?.royaltyEntries ??
      [];
    const csv = serializeCsvRows(
      ['Periode', 'Judul Buku', 'Imprint', 'Penulis', 'Unit', 'Pendapatan IDR', 'Royalti IDR', 'Status'],
      entries.map((r) => [
        r.periodMonth,
        r.bookTitle,
        r.bookImprint,
        r.authorName,
        r.unitsSold,
        r.grossRevenueIdr,
        r.royaltyAmountIdr,
        r.payoutStatus,
      ]),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-eksekutif-limena-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const m = executiveQuery.data?.metrics;
  const comp = comprehensiveQuery.data;
  const mp = marketplaceQuery.data;
  const dist = comp?.revenueDistributionSummary;
  const distStats = comp?.distributionSummary;
  const sales = comp?.salesSummary;
  const prod = comp?.productionSummary;
  const royalty = comp?.royaltySummary;
  const bookPerf: any[] = comp?.bookPerformance ?? [];
  const imprintPerf: any[] = comp?.imprintPerformance ?? [];
  const channelPerf: any[] = comp?.marketplacePerformance ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
        <div>
          <h3 className="font-editorial text-xl font-normal text-[#141414]">Laporan Eksekutif & Analitik</h3>
          <p className="text-xs text-[#5C5855]">
            Ringkasan penjualan, produksi, performa buku & imprint, marketplace, dan royalti. Ekspor CSV dilindungi sanitasi formula.
          </p>
        </div>
        <Button variant="default" onClick={downloadCsv}>
          <Download className="h-4 w-4" />
          Ekspor CSV Royalti
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Pendapatan', value: formatIdr(m?.totalRevenueIdr ?? 0) },
          { label: 'Toko + Marketplace', value: formatIdr(dist?.totalCombinedRevenueIdr ?? 0) },
          { label: 'Akrual Royalti', value: formatIdr(royalty?.totalAccruedRoyaltyIdr ?? 0) },
          { label: 'Pesanan Terbayar', value: `${sales?.paidOrders ?? 0} / ${sales?.totalOrders ?? 0}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
            <p className="text-xs text-[#5C5855]">{kpi.label}</p>
            <p className="mt-1 text-xl font-semibold text-[#141414] tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      <Tabs value={reportTab} onValueChange={setReportTab} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="executive">Eksekutif</TabsTrigger>
          <TabsTrigger value="production">Produksi</TabsTrigger>
          <TabsTrigger value="distribution">Distribusi</TabsTrigger>
          <TabsTrigger value="books">Buku &amp; Imprint</TabsTrigger>
          <TabsTrigger value="marketplace">Marketplace</TabsTrigger>
          <TabsTrigger value="royalties">Royalti</TabsTrigger>
        </TabsList>

        <TabsContent value="executive" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Pendapatan Toko Langsung</p>
              <p className="mt-1 text-lg font-semibold text-[#141414] tabular-nums">
                {formatIdr(dist?.directStoreRevenueIdr ?? 0)}
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Pendapatan Marketplace</p>
              <p className="mt-1 text-lg font-semibold text-[#6B1D2A] tabular-nums">
                {formatIdr(dist?.marketplaceRevenueIdr ?? 0)}
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Pembayaran Tertunda</p>
              <p className="mt-1 text-lg font-semibold text-[#141414] tabular-nums">
                {formatIdr(m?.pendingPaymentsAmountIdr ?? 0)}
              </p>
            </div>
          </div>

          <DataTable
            loading={executiveQuery.isLoading}
            data={executiveQuery.data?.monthlyRevenue ?? []}
            rowKey={(pt: any) => pt.month}
            columns={[
              { key: 'month', header: 'Bulan', render: (pt: any) => <span className="font-mono text-xs">{pt.month}</span> },
              { key: 'book', header: 'Toko Buku & Marketplace', align: 'right', render: (pt: any) => formatIdr(pt.bookstoreIdr) },
              { key: 'karya', header: 'Layanan Limena Karya', align: 'right', render: (pt: any) => formatIdr(pt.karyaIdr) },
              { key: 'total', header: 'Total Pendapatan', align: 'right', render: (pt: any) => <strong>{formatIdr(pt.totalIdr)}</strong> },
            ]}
          />
        </TabsContent>

        <TabsContent value="production" className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {PRODUCTION_WORKFLOW_STAGES.map((stage) => (
              <div key={stage.key} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-3.5">
                <p className="font-mono text-[10px] text-[#5C5855]">#{stage.order}</p>
                <p className="text-[11px] text-[#5C5855] leading-snug">{stage.label}</p>
                <p className="mt-1 text-2xl font-semibold text-[#141414] tabular-nums">
                  {prod?.stages?.[stage.key] ?? 0}
                </p>
              </div>
            ))}
          </div>

          <DataTable
            loading={comprehensiveQuery.isLoading}
            data={prod?.jobs ?? []}
            rowKey={(j: any) => j.id}
            columns={[
              { key: 'code', header: 'Kode', render: (j: any) => <span className="font-mono text-xs">{j.code}</span> },
              { key: 'title', header: 'Judul Proyek', render: (j: any) => <span className="font-medium text-[#141414]">{j.title}</span> },
              { key: 'imprint', header: 'Imprint', render: (j: any) => <StatusBadge status={j.imprint} /> },
              { key: 'stage', header: 'Tahap', render: (j: any) => PRODUCTION_WORKFLOW_STAGE_LABELS[j.stage] ?? j.stage },
              { key: 'progress', header: 'Progres', align: 'right', render: (j: any) => <span className="tabular-nums">{j.progressPct}%</span> },
            ]}
          />
        </TabsContent>

        <TabsContent value="distribution" className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Total Pengiriman</p>
              <p className="mt-1 text-2xl font-semibold text-[#141414] tabular-nums">
                {distStats?.totalShipments ?? 0}
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Listing Eksternal Aktif</p>
              <p className="mt-1 text-2xl font-semibold text-[#6B1D2A] tabular-nums">
                {distStats?.activeChannelListings ?? 0} / {distStats?.totalChannelListings ?? 0}
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Judul Buku Terdistribusi</p>
              <p className="mt-1 text-2xl font-semibold text-[#6B1D2A] tabular-nums">
                {distStats?.listedBooksCount ?? 0} judul
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Pendapatan Toko + Kanal</p>
              <p className="mt-1 text-lg font-semibold text-[#141414] tabular-nums">
                {formatIdr(dist?.totalCombinedRevenueIdr ?? 0)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4">
              <p className="text-xs text-[#5C5855]">Pengiriman: Disiapkan (PREPARING)</p>
              <p className="mt-1 text-xl font-semibold text-[#141414] tabular-nums">
                {distStats?.shipmentsByStatus?.PREPARING ?? 0}
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4">
              <p className="text-xs text-[#5C5855]">Pengiriman: Dikirim (SHIPPED)</p>
              <p className="mt-1 text-xl font-semibold text-[#6B1D2A] tabular-nums">
                {distStats?.shipmentsByStatus?.SHIPPED ?? 0}
              </p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4">
              <p className="text-xs text-[#5C5855]">Pengiriman: Diterima (DELIVERED)</p>
              <p className="mt-1 text-xl font-semibold text-[#6B1D2A] tabular-nums">
                {distStats?.shipmentsByStatus?.DELIVERED ?? 0}
              </p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="books" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {imprintPerf.map((imp) => (
              <div key={imp.imprint} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#5C5855]">Imprint {imp.imprint}</p>
                  <p className="mt-1 text-lg font-semibold text-[#141414] tabular-nums">{formatIdr(imp.revenueIdr)}</p>
                </div>
                <span className="text-sm font-medium text-[#5C5855] tabular-nums">{imp.units} eks terjual</span>
              </div>
            ))}
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#141414] mb-2">Performa Buku Terlaris (Pesanan Terbayar)</h4>
            <DataTable
              loading={comprehensiveQuery.isLoading}
              data={bookPerf}
              rowKey={(b: any) => b.bookId}
              columns={[
                { key: 'title', header: 'Judul Buku', render: (b: any) => <span className="font-medium text-[#141414]">{b.title}</span> },
                { key: 'imprint', header: 'Imprint', render: (b: any) => <StatusBadge status={b.imprint} /> },
                { key: 'units', header: 'Unit Terjual', align: 'right', render: (b: any) => <span className="tabular-nums">{b.units} eks</span> },
                { key: 'revenue', header: 'Pendapatan', align: 'right', render: (b: any) => <strong>{formatIdr(b.revenueIdr)}</strong> },
              ]}
            />
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#141414] mb-2">Pesanan Terbaru</h4>
            <DataTable
              loading={comprehensiveQuery.isLoading}
              data={sales?.recentOrders ?? []}
              rowKey={(o: any) => o.id}
              columns={[
                { key: 'code', header: 'Kode Pesanan', render: (o: any) => <span className="font-mono text-xs">{o.code}</span> },
                { key: 'recipient', header: 'Penerima', render: (o: any) => o.recipientName },
                { key: 'status', header: 'Status', render: (o: any) => <StatusBadge status={o.status} /> },
                { key: 'total', header: 'Total', align: 'right', render: (o: any) => <strong>{formatIdr(o.totalIdr)}</strong> },
              ]}
            />
          </div>
        </TabsContent>

        <TabsContent value="marketplace" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Kanal Aktif</p>
              <p className="mt-1 text-xl font-semibold text-[#141414] tabular-nums">{mp?.summary?.activeChannelsCount ?? 0}</p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Pendapatan Marketplace</p>
              <p className="mt-1 text-xl font-semibold text-[#6B1D2A] tabular-nums">{formatIdr(mp?.summary?.marketplaceRevenueIdr ?? dist?.marketplaceRevenueIdr ?? 0)}</p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Total Unit Terjual (Katalog)</p>
              <p className="mt-1 text-xl font-semibold text-[#141414] tabular-nums">{mp?.summary?.totalUnitsSold ?? executiveQuery.data?.salesSummary?.totalUnitsSold ?? 0} eks</p>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#141414] mb-2">Performa per Kanal</h4>
            <DataTable
              loading={comprehensiveQuery.isLoading}
              data={channelPerf}
              rowKey={(c: any) => c.channel}
              columns={[
                { key: 'channel', header: 'Kanal Penjualan', render: (c: any) => <span className="font-medium text-[#141414]">{c.channel}</span> },
                { key: 'orders', header: 'Jumlah Pesanan', align: 'right', render: (c: any) => <span className="tabular-nums">{c.ordersCount}</span> },
                { key: 'gross', header: 'Nilai Bruto', align: 'right', render: (c: any) => <strong>{formatIdr(c.grossIdr)}</strong> },
              ]}
            />
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#141414] mb-2">Pesanan Marketplace</h4>
            <DataTable
              loading={marketplaceQuery.isLoading}
              data={mp?.marketplaceOrders ?? []}
              rowKey={(o: any) => o.id}
              columns={[
                { key: 'ref', header: 'Ref Eksternal', render: (o: any) => <span className="font-mono text-xs">{o.externalOrderRef}</span> },
                { key: 'channel', header: 'Kanal', render: (o: any) => o.channelName },
                { key: 'book', header: 'Judul Buku', render: (o: any) => o.bookTitle },
                { key: 'qty', header: 'Unit', align: 'right', render: (o: any) => <span className="tabular-nums">{o.quantity}</span> },
                { key: 'status', header: 'Status', render: (o: any) => <StatusBadge status={o.status} /> },
                { key: 'gross', header: 'Bruto', align: 'right', render: (o: any) => <strong>{formatIdr(o.grossAmountIdr)}</strong> },
              ]}
            />
          </div>
        </TabsContent>

        <TabsContent value="royalties" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Total Entri Royalti</p>
              <p className="mt-1 text-xl font-semibold text-[#141414] tabular-nums">{royalty?.totalEntries ?? 0}</p>
            </div>
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <p className="text-xs text-[#5C5855]">Total Akrual Royalti</p>
              <p className="mt-1 text-xl font-semibold text-[#6B1D2A] tabular-nums">{formatIdr(royalty?.totalAccruedRoyaltyIdr ?? 0)}</p>
            </div>
          </div>

          <DataTable
            loading={comprehensiveQuery.isLoading}
            data={royalty?.entries ?? []}
            rowKey={(r: any) => r.id}
            columns={[
              { key: 'period', header: 'Periode', render: (r: any) => <span className="font-mono text-xs">{r.periodMonth}</span> },
              { key: 'book', header: 'Buku', render: (r: any) => <span className="font-medium text-[#141414]">{r.bookTitle}</span> },
              { key: 'author', header: 'Penulis', render: (r: any) => r.authorName },
              { key: 'units', header: 'Unit', align: 'right', render: (r: any) => <span className="tabular-nums">{r.unitsSold}</span> },
              { key: 'royalty', header: 'Royalti', align: 'right', render: (r: any) => <strong>{formatIdr(r.royaltyAmountIdr)}</strong> },
              { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.payoutStatus} /> },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function AdminSettingsModule() {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<
    'homepage' | 'banners' | 'menus' | 'faqs' | 'company' | 'contacts' | 'newsletter' | 'system'
  >('homepage');

  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/settings');
      if (!res.ok) throw new Error('Gagal memuat pengaturan.');
      return res.json();
    },
  });

  const [homepageDraft, setHomepageDraft] = useState<Record<string, any> | null>(null);
  const [companyDraft, setCompanyDraft] = useState<Record<string, any> | null>(null);
  const [systemDraft, setSystemDraft] = useState<Record<string, any> | null>(null);

  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCtaLabel, setBannerCtaLabel] = useState('');
  const [bannerCtaTo, setBannerCtaTo] = useState('/buku');

  const [menuLabel, setMenuLabel] = useState('');
  const [menuUrl, setMenuUrl] = useState('/');
  const [menuLocation, setMenuLocation] = useState<'HEADER' | 'FOOTER'>('HEADER');

  const [faqCategory, setFaqCategory] = useState('Umum');
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  const homepage = homepageDraft ?? query.data?.settings?.homepage ?? {};
  const company = companyDraft ?? query.data?.settings?.company_info ?? {};
  const system = systemDraft ?? query.data?.settings?.system_settings ?? {};

  const saveSettingMutation = useMutation({
    mutationFn: async ({ key, value }: { key: 'homepage' | 'company_info' | 'system_settings'; value: Record<string, unknown> }) => {
      const res = await authFetch(`/api/admin/settings/${key}`, {
        method: 'PATCH',
        body: JSON.stringify(value),
      });
      if (!res.ok) throw new Error('Gagal menyimpan pengaturan.');
    },
    onSuccess: () => {
      toast.success('Pengaturan berhasil disimpan.');
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  const addBannerMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/cms/banners', {
        method: 'POST',
        body: JSON.stringify({
          title: bannerTitle,
          subtitle: bannerSubtitle || null,
          placement: 'HOMEPAGE_TOP',
          ctaLabel: bannerCtaLabel || null,
          ctaTo: bannerCtaTo || null,
          sortOrder: 1,
          isActive: true,
        }),
      });
      if (!res.ok) throw new Error('Gagal menambah banner.');
    },
    onSuccess: () => {
      setBannerTitle('');
      setBannerSubtitle('');
      toast.success('Banner ditambahkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  const delBannerMutation = useMutation({
    mutationFn: async (id: string) => {
      await authFetch(`/api/admin/cms/banners/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
  });

  const addMenuMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/cms/menus', {
        method: 'POST',
        body: JSON.stringify({
          location: menuLocation,
          label: menuLabel,
          url: menuUrl,
          sortOrder: 1,
          isActive: true,
        }),
      });
      if (!res.ok) throw new Error('Gagal menambah menu.');
    },
    onSuccess: () => {
      setMenuLabel('');
      toast.success('Menu website ditambahkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  const delMenuMutation = useMutation({
    mutationFn: async (id: string) => {
      await authFetch(`/api/admin/cms/menus/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
  });

  const addFaqMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/cms/faqs', {
        method: 'POST',
        body: JSON.stringify({
          category: faqCategory,
          question: faqQuestion,
          answer: faqAnswer,
          sortOrder: 1,
          isPublished: true,
        }),
      });
      if (!res.ok) throw new Error('Gagal menambah FAQ.');
    },
    onSuccess: () => {
      setFaqQuestion('');
      setFaqAnswer('');
      toast.success('FAQ ditambahkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  const delFaqMutation = useMutation({
    mutationFn: async (id: string) => {
      await authFetch(`/api/admin/cms/faqs/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
  });

  const updateContactMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await authFetch(`/api/admin/cms/contacts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
  });

  const toggleSubMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await authFetch(`/api/admin/cms/newsletter/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
  });

  const tabs: Array<{ id: typeof subTab; label: string }> = [
    { id: 'homepage', label: 'Homepage' },
    { id: 'banners', label: 'Banner' },
    { id: 'menus', label: 'Menu Website' },
    { id: 'faqs', label: 'FAQ' },
    { id: 'company', label: 'Info Perusahaan' },
    { id: 'contacts', label: 'Kontak' },
    { id: 'newsletter', label: 'Newsletter' },
    { id: 'system', label: 'Sistem' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 border-b border-[#D8D2C8] pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-none text-xs font-medium cursor-pointer transition-colors ${
              subTab === t.id
                ? 'bg-[#141414] text-white'
                : 'bg-[#FFFFFF] border border-[#D8D2C8] text-[#141414] hover:bg-[#F7F5F0]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'homepage' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingMutation.mutate({ key: 'homepage', value: homepage });
          }}
          className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4 max-w-2xl"
        >
          <div>
            <Label>Headline Hero</Label>
            <Input
              value={String(homepage.heroTitle ?? '')}
              onChange={(e) => setHomepageDraft({ ...homepage, heroTitle: e.target.value })}
            />
          </div>
          <div>
            <Label>Deskripsi Hero</Label>
            <Textarea
              rows={3}
              value={String(homepage.heroDescription ?? '')}
              onChange={(e) => setHomepageDraft({ ...homepage, heroDescription: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Label CTA Utama</Label>
              <Input
                value={String(homepage.primaryCtaLabel ?? '')}
                onChange={(e) => setHomepageDraft({ ...homepage, primaryCtaLabel: e.target.value })}
              />
            </div>
            <div>
              <Label>Label CTA Sekunder</Label>
              <Input
                value={String(homepage.secondaryCtaLabel ?? '')}
                onChange={(e) => setHomepageDraft({ ...homepage, secondaryCtaLabel: e.target.value })}
              />
            </div>
          </div>
          <Button type="submit" variant="default">Simpan Konten Homepage</Button>
        </form>
      )}

      {subTab === 'banners' && (
        <div className="space-y-4">
          <form onSubmit={(e) => addBannerMutation.mutate(e)} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div><Label>Judul Banner</Label><Input required value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} /></div>
            <div><Label>Subjudul</Label><Input value={bannerSubtitle} onChange={(e) => setBannerSubtitle(e.target.value)} /></div>
            <div><Label>CTA</Label><Input value={bannerCtaLabel} onChange={(e) => setBannerCtaLabel(e.target.value)} placeholder="Jelajahi" /></div>
            <Button type="submit" variant="default">Tambah Banner</Button>
          </form>
          <DataTable
            data={query.data?.banners ?? []}
            rowKey={(b: any) => b.id}
            columns={[
              { key: 'title', header: 'Judul', render: (b: any) => <div><p className="font-semibold text-[#141414]">{b.title}</p><p className="text-xs text-[#5C5855]">{b.subtitle}</p></div> },
              { key: 'placement', header: 'Penempatan', render: (b: any) => <span className="font-mono text-xs">{b.placement}</span> },
              { key: 'act', header: 'Hapus', align: 'right', render: (b: any) => <Button size="sm" variant="destructive" onClick={() => delBannerMutation.mutate(b.id)}>Hapus</Button> },
            ]}
          />
        </div>
      )}

      {subTab === 'menus' && (
        <div className="space-y-4">
          <form onSubmit={(e) => addMenuMutation.mutate(e)} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <Label>Lokasi</Label>
              <SelectInput value={menuLocation} onChange={(e) => setMenuLocation(e.target.value as any)}>
                <option value="HEADER">HEADER</option>
                <option value="FOOTER">FOOTER</option>
              </SelectInput>
            </div>
            <div><Label>Label Menu</Label><Input required value={menuLabel} onChange={(e) => setMenuLabel(e.target.value)} /></div>
            <div><Label>URL Tujuan</Label><Input required value={menuUrl} onChange={(e) => setMenuUrl(e.target.value)} /></div>
            <Button type="submit" variant="default">Tambah Menu</Button>
          </form>
          <DataTable
            data={query.data?.menus ?? []}
            rowKey={(m: any) => m.id}
            columns={[
              { key: 'loc', header: 'Lokasi', render: (m: any) => <span className="font-mono text-xs">{m.location}</span> },
              { key: 'label', header: 'Label', render: (m: any) => m.label },
              { key: 'url', header: 'URL', render: (m: any) => <span className="font-mono text-xs text-[#5C5855]">{m.url}</span> },
              { key: 'act', header: 'Hapus', align: 'right', render: (m: any) => <Button size="sm" variant="destructive" onClick={() => delMenuMutation.mutate(m.id)}>Hapus</Button> },
            ]}
          />
        </div>
      )}

      {subTab === 'faqs' && (
        <div className="space-y-4">
          <form onSubmit={(e) => addFaqMutation.mutate(e)} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><Label>Kategori</Label><Input required value={faqCategory} onChange={(e) => setFaqCategory(e.target.value)} /></div>
              <div className="sm:col-span-2"><Label>Pertanyaan</Label><Input required value={faqQuestion} onChange={(e) => setFaqQuestion(e.target.value)} /></div>
            </div>
            <div><Label>Jawaban</Label><Textarea required rows={2} value={faqAnswer} onChange={(e) => setFaqAnswer(e.target.value)} /></div>
            <Button type="submit" variant="default">Tambah FAQ</Button>
          </form>
          <DataTable
            data={query.data?.faqs ?? []}
            rowKey={(f: any) => f.id}
            columns={[
              { key: 'cat', header: 'Kategori', render: (f: any) => <span className="font-mono text-xs">{f.category}</span> },
              { key: 'q', header: 'Pertanyaan & Jawaban', render: (f: any) => <div><p className="font-semibold text-[#141414]">{f.question}</p><p className="text-xs text-[#5C5855] mt-1">{f.answer}</p></div> },
              { key: 'act', header: 'Hapus', align: 'right', render: (f: any) => <Button size="sm" variant="destructive" onClick={() => delFaqMutation.mutate(f.id)}>Hapus</Button> },
            ]}
          />
        </div>
      )}

      {subTab === 'company' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingMutation.mutate({ key: 'company_info', value: company });
          }}
          className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4 max-w-2xl"
        >
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Nama Perusahaan</Label><Input value={String(company.companyName ?? '')} onChange={(e) => setCompanyDraft({ ...company, companyName: e.target.value })} /></div>
            <div><Label>Telepon</Label><Input value={String(company.phone ?? '')} onChange={(e) => setCompanyDraft({ ...company, phone: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Email Redaksi</Label><Input value={String(company.editorialEmail ?? '')} onChange={(e) => setCompanyDraft({ ...company, editorialEmail: e.target.value })} /></div>
            <div><Label>Email Layanan Karya</Label><Input value={String(company.servicesEmail ?? '')} onChange={(e) => setCompanyDraft({ ...company, servicesEmail: e.target.value })} /></div>
          </div>
          <div><Label>Alamat Kantor</Label><Textarea rows={2} value={String(company.address ?? '')} onChange={(e) => setCompanyDraft({ ...company, address: e.target.value })} /></div>
          <Button type="submit" variant="default">Simpan Informasi Perusahaan</Button>
        </form>
      )}

      {subTab === 'contacts' && (
        <DataTable
          data={query.data?.contacts ?? []}
          rowKey={(c: any) => c.id}
          emptyTitle="Belum ada pesan kontak masuk"
          columns={[
            { key: 'code', header: 'Kode', render: (c: any) => <span className="font-mono text-xs">{c.code}</span> },
            { key: 'sender', header: 'Pengirim', render: (c: any) => <div><p className="font-semibold text-[#141414]">{c.name}</p><p className="text-xs text-[#5C5855]">{c.email}</p></div> },
            { key: 'msg', header: 'Subjek & Pesan', render: (c: any) => <div><p className="font-medium text-xs">{c.subject}</p><p className="text-xs text-[#5C5855] line-clamp-2">{c.message}</p></div> },
            {
              key: 'status',
              header: 'Status',
              align: 'right',
              render: (c: any) => (
                <SelectInput
                  value={c.status}
                  onChange={(e) => updateContactMutation.mutate({ id: c.id, status: e.target.value })}
                  className="h-8 text-xs w-36 ml-auto"
                >
                  <option value="NEW">NEW</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </SelectInput>
              ),
            },
          ]}
        />
      )}

      {subTab === 'newsletter' && (
        <DataTable
          data={query.data?.newsletter ?? []}
          rowKey={(n: any) => n.id}
          emptyTitle="Belum ada pelanggan newsletter"
          columns={[
            { key: 'email', header: 'Email', render: (n: any) => <span className="font-mono text-xs">{n.email}</span> },
            { key: 'source', header: 'Sumber', render: (n: any) => n.source },
            { key: 'status', header: 'Status', render: (n: any) => <StatusBadge status={n.status === 'ACTIVE' ? 'ACTIVE' : 'DRAFT'} label={n.status} tone={n.status === 'ACTIVE' ? 'karya' : 'neutral'} /> },
            {
              key: 'act',
              header: 'Aksi',
              align: 'right',
              render: (n: any) => (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toggleSubMutation.mutate({
                      id: n.id,
                      status: n.status === 'ACTIVE' ? 'UNSUBSCRIBED' : 'ACTIVE',
                    })
                  }
                >
                  {n.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                </Button>
              ),
            },
          ]}
        />
      )}

      {subTab === 'system' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingMutation.mutate({ key: 'system_settings', value: system });
          }}
          className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4 max-w-xl"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Royalti Default (%)</Label>
              <Input
                type="number"
                value={String(system.defaultRoyaltyPct ?? 15)}
                onChange={(e) => setSystemDraft({ ...system, defaultRoyaltyPct: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Ongkos Kirim Dasar (IDR)</Label>
              <Input
                type="number"
                value={String(system.flatShippingIdr ?? 22000)}
                onChange={(e) => setSystemDraft({ ...system, flatShippingIdr: Number(e.target.value) })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(system.allowPublicRegistration)}
              onChange={(e) => setSystemDraft({ ...system, allowPublicRegistration: e.target.checked })}
            />
            Izinkan pendaftaran akun publik baru
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(system.allowManuscriptSubmissions)}
              onChange={(e) => setSystemDraft({ ...system, allowManuscriptSubmissions: e.target.checked })}
            />
            Buka penerimaan naskah Limena Pustaka
          </label>
          <Button type="submit" variant="default">Simpan Pengaturan Sistem</Button>
        </form>
      )}
    </div>
  );
}

export function AdminAuditLogsModule() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/audit-logs');
      if (!res.ok) throw new Error('Gagal memuat audit log.');
      return res.json();
    },
  });

  const paged = useMemo(
    () =>
      filterAndPaginateRecords(query.data?.logs ?? [], {
        search,
        searchFields: [
          (l: any) => l.action,
          (l: any) => l.entityType,
          (l: any) => l.actorName,
          (l: any) => l.actorEmail,
        ],
        page,
        pageSize: 12,
      }),
    [query.data?.logs, search, page],
  );

  return (
    <div className="space-y-5">
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Cari aksi, entitas, atau aktor..." className="max-w-sm" />
      <DataTable
        loading={query.isLoading}
        data={paged.items}
        rowKey={(l: any) => l.id}
        emptyTitle="Belum ada catatan audit log"
        columns={[
          { key: 'time', header: 'Waktu', render: (l: any) => <span className="font-mono text-xs text-[#5C5855]">{new Date(l.createdAt).toLocaleString('id-ID')}</span> },
          { key: 'actor', header: 'Aktor', render: (l: any) => <div><p className="font-medium text-[#141414]">{l.actorName}</p><p className="text-[11px] font-mono text-[#5C5855]">{l.actorRole} · {l.actorEmail}</p></div> },
          { key: 'action', header: 'Aksi', render: (l: any) => <span className="font-mono text-xs font-semibold text-[#6B1D2A]">{l.action}</span> },
          { key: 'entity', header: 'Entitas', render: (l: any) => <span className="font-mono text-xs">{l.entityType} #{l.entityId}</span> },
          { key: 'ip', header: 'IP', render: (l: any) => <span className="font-mono text-xs text-[#5C5855]">{l.ipAddress || '-'}</span> },
        ]}
      />
      <Pagination currentPage={paged.page} totalPages={paged.totalPages} totalItems={paged.total} onPageChange={setPage} />
    </div>
  );
}
