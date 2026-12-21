# Dokumentasi REST API v1 — LIMENA (PT Lintas Menara Nalar)

Base URL: `/api/v1`

## 1. Keamanan, Autentikasi, CORS & Rate Limiting

- **Autentikasi Ganda (`Authorization: Bearer <token>`)**:
  - **Token Lokal (`lmn.*`)**: Diterbitkan oleh `POST /api/v1/auth/register` dan `POST /api/v1/auth/login` menggunakan tanda tangan HMAC-SHA256. Kata sandi di-hash dengan `crypto.scrypt` + salt acak 16-byte (`timingSafeEqual`, tanpa teks biasa).
  - **Firebase ID Token**: Diverifikasi melalui `firebase-admin` dan disinkronkan ke tabel `users` PostgreSQL.
- **RBAC (Role-Based Access Control)**:
  - Peran bawaan: `ADMIN`, `EDITOR`, `AUTHOR`, `CUSTOMER`, `USER`.
  - Penetapan hak akses granular tersimpan di tabel `roles`, `permissions`, dan `role_permissions`.
- **Rate Limiting**:
  - Umum `/api/v1/*`: 180 permintaan / menit per IP.
  - Autentikasi (`/api/v1/auth/register`, `/api/v1/auth/login`): 30 permintaan / 15 menit per IP.
- **CORS Allowlist**:
  - Hanya mengizinkan origin terdaftar (`APP_URL`, `http://localhost:3000`, `CORS_ALLOWED_ORIGINS`, dan domain `*.run.app`), tanpa wildcard `*`.
- **Format Error Standar**:
  ```json
  {
    "error": "Pesan kesalahan yang mudah dipahami",
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | RATE_LIMITED | INTERNAL_ERROR"
  }
  ```

---

## 2. Daftar Endpoint `/api/v1`

### Health Check
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Publik | Status layanan API v1. |

### Authentication (`/api/v1/auth`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Publik | Registrasi akun baru (`email`, `password` min 8 karakter, `name`, `phone?`). |
| `POST` | `/api/v1/auth/login` | Publik | Masuk dengan email dan kata sandi, mengembalikan Bearer token `lmn.*`. |
| `GET` | `/api/v1/auth/me` | Login | Mendapatkan profil pengguna aktif dan daftar `permissions`. |
| `POST` | `/api/v1/auth/logout` | Login | Mencabut token sesi aktif dan mencatat audit log. |

### User Management (`/api/v1/users`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/users` | `ADMIN` | Daftar seluruh pengguna aktif (tanpa `passwordHash`). |
| `GET` | `/api/v1/users/:id` | `ADMIN` / Pemilik | Detail profil pengguna tertentu. |
| `PATCH` | `/api/v1/users/:id` | `ADMIN` / Pemilik | Perbarui nama, telepon, bio, rekening bank, atau status aktif (khusus Admin). |
| `DELETE` | `/api/v1/users/:id` | `ADMIN` | Soft delete pengguna (`deleted_at`, `is_active=false`). |

### Role & Permission Management (`/api/v1/roles`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/roles` | `ADMIN` | Daftar peran beserta matriks izin (`permissions`). |
| `GET` | `/api/v1/roles/permissions` | `ADMIN` | Daftar seluruh izin sistem. |
| `POST` | `/api/v1/roles` | `ADMIN` | Tambah peran baru beserta izinnya. |
| `PATCH` | `/api/v1/roles/users/:userId` | `ADMIN` (`users:manage`) | Ubah peran pengguna (`ADMIN`, `EDITOR`, `AUTHOR`, `CUSTOMER`, `USER`). |

### Book, Imprint & Category Management (`/api/v1/books`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/books/taxonomy` | Publik | Daftar imprint (`PUSTAKA`, `KARYA`) dan kategori buku. |
| `GET` | `/api/v1/books` | Publik | Katalog buku terbit (filter `?imprint=`, `?category=`, `?q=`). |
| `GET` | `/api/v1/books/:slugOrId` | Publik | Detail buku beserta format (`PAPERBACK`, `EPUB`) dan kategori. |
| `POST` | `/api/v1/books` | `ADMIN`, `EDITOR` | Tambah buku baru + format awal + pergerakan stok awal (transaksional). |
| `PATCH` | `/api/v1/books/:id` | `ADMIN`, `EDITOR` | Perbarui metadata atau stok buku. |
| `DELETE` | `/api/v1/books/:id` | `ADMIN` | Soft delete buku (`deleted_at`). |

### Author Management (`/api/v1/authors`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/authors` | Publik | Daftar profil penulis terdaftar. |
| `GET` | `/api/v1/authors/:id` | Publik | Detail penulis dan daftar buku terbitannya. |
| `PUT` | `/api/v1/authors/profile` | Login | Buat/perbarui profil kepenulisan dan rekening royalti pengguna aktif. |

### Submission & Editorial Curation (`/api/v1/submissions`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/submissions` | Login | Pengajuan naskah (kurator melihat semua; penulis melihat miliknya). |
| `POST` | `/api/v1/submissions` | Login | Kirim naskah baru ke Limena Pustaka (membuat `manuscripts`, `submissions`, `manuscript_versions` v1). |
| `POST` | `/api/v1/submissions/:id/versions` | Pemilik / `ADMIN` | Unggah versi revisi naskah baru. |
| `POST` | `/api/v1/submissions/:id/reviews` | `ADMIN`, `EDITOR` | Tambah skor penilaian editorial (orisinalitas, struktur, potensi pasar). |
| `POST` | `/api/v1/submissions/:id/decisions` | `ADMIN`, `EDITOR` | Putuskan Grade `A` / `B` / `C` / `D` dan kirim notifikasi ke penulis. |
| `POST` | `/api/v1/submissions/:id/grade-b-consent` | Pemilik / `ADMIN` | Persetujuan eksplisit penulis atas penawaran Limena Karya pada naskah Grade B (`ACCEPT` / `DECLINE`). |

### Service & Quotation Management (`/api/v1/services`, `/api/v1/quotations`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/services` | Publik | Katalog 8 layanan Limena Karya beserta paket harga (`service_packages`). |
| `GET` | `/api/v1/services/requests` | Login | Daftar permintaan layanan beserta rincian quotation. |
| `POST` | `/api/v1/services/requests` | Login | Ajukan permintaan layanan profesional Limena Karya. |
| `GET` | `/api/v1/quotations` | Login | Daftar quotation. |
| `POST` | `/api/v1/quotations` | `ADMIN` | Terbitkan quotation terperinci (`quotation_items`) secara transaksional. |
| `POST` | `/api/v1/quotations/:id/respond` | Pelanggan / `ADMIN` | Setujui atau tolak quotation; persetujuan otomatis menerbitkan kontrak & invoice. |

### Order, Cart & Shipment Management (`/api/v1/orders`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/orders/cart` | Login | Ambil keranjang belanja aktif pengguna. |
| `POST` | `/api/v1/orders/cart` | Login | Tambah/ubah item keranjang. |
| `GET` | `/api/v1/orders` | Login | Riwayat pesanan toko buku beserta item, invoice, dan pengiriman. |
| `POST` | `/api/v1/orders` | Login | Checkout pesanan toko buku (transaksional: order + items + invoice + shipment). |
| `PATCH` | `/api/v1/orders/:id/shipment` | `ADMIN`, `EDITOR` | Perbarui status pengiriman (`PREPARING`, `SHIPPED`, `DELIVERED`) & resi. |

### Payment & Invoice Management (`/api/v1/payments`)
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/payments/invoices` | Login | Daftar invoice beserta riwayat pembayaran & event verifikasi. |
| `POST` | `/api/v1/payments/invoices/:invoiceId` | Login | Kirim konfirmasi & bukti transfer pembayaran (`payments` + `payment_events`). |
| `PATCH` | `/api/v1/payments/:paymentId/verify` | `ADMIN` | Verifikasi atau tolak pembayaran secara transaksional (mengaktifkan produksi Karya atau mencatat royalti & mutasi stok Pustaka). |

### CMS, Notifications & Audit Logs
| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/v1/cms/articles` | Publik / Staf (`?all=true`) | Daftar esai & artikel redaksi terbit. Parameter `?all=true` untuk menyertakan draf mewajibkan autentikasi `ADMIN`/`EDITOR`. |
| `GET` | `/api/v1/cms/articles/:slug` | Publik | Baca artikel lengkap berdasarkan slug. |
| `POST` | `/api/v1/cms/articles` | `ADMIN`, `EDITOR` | Buat artikel CMS baru. |
| `PATCH` | `/api/v1/cms/articles/:id` | `ADMIN`, `EDITOR` | Perbarui atau terbitkan artikel CMS. |
| `DELETE` | `/api/v1/cms/articles/:id` | `ADMIN` | Soft delete artikel CMS. |
| `GET` | `/api/v1/notifications` | Login | Daftar notifikasi pengguna. |
| `PATCH` | `/api/v1/notifications/:id/read` | Login | Tandai notifikasi sebagai sudah dibaca. |
| `GET` | `/api/v1/audit-logs` | `ADMIN` | Jejak audit aktivitas sensitif & finansial. |

---

## 3. Keamanan Tambahan & Header

- **Security Headers:** Server menetapkan `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`.
- **Proteksi CSRF (Cookie Auth):** Permintaan mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) yang menggunakan cookie `limena_session` tanpa header `Authorization: Bearer` diverifikasi terhadap `Origin`/`Referer` vs `X-Forwarded-Host`/`Host` (dikecualikan untuk webhook HMAC `/api/ecommerce/webhook`).
- **Pembatasan Upload (`POST /api/files`):** Rate limit 30 unggahan/menit per IP; kategori aset katalog, CMS, produksi, dan deliverable proyek dibatasi khusus `ADMIN`/`EDITOR`.

---

## 4. E-Commerce, Webhook Pembayaran & Ebook (`/api/ecommerce`)

| Metode | Path | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/ecommerce/cart` | Login | Keranjang belanja aktif. |
| `POST` | `/api/ecommerce/cart` | Login | Tambah/ubah item keranjang. |
| `DELETE` | `/api/ecommerce/cart/:id` | Login | Hapus item keranjang. |
| `POST` | `/api/ecommerce/voucher/apply` | Login | Validasi & hitung diskon voucher. |
| `POST` | `/api/ecommerce/checkout` | Login | Checkout pesanan (ongkos kirim dihitung di server sesuai kurir terpilih). |
| `POST` | `/api/ecommerce/webhook` | HMAC-SHA256 | Webhook pembayaran gateway. **Wajib** `PAYMENT_WEBHOOK_SECRET` di server (jika kosong mengembalikan `503`). Signature = `HMAC_SHA256(secret, "{orderCode}\|{transactionId}\|{status}\|{amount}")`. Bersifat idempoten dan mencatat royalti berbasis kontrak otomatis. |
| `GET` | `/api/ecommerce/ebooks/:bookId/download-token` | Login (Pemilik Lunas) | Terbitkan token unduhan bertanda tangan (berlaku 2 jam) untuk pesanan `PAID`, `PROCESSING`, `SHIPPED`, `DELIVERED`, atau `COMPLETED`. |
| `GET` | `/api/ecommerce/ebooks/download?token=...&b=...` | Token valid | Unduh file ebook (dibatasi ketat di dalam `object_storage/`). |

---

## 5. Produksi 11 Tahap, Royalti Kontrak, Marketplace & Laporan (`/api/admin`)

- **Produksi 11 Tahap & Tugas:** Manajemen status, PIC, deadline, catatan, file, komentar, persetujuan, dan riwayat aktivitas per tahap pada `/api/admin/production/*`.
- **Royalti Fleksibel Berbasis Kontrak:** Perhitungan berdasarkan kontrak aktif `PUSTAKA_PUBLISHING`, format buku, potongan kontrak, pencairan, dan riwayat pembayaran pada `/api/admin/royalties/*`.
- **Marketplace Eksternal & Adapter:** CRUD kanal & URL produk (`http://`/`https://` tervalidasi) pada `/api/admin/marketplace/*`. Adapter integrasi API resmi berstatus stub (`autoSyncSupported: false`) sampai API resmi tersedia & disetujui.
- **Laporan Aktual:** `/api/admin/reports/*` menyajikan agregasi aktual dari database untuk produksi, penjualan, royalti, pendapatan, distribusi, kinerja buku, imprint, dan marketplace.

