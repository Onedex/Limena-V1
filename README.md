# LIMENA — Platform Penerbitan & Layanan Editorial (PT Lintas Menara Nalar)

Platform full-stack terintegrasi untuk **Limena Pustaka** (penerbitan kurasi Grade A/B/C/D), **Limena Karya** (layanan editorial & ghostwriting profesional), toko buku cetak/ebook, produksi 11 tahap, royalti berbasis kontrak, dan distribusi marketplace.

> **Status Kesiapan Produksi:** Kode telah lulus uji integrasi skenario A–Q, audit keamanan dasar, kompilasi, dan pemeriksaan tipe. Namun sistem **belum siap produksi penuh** sebelum PostgreSQL produksi aktif & termigrasi, upload/streaming biner S3 diimplementasikan, gateway pembayaran nyata dikonfigurasi & diuji dengan `PAYMENT_WEBHOOK_SECRET`, serta domain/HTTPS/monitoring diaktifkan. Lihat [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Tumpukan Teknologi

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, React Router v7, TanStack Query v5, Radix UI, Lucide Icons, Zod.
- **Backend:** Node.js 22+, Express 4, TypeScript (`tsx`), REST API (`/api/*` & `/api/v1/*`).
- **Database:** PostgreSQL dengan Drizzle ORM (`src/db/schema.ts`). *Mode fallback in-memory aktif secara otomatis hanya saat `SQL_HOST`/`SQL_DB_NAME` kosong (khusus pengembangan/pratinjau).*
- **Autentikasi & Keamanan:** Firebase Auth (`firebase-admin`) + token sesi lokal HMAC-SHA256 (`lmn.*`), `crypto.scrypt` untuk hash kata sandi, RBAC granular, rate limiting, CSRF Origin check, dan HMAC-SHA256 webhook verification.

## Panduan Instalasi (Installation Guide)

### Prasyarat
- Node.js `>= 20.x` (disarankan `22.x`)
- `npm` atau `bun`
- PostgreSQL `>= 15` (opsional untuk pengembangan lokal dengan fallback in-memory, wajib untuk staging/produksi)

### Langkah Instalasi
```bash
git clone <url-repositori-limena>
cd limena
npm install
cp .env.example .env
```

Isi variabel lingkungan pada `.env` (lihat panduan di bawah).

### Menjalankan Aplikasi
```bash
# Development (Express + Vite middleware pada port 3000)
npm run dev

# Pemeriksaan tipe TypeScript
npm run lint

# Menjalankan seluruh unit test
find src -name '*.test.ts' | sort | xargs -r npx tsx --test

# Build produksi & jalankan server produksi
npm run build
NODE_ENV=production npm start
```

## Panduan Environment Variables

Seluruh template variabel berada di [`.env.example`](.env.example). Jangan pernah menyimpan file `.env` atau rahasia ke Git.

| Variabel | Wajib Produksi | Keterangan |
| --- | --- | --- |
| `APP_ENV` / `NODE_ENV` | Ya | `development`, `staging`, atau `production`. |
| `PORT` | Ya | Port HTTP server (default `3000`). |
| `APP_URL` | Ya | URL publik aplikasi (contoh: `https://limena.id`). |
| `CORS_ALLOWED_ORIGINS` | Opsional | Daftar origin tambahan dipisahkan koma. |
| `ADMIN_EMAIL` | Ya | Email akun Admin utama untuk bootstrap awal. |
| `AUTH_TOKEN_SECRET` | Ya | Secret acak kuat (≥ 32 byte hex) untuk tanda tangan token sesi `lmn.*`. |
| `PAYMENT_WEBHOOK_SECRET` | Ya | Secret HMAC-SHA256 untuk memverifikasi webhook pembayaran (`POST /api/ecommerce/webhook`). Tanpa variabel ini, webhook gagal tertutup dengan HTTP `503`. |
| `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD` | Ya | Koneksi aplikasi PostgreSQL. |
| `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` | Migrasi | Kredensial administrator database untuk `drizzle-kit`. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Disarankan | Konfigurasi object storage S3-compatible (*saat ini masih memerlukan implementasi SDK put/get biner sebelum diaktifkan di produksi*). |
| `GEMINI_API_KEY` | Opsional | Hanya diperlukan jika mengaktifkan fitur berbasis AI. |

> *Catatan:* `EBOOK_SIGNING_SECRET` opsional; jika tidak disetel, server membuat kunci acak sementara di memori saat startup (tautan unduhan ebook akan kedaluwarsa saat restart server).

## Dokumentasi Lengkap

- [Arsitektur Sistem](docs/ARCHITECTURE.md)
- [Dokumentasi Database & Migrasi](docs/DATABASE.md)
- [Dokumentasi REST API](docs/API.md)
- [Panduan Deployment Produksi](docs/DEPLOYMENT.md)
- [Panduan Pengguna (Admin, Penulis, Pelanggan)](docs/USER_GUIDES.md)
- [Panduan Backup & Restore](docs/BACKUP_RESTORE.md)
