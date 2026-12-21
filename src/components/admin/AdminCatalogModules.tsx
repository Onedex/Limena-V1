import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Archive, Edit3, Layers, Plus, Store } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { formatIdr } from '../../lib/domain';
import { filterAndPaginateRecords } from '../../lib/adminDomain';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  DataTable,
  FileUploader,
  Pagination,
  SearchBar,
  StatusBadge,
} from '../ds';
import { uploadAdminFile } from './adminUpload';

const BOOK_FORMATS = ['PAPERBACK', 'HARDCOVER', 'EPUB', 'PDF'] as const;

export function AdminBooksModule() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('books:write');
  const canDelete = hasPermission('books:delete');
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [imprintFilter, setImprintFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [page, setPage] = useState(1);

  const [editingBook, setEditingBook] = useState<any | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Book form fields
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imprint, setImprint] = useState<'PUSTAKA' | 'KARYA'>('PUSTAKA');
  const [authorName, setAuthorName] = useState('');
  const [authorUserId, setAuthorUserId] = useState<string>('');
  const [category, setCategory] = useState('');
  const [isbn, setIsbn] = useState('');
  const [priceIdr, setPriceIdr] = useState('145000');
  const [stock, setStock] = useState('30');
  const [pages, setPages] = useState('240');
  const [dimensions, setDimensions] = useState('14 x 21 cm');
  const [publishYear, setPublishYear] = useState(String(new Date().getFullYear()));
  const [royaltyRatePct, setRoyaltyRatePct] = useState('15');
  const [coverUrl, setCoverUrl] = useState('');
  const [ebookAssetId, setEbookAssetId] = useState<number | null>(null);
  const [ebookUrl, setEbookUrl] = useState('');
  const [ebookFileName, setEbookFileName] = useState<string | null>(null);
  const [coverFileName, setCoverFileName] = useState<string | null>(null);
  const [synopsis, setSynopsis] = useState('');
  const [tableOfContents, setTableOfContents] = useState('');
  const [previewExcerpt, setPreviewExcerpt] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingEbook, setUploadingEbook] = useState(false);

  // Formats & Channels dialog
  const [formatTarget, setFormatTarget] = useState<any | null>(null);
  const [formatDraft, setFormatDraft] = useState<
    Array<{
      formatType: string;
      isbn: string;
      priceIdr: number;
      weightGrams: number;
      dimensions: string;
      isAvailable: boolean;
    }>
  >([]);

  const [channelTarget, setChannelTarget] = useState<any | null>(null);
  const [channelDraft, setChannelDraft] = useState<
    Array<{
      channelId: string;
      channelName: string;
      externalUrl: string;
      channelPriceIdr: string;
      isListed: boolean;
    }>
  >([]);

  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/books');
      if (!res.ok) throw new Error('Gagal memuat daftar buku.');
      return res.json();
    },
  });

  const openCreateDialog = () => {
    setEditingBook(null);
    setTitle('');
    setSubtitle('');
    setImprint('PUSTAKA');
    setAuthorName('');
    setAuthorUserId('');
    setCategory(booksQuery.data?.categories?.[0]?.name ?? 'Sastra dan Fiksi Sastra');
    setIsbn('');
    setPriceIdr('145000');
    setStock('30');
    setPages('240');
    setDimensions('14 x 21 cm');
    setPublishYear(String(new Date().getFullYear()));
    setRoyaltyRatePct('15');
    setCoverUrl('');
    setCoverFileName(null);
    setEbookAssetId(null);
    setEbookUrl('');
    setEbookFileName(null);
    setSynopsis('');
    setTableOfContents('');
    setPreviewExcerpt('');
    setIsFeatured(false);
    setIsPublished(true);
    setIsDialogOpen(true);
  };

  const openEditDialog = (book: any) => {
    setEditingBook(book);
    setTitle(book.title || '');
    setSubtitle(book.subtitle || '');
    setImprint(book.imprint === 'KARYA' ? 'KARYA' : 'PUSTAKA');
    setAuthorName(book.authorName || '');
    setAuthorUserId(book.authorUserId ? String(book.authorUserId) : '');
    setCategory(book.category || '');
    setIsbn(book.isbn || '');
    setPriceIdr(String(book.priceIdr ?? 0));
    setStock(String(book.stock ?? 0));
    setPages(String(book.pages ?? 200));
    setDimensions(book.dimensions || '14 x 21 cm');
    setPublishYear(String(book.publishYear ?? new Date().getFullYear()));
    setRoyaltyRatePct(String(book.royaltyRatePct ?? 15));
    setCoverUrl(book.coverUrl || '');
    setCoverFileName(book.coverUrl ? 'Sampul saat ini terpasang' : null);
    setEbookAssetId(book.ebookAssetId ?? null);
    setEbookUrl(book.ebookUrl || '');
    setEbookFileName(book.ebookUrl ? 'Berkas e-book tersedia' : null);
    setSynopsis(book.synopsis || '');
    setTableOfContents(book.tableOfContents || '');
    setPreviewExcerpt(book.previewExcerpt || '');
    setIsFeatured(Boolean(book.isFeatured));
    setIsPublished(Boolean(book.isPublished));
    setIsDialogOpen(true);
  };

  const saveBookMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const payload = {
        title,
        subtitle: subtitle || null,
        imprint,
        authorName,
        authorUserId: authorUserId ? Number(authorUserId) : null,
        category,
        isbn: isbn || null,
        priceIdr: Number(priceIdr),
        stock: Number(stock),
        pages: Number(pages),
        dimensions: dimensions || null,
        publishYear: Number(publishYear),
        royaltyRatePct: Number(royaltyRatePct),
        coverUrl: coverUrl || null,
        ebookAssetId: ebookAssetId ?? null,
        ebookUrl: ebookUrl || null,
        synopsis,
        tableOfContents: tableOfContents || null,
        previewExcerpt: previewExcerpt || null,
        isFeatured,
        isPublished,
      };
      const endpoint = editingBook
        ? `/api/admin/books/${editingBook.id}`
        : '/api/admin/books';
      const res = await authFetch(endpoint, {
        method: editingBook ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan buku.');
      return data;
    },
    onSuccess: () => {
      toast.success(editingBook ? 'Buku berhasil diperbarui.' : 'Buku baru berhasil ditambahkan.');
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['bookstore-books'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const archiveBookMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/admin/books/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengarsipkan buku.');
      return data;
    },
    onSuccess: () => {
      toast.success('Buku telah diarsipkan dari katalog publik.');
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePublishMutation = useMutation({
    mutationFn: async ({ id, isPublished: next }: { id: number; isPublished: boolean }) => {
      const res = await authFetch(`/api/admin/books/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status publikasi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status publikasi buku diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveFormatsMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/books/${formatTarget.id}/formats`, {
        method: 'PUT',
        body: JSON.stringify({
          formats: formatDraft.map((f) => ({
            formatType: f.formatType,
            isbn: f.isbn || null,
            priceIdr: Number(f.priceIdr),
            weightGrams: Number(f.weightGrams || 0),
            dimensions: f.dimensions || null,
            isAvailable: f.isAvailable,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan format.');
      return data;
    },
    onSuccess: () => {
      toast.success('Format buku berhasil disimpan.');
      setFormatTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveChannelsMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/books/${channelTarget.id}/channels`, {
        method: 'PUT',
        body: JSON.stringify({
          listings: channelDraft
            .filter((c) => c.isListed)
            .map((c) => ({
              channelId: c.channelId,
              externalUrl: c.externalUrl || null,
              channelPriceIdr: c.channelPriceIdr ? Number(c.channelPriceIdr) : null,
              isListed: true,
            })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan kanal distribusi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Kanal marketplace buku berhasil diperbarui.');
      setChannelTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const paged = useMemo(() => {
    const list: any[] = booksQuery.data?.books ?? [];
    return filterAndPaginateRecords(list, {
      search,
      searchFields: [(b) => b.title, (b) => b.authorName, (b) => b.isbn, (b) => b.category],
      predicate: (b) => {
        if (imprintFilter !== 'ALL' && b.imprint !== imprintFilter) return false;
        if (statusFilter === 'ACTIVE' && b.deletedAt) return false;
        if (statusFilter === 'PUBLISHED' && (!b.isPublished || b.deletedAt)) return false;
        if (statusFilter === 'DRAFT' && (b.isPublished || b.deletedAt)) return false;
        if (statusFilter === 'ARCHIVED' && !b.deletedAt) return false;
        return true;
      },
      page,
      pageSize: 8,
    });
  }, [booksQuery.data?.books, search, imprintFilter, statusFilter, page]);

  const openFormatsDialog = (book: any) => {
    setFormatTarget(book);
    const existing: any[] = book.formats ?? [];
    setFormatDraft(
      existing.length > 0
        ? existing.map((f) => ({
            formatType: f.formatType,
            isbn: f.isbn || '',
            priceIdr: f.priceIdr,
            weightGrams: f.weightGrams ?? 350,
            dimensions: f.dimensions || '14 x 21 cm',
            isAvailable: Boolean(f.isAvailable),
          }))
        : [
            {
              formatType: 'PAPERBACK',
              isbn: book.isbn || '',
              priceIdr: book.priceIdr,
              weightGrams: 350,
              dimensions: book.dimensions || '14 x 21 cm',
              isAvailable: true,
            },
          ],
    );
  };

  const openChannelsDialog = (book: any) => {
    setChannelTarget(book);
    const channels: any[] = booksQuery.data?.channels ?? [];
    const listings: any[] = book.channelListings ?? [];
    setChannelDraft(
      channels.map((ch) => {
        const match = listings.find((l) => l.channelId === ch.id);
        return {
          channelId: ch.id,
          channelName: ch.name,
          externalUrl: match?.externalUrl || '',
          channelPriceIdr: match?.channelPriceIdr ? String(match.channelPriceIdr) : String(book.priceIdr),
          isListed: Boolean(match?.isListed),
        };
      }),
    );
  };

  const handleCoverUpload = async (file: File) => {
    setUploadingCover(true);
    try {
      const res = await uploadAdminFile(file, 'BOOK_COVER', editingBook?.id);
      setCoverUrl(res.url);
      setCoverFileName(res.file.originalName);
      toast.success('Sampul buku berhasil diunggah.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleEbookUpload = async (file: File) => {
    setUploadingEbook(true);
    try {
      const res = await uploadAdminFile(file, 'BOOK_EBOOK', editingBook?.id);
      setEbookAssetId(res.file.id);
      setEbookUrl(res.url);
      setEbookFileName(res.file.originalName);
      toast.success('Berkas e-book berhasil diunggah.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploadingEbook(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Cari judul, penulis, ISBN, atau kategori..."
            className="sm:max-w-sm"
          />
          <SelectInput
            aria-label="Filter imprint"
            value={imprintFilter}
            onChange={(e) => {
              setImprintFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 sm:w-44 text-xs"
          >
            <option value="ALL">Semua Imprint</option>
            <option value="PUSTAKA">Limena Pustaka</option>
            <option value="KARYA">Limena Karya</option>
          </SelectInput>
          <SelectInput
            aria-label="Filter status buku"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 sm:w-40 text-xs"
          >
            <option value="ACTIVE">Aktif</option>
            <option value="PUBLISHED">Terbit</option>
            <option value="DRAFT">Draf</option>
            <option value="ARCHIVED">Arsip</option>
          </SelectInput>
        </div>

        {canWrite && (
          <Button variant="default" onClick={openCreateDialog} className="shrink-0">
            <Plus className="h-4 w-4" />
            Tambah Buku
          </Button>
        )}
      </div>

      <DataTable
        loading={booksQuery.isLoading}
        data={paged.items}
        rowKey={(b) => b.id}
        emptyTitle="Tidak ada buku ditemukan"
        emptyDescription="Sesuaikan pencarian atau tambahkan buku baru ke katalog LIMENA."
        columns={[
          {
            key: 'book',
            header: 'Buku & Penulis',
            sortValue: (b) => b.title,
            render: (b) => (
              <div className="flex items-start gap-3 min-w-[200px]">
                {b.coverUrl ? (
                  <img
                    src={b.coverUrl}
                    alt={b.title}
                    className="h-12 w-9 rounded-none object-cover border border-[#D8D2C8] shrink-0"
                  />
                ) : (
                  <div
                    className={`h-12 w-9 rounded-none border shrink-0 flex items-center justify-center font-editorial text-xs font-normal ${
                      b.imprint === 'KARYA'
                        ? 'bg-[#F7F5F0] border-[#141414] text-[#141414]'
                        : 'bg-[#141414] border-[#141414] border-t-2 border-t-[#6B1D2A] text-[#F7F5F0]'
                    }`}
                  >
                    {b.imprint === 'KARYA' ? 'LK' : 'LP'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-[#141414] line-clamp-1">{b.title}</p>
                  <p className="text-xs text-[#5C5855]">
                    {b.authorName} · {b.imprint}
                  </p>
                  <p className="text-[11px] font-mono text-[#5C5855]">
                    {b.isbn || 'Tanpa ISBN'} · {b.category}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: 'price',
            header: 'Harga',
            align: 'right',
            sortValue: (b) => b.priceIdr,
            render: (b) => (
              <div>
                <p className="font-semibold text-[#141414]">{formatIdr(b.priceIdr)}</p>
                <p className="text-[11px] text-[#5C5855]">
                  {b.formats?.length || 1} format
                </p>
              </div>
            ),
          },
          {
            key: 'stock',
            header: 'Stok / Terjual',
            align: 'right',
            sortValue: (b) => b.stock,
            render: (b) => (
              <div className="font-mono text-xs">
                <p className="text-[#141414]">{b.stock} stok</p>
                <p className="text-[#5C5855]">{b.salesCount} terjual</p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (b) =>
              b.deletedAt ? (
                <StatusBadge status="REJECTED" label="Diarsipkan" tone="coral" />
              ) : (
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge
                    status={b.isPublished ? 'ACTIVE' : 'DRAFT'}
                    label={b.isPublished ? 'Terbit' : 'Draf'}
                    tone={b.isPublished ? 'karya' : 'gold'}
                  />
                  {b.ebookUrl && (
                    <span className="text-[11px] font-mono text-[#6B1D2A]">
                      E-book tersedia
                    </span>
                  )}
                </div>
              ),
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (b) => (
              <div className="flex flex-col items-end gap-1.5 min-w-[210px]">
                {canWrite && !b.deletedAt && (
                  <div className="flex justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDialog(b)}
                      title="Edit buku"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openFormatsDialog(b)}
                      title="Format buku"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Format
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openChannelsDialog(b)}
                      title="Kanal marketplace"
                    >
                      <Store className="h-3.5 w-3.5" />
                      Kanal
                    </Button>
                  </div>
                )}
                <div className="flex justify-end gap-1.5">
                  {canWrite && !b.deletedAt && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        togglePublishMutation.mutate({
                          id: b.id,
                          isPublished: !b.isPublished,
                        })
                      }
                    >
                      {b.isPublished ? 'Tarik Draf' : 'Terbitkan'}
                    </Button>
                  )}
                  {canDelete && !b.deletedAt && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => archiveBookMutation.mutate(b.id)}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Arsip
                    </Button>
                  )}
                </div>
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

      {/* Create / Edit Book Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingBook ? `Edit Buku: ${editingBook.title}` : 'Tambah Buku Baru'}
            </DialogTitle>
            <DialogDescription>
              Kelola metadata buku, sampul, berkas e-book, harga, kategori, dan status publikasi.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => saveBookMutation.mutate(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="bm-title">Judul Buku</Label>
                <Input id="bm-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="bm-sub">Subjudul (Opsional)</Label>
                <Input id="bm-sub" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="bm-imprint">Imprint</Label>
                <SelectInput
                  id="bm-imprint"
                  value={imprint}
                  onChange={(e) => setImprint(e.target.value as any)}
                >
                  <option value="PUSTAKA">Limena Pustaka</option>
                  <option value="KARYA">Limena Karya</option>
                </SelectInput>
              </div>
              <div>
                <Label htmlFor="bm-cat">Kategori Buku</Label>
                <SelectInput
                  id="bm-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {(booksQuery.data?.categories ?? []).map((cat: any) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <Label htmlFor="bm-author">Nama Penulis</Label>
                <Input
                  id="bm-author"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="bm-author-user">Tautkan Akun Penulis (Opsional)</Label>
                <SelectInput
                  id="bm-author-user"
                  value={authorUserId}
                  onChange={(e) => {
                    setAuthorUserId(e.target.value);
                    const matched = (booksQuery.data?.authors ?? []).find(
                      (a: any) => String(a.userId) === e.target.value,
                    );
                    if (matched && !authorName) setAuthorName(matched.penName);
                  }}
                >
                  <option value="">— Tanpa tautan akun —</option>
                  {(booksQuery.data?.authors ?? []).map((a: any) => (
                    <option key={a.id} value={a.userId}>
                      {a.penName} ({a.userEmail})
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <Label htmlFor="bm-isbn">ISBN</Label>
                <Input id="bm-isbn" value={isbn} onChange={(e) => setIsbn(e.target.value)} placeholder="978-623-..." />
              </div>
              <div>
                <Label htmlFor="bm-dim">Dimensi</Label>
                <Input id="bm-dim" value={dimensions} onChange={(e) => setDimensions(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <Label htmlFor="bm-price">Harga (IDR)</Label>
                <Input id="bm-price" type="number" required min={0} value={priceIdr} onChange={(e) => setPriceIdr(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="bm-stock">Stok</Label>
                <Input id="bm-stock" type="number" required min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="bm-pages">Halaman</Label>
                <Input id="bm-pages" type="number" required min={1} value={pages} onChange={(e) => setPages(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="bm-year">Tahun</Label>
                <Input id="bm-year" type="number" required value={publishYear} onChange={(e) => setPublishYear(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="bm-roy">Royalti %</Label>
                <Input id="bm-roy" type="number" min={0} max={70} value={royaltyRatePct} onChange={(e) => setRoyaltyRatePct(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <FileUploader
                  label="Unggah Sampul Buku"
                  accept="image/*"
                  maxSizeMb={4}
                  uploading={uploadingCover}
                  fileName={coverFileName}
                  onFileSelect={handleCoverUpload}
                  onClear={() => {
                    setCoverUrl('');
                    setCoverFileName(null);
                  }}
                  helperText="JPG/PNG/WEBP hingga 4 MB."
                />
                <Input
                  aria-label="URL sampul buku"
                  placeholder="Atau tempel URL gambar sampul..."
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <FileUploader
                  label="Unggah File E-book (EPUB / PDF)"
                  accept=".pdf,.epub"
                  maxSizeMb={10}
                  uploading={uploadingEbook}
                  fileName={ebookFileName}
                  onFileSelect={handleEbookUpload}
                  onClear={() => {
                    setEbookAssetId(null);
                    setEbookUrl('');
                    setEbookFileName(null);
                  }}
                  helperText="PDF atau EPUB hingga 10 MB."
                />
                <Input
                  aria-label="URL file ebook"
                  placeholder="Tautan file e-book terunggah..."
                  value={ebookUrl}
                  onChange={(e) => setEbookUrl(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="bm-syn">Sinopsis</Label>
              <Textarea id="bm-syn" required rows={3} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="bm-toc">Daftar Isi (Opsional)</Label>
                <Textarea id="bm-toc" rows={2} value={tableOfContents} onChange={(e) => setTableOfContents(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="bm-prev">Cuplikan Pratinjau (Opsional)</Label>
                <Textarea id="bm-prev" rows={2} value={previewExcerpt} onChange={(e) => setPreviewExcerpt(e.target.value)} />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm text-[#141414] cursor-pointer">
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                Publikasikan ke Toko Buku
              </label>
              <label className="flex items-center gap-2 text-sm text-[#141414] cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                Tampilkan sebagai Buku Unggulan
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="default" disabled={saveBookMutation.isPending}>
                {saveBookMutation.isPending ? 'Menyimpan...' : 'Simpan Buku'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Formats Dialog */}
      <Dialog open={Boolean(formatTarget)} onOpenChange={(o) => !o && setFormatTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Format Buku: {formatTarget?.title}</DialogTitle>
            <DialogDescription>
              Atur varian format cetak maupun digital beserta harga masing-masing.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {formatDraft.map((fmt, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end rounded-none border border-[#D8D2C8] p-3">
                <div className="col-span-3">
                  <Label>Format</Label>
                  <SelectInput
                    value={fmt.formatType}
                    onChange={(e) => {
                      const next = [...formatDraft];
                      next[idx] = { ...fmt, formatType: e.target.value };
                      setFormatDraft(next);
                    }}
                  >
                    {BOOK_FORMATS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </SelectInput>
                </div>
                <div className="col-span-3">
                  <Label>Harga (IDR)</Label>
                  <Input
                    type="number"
                    value={fmt.priceIdr}
                    onChange={(e) => {
                      const next = [...formatDraft];
                      next[idx] = { ...fmt, priceIdr: Number(e.target.value) };
                      setFormatDraft(next);
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <Label>ISBN Varian</Label>
                  <Input
                    value={fmt.isbn}
                    onChange={(e) => {
                      const next = [...formatDraft];
                      next[idx] = { ...fmt, isbn: e.target.value };
                      setFormatDraft(next);
                    }}
                  />
                </div>
                <div className="col-span-3 flex items-center justify-between gap-2 pb-1">
                  <label className="text-xs flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fmt.isAvailable}
                      onChange={(e) => {
                        const next = [...formatDraft];
                        next[idx] = { ...fmt, isAvailable: e.target.checked };
                        setFormatDraft(next);
                      }}
                    />
                    Tersedia
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setFormatDraft(formatDraft.filter((_, i) => i !== idx))}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setFormatDraft([
                  ...formatDraft,
                  {
                    formatType: 'EPUB',
                    isbn: '',
                    priceIdr: Math.round((formatTarget?.priceIdr || 100000) * 0.65),
                    weightGrams: 0,
                    dimensions: 'Digital',
                    isAvailable: true,
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Varian Format
            </Button>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setFormatTarget(null)}>Batal</Button>
              <Button variant="default" onClick={() => saveFormatsMutation.mutate()} disabled={saveFormatsMutation.isPending}>
                Simpan Format
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Marketplace Channels Dialog */}
      <Dialog open={Boolean(channelTarget)} onOpenChange={(o) => !o && setChannelTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Kanal Marketplace: {channelTarget?.title}</DialogTitle>
            <DialogDescription>
              Pilih kanal distribusi aktif untuk buku ini beserta tautan dan harga kanal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {channelDraft.map((ch, idx) => (
              <div key={ch.channelId} className="rounded-none border border-[#D8D2C8] p-3 space-y-2">
                <label className="flex items-center gap-2 font-medium text-sm text-[#141414] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ch.isListed}
                    onChange={(e) => {
                      const next = [...channelDraft];
                      next[idx] = { ...ch, isListed: e.target.checked };
                      setChannelDraft(next);
                    }}
                  />
                  {ch.channelName}
                </label>
                {ch.isListed && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6">
                    <div>
                      <Label>URL Listing</Label>
                      <Input
                        value={ch.externalUrl}
                        placeholder="https://..."
                        onChange={(e) => {
                          const next = [...channelDraft];
                          next[idx] = { ...ch, externalUrl: e.target.value };
                          setChannelDraft(next);
                        }}
                      />
                    </div>
                    <div>
                      <Label>Harga Kanal (IDR)</Label>
                      <Input
                        type="number"
                        value={ch.channelPriceIdr}
                        onChange={(e) => {
                          const next = [...channelDraft];
                          next[idx] = { ...ch, channelPriceIdr: e.target.value };
                          setChannelDraft(next);
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setChannelTarget(null)}>Batal</Button>
              <Button variant="default" onClick={() => saveChannelsMutation.mutate()} disabled={saveChannelsMutation.isPending}>
                Simpan Distribusi
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminImprintsModule() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('books:write');
  const canDelete = hasPermission('books:delete');
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<any | null>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [accentHex, setAccentHex] = useState('#6B1D2A');
  const [isActive, setIsActive] = useState(true);

  const query = useQuery({
    queryKey: ['admin-imprints'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/imprints');
      if (!res.ok) throw new Error('Gagal memuat imprint.');
      return res.json();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch(
        editing ? `/api/admin/imprints/${editing.id}` : '/api/admin/imprints',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({ code, name, tagline, description, accentHex, isActive }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan imprint.');
      return data;
    },
    onSuccess: () => {
      toast.success('Data imprint berhasil disimpan.');
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-imprints'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/imprints/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mengarsipkan imprint.');
    },
    onSuccess: () => {
      toast.success('Imprint diarsipkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-imprints'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        {canWrite && (
          <Button
            variant="default"
            onClick={() => {
              setEditing(null);
              setCode('');
              setName('');
              setTagline('');
              setDescription('');
              setAccentHex('#6B1D2A');
              setIsActive(true);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Imprint
          </Button>
        )}
      </div>

      <DataTable
        loading={query.isLoading}
        data={query.data?.imprints ?? []}
        rowKey={(i: any) => i.id}
        columns={[
          {
            key: 'name',
            header: 'Imprint',
            render: (i: any) => (
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-none border border-[#D8D2C8] shrink-0" style={{ backgroundColor: i.accentHex }} />
                <div>
                  <p className="font-semibold text-[#141414]">{i.name}</p>
                  <p className="text-xs font-mono text-[#5C5855]">{i.code}</p>
                </div>
              </div>
            ),
          },
          { key: 'tagline', header: 'Tagline', render: (i: any) => <span className="text-xs text-[#5C5855]">{i.tagline || '-'}</span> },
          {
            key: 'status',
            header: 'Status',
            render: (i: any) => <StatusBadge status={i.isActive ? 'ACTIVE' : 'DRAFT'} label={i.isActive ? 'Aktif' : 'Nonaktif'} tone={i.isActive ? 'karya' : 'neutral'} />,
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (i: any) => (
              <div className="flex justify-end gap-2">
                {canWrite && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(i);
                      setCode(i.code);
                      setName(i.name);
                      setTagline(i.tagline || '');
                      setDescription(i.description || '');
                      setAccentHex(i.accentHex || '#6B1D2A');
                      setIsActive(Boolean(i.isActive));
                      setOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                )}
                {canDelete && (
                  <Button size="sm" variant="destructive" onClick={() => archiveMutation.mutate(i.id)}>
                    Arsip
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Imprint' : 'Tambah Imprint'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => saveMutation.mutate(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Kode Imprint</Label>
                <Input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="PUSTAKA" />
              </div>
              <div>
                <Label>Warna Aksen Hex</Label>
                <Input required value={accentHex} onChange={(e) => setAccentHex(e.target.value)} placeholder="#6B1D2A" />
              </div>
            </div>
            <div>
              <Label>Nama Imprint</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Tagline</Label>
              <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <Textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Aktif ditampilkan
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={saveMutation.isPending}>Simpan</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminCategoriesModule() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('books:write');
  const canDelete = hasPermission('books:delete');
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<any | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');

  const query = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/categories');
      if (!res.ok) throw new Error('Gagal memuat kategori buku.');
      return res.json();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch(
        editing ? `/api/admin/categories/${editing.id}` : '/api/admin/categories',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({ name, slug, description }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan kategori.');
      return data;
    },
    onSuccess: () => {
      toast.success('Kategori buku tersimpan.');
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mengarsipkan kategori.');
    },
    onSuccess: () => {
      toast.success('Kategori buku diarsipkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const paged = useMemo(
    () =>
      filterAndPaginateRecords(query.data?.categories ?? [], {
        search,
        searchFields: [(c: any) => c.name, (c: any) => c.slug],
        page,
        pageSize: 10,
      }),
    [query.data?.categories, search, page],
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
          placeholder="Cari kategori buku..."
          className="sm:max-w-sm"
        />
        {canWrite && (
          <Button
            variant="default"
            onClick={() => {
              setEditing(null);
              setName('');
              setSlug('');
              setDescription('');
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Kategori
          </Button>
        )}
      </div>

      <DataTable
        loading={query.isLoading}
        data={paged.items}
        rowKey={(c: any) => c.id}
        columns={[
          {
            key: 'name',
            header: 'Nama Kategori',
            sortValue: (c: any) => c.name,
            render: (c: any) => (
              <div>
                <p className="font-semibold text-[#141414]">{c.name}</p>
                <p className="text-xs font-mono text-[#5C5855]">{c.slug}</p>
              </div>
            ),
          },
          { key: 'desc', header: 'Deskripsi', render: (c: any) => <span className="text-xs text-[#5C5855]">{c.description || '-'}</span> },
          { key: 'count', header: 'Jumlah Buku', align: 'right', sortValue: (c: any) => c.bookCount, render: (c: any) => <span className="font-mono text-xs">{c.bookCount} judul</span> },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (c: any) => (
              <div className="flex justify-end gap-2">
                {canWrite && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(c);
                      setName(c.name);
                      setSlug(c.slug || '');
                      setDescription(c.description || '');
                      setOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                )}
                {canDelete && (
                  <Button size="sm" variant="destructive" onClick={() => archiveMutation.mutate(c.id)}>
                    Arsip
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Pagination currentPage={paged.page} totalPages={paged.totalPages} totalItems={paged.total} onPageChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Kategori Buku' : 'Tambah Kategori Buku'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => saveMutation.mutate(e)} className="space-y-4">
            <div>
              <Label>Nama Kategori</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Slug URL (Opsional)</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="otomatis-dari-nama" />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={saveMutation.isPending}>Simpan</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminAuthorsModule() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<any | null>(null);
  const [open, setOpen] = useState(false);

  const [userId, setUserId] = useState('');
  const [penName, setPenName] = useState('');
  const [expertise, setExpertise] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [biography, setBiography] = useState('');
  const [royaltyBankName, setRoyaltyBankName] = useState('');
  const [royaltyAccountNumber, setRoyaltyAccountNumber] = useState('');

  const query = useQuery({
    queryKey: ['admin-authors'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/authors');
      if (!res.ok) throw new Error('Gagal memuat profil penulis.');
      return res.json();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch(
        editing ? `/api/admin/authors/${editing.id}` : '/api/admin/authors',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({
            userId: editing ? undefined : Number(userId),
            penName,
            expertise: expertise || null,
            affiliation: affiliation || null,
            biography: biography || null,
            royaltyBankName: royaltyBankName || null,
            royaltyAccountNumber: royaltyAccountNumber || null,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil penulis.');
      return data;
    },
    onSuccess: () => {
      toast.success('Profil penulis tersimpan.');
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-authors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/admin/authors/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mengarsipkan penulis.');
    },
    onSuccess: () => {
      toast.success('Profil penulis diarsipkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-authors'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const paged = useMemo(
    () =>
      filterAndPaginateRecords(query.data?.authors ?? [], {
        search,
        searchFields: [(a: any) => a.penName, (a: any) => a.userEmail, (a: any) => a.expertise],
        page,
        pageSize: 8,
      }),
    [query.data?.authors, search, page],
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
          placeholder="Cari nama pena, email, atau kepakaran..."
          className="sm:max-w-sm"
        />
        <Button
          variant="default"
          onClick={() => {
            setEditing(null);
            setUserId(String(query.data?.candidateUsers?.[0]?.id ?? ''));
            setPenName('');
            setExpertise('');
            setAffiliation('');
            setBiography('');
            setRoyaltyBankName('');
            setRoyaltyAccountNumber('');
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Profil Penulis
        </Button>
      </div>

      <DataTable
        loading={query.isLoading}
        data={paged.items}
        rowKey={(a: any) => a.id}
        columns={[
          {
            key: 'penName',
            header: 'Penulis',
            sortValue: (a: any) => a.penName,
            render: (a: any) => (
              <div>
                <p className="font-semibold text-[#141414]">{a.penName}</p>
                <p className="text-xs text-[#5C5855]">{a.userEmail}</p>
              </div>
            ),
          },
          { key: 'expertise', header: 'Bidang / Afiliasi', render: (a: any) => <span className="text-xs text-[#5C5855]">{a.expertise || '-'} · {a.affiliation || '-'}</span> },
          { key: 'books', header: 'Judul', align: 'right', render: (a: any) => <span className="font-mono text-xs">{a.booksCount} buku</span> },
          {
            key: 'bank',
            header: 'Rekening Royalti',
            render: (a: any) => <span className="text-xs font-mono text-[#5C5855]">{a.royaltyBankName ? `${a.royaltyBankName} · ${a.royaltyAccountNumber}` : '-'}</span>,
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (a: any) => (
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(a);
                    setPenName(a.penName || '');
                    setExpertise(a.expertise || '');
                    setAffiliation(a.affiliation || '');
                    setBiography(a.biography || '');
                    setRoyaltyBankName(a.royaltyBankName || '');
                    setRoyaltyAccountNumber(a.royaltyAccountNumber || '');
                    setOpen(true);
                  }}
                >
                  Edit
                </Button>
                <Button size="sm" variant="destructive" onClick={() => archiveMutation.mutate(a.id)}>
                  Arsip
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Pagination currentPage={paged.page} totalPages={paged.totalPages} totalItems={paged.total} onPageChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Profil Penulis' : 'Tambah Profil Penulis'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => saveMutation.mutate(e)} className="space-y-4">
            {!editing && (
              <div>
                <Label>Akun Pengguna</Label>
                <SelectInput required value={userId} onChange={(e) => setUserId(e.target.value)}>
                  <option value="">Pilih pengguna...</option>
                  {(query.data?.candidateUsers ?? []).map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </SelectInput>
              </div>
            )}
            <div>
              <Label>Nama Pena</Label>
              <Input required value={penName} onChange={(e) => setPenName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Bidang Keahlian</Label>
                <Input value={expertise} onChange={(e) => setExpertise(e.target.value)} />
              </div>
              <div>
                <Label>Afiliasi</Label>
                <Input value={affiliation} onChange={(e) => setAffiliation(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Biografi</Label>
              <Textarea rows={3} value={biography} onChange={(e) => setBiography(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Bank Royalti</Label>
                <Input value={royaltyBankName} onChange={(e) => setRoyaltyBankName(e.target.value)} placeholder="BCA / Mandiri" />
              </div>
              <div>
                <Label>Nomor Rekening</Label>
                <Input value={royaltyAccountNumber} onChange={(e) => setRoyaltyAccountNumber(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={saveMutation.isPending}>Simpan</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
