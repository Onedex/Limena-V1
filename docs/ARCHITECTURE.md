# Arsitektur Sistem & Panduan Pengembangan — LIMENA (PT Lintas Menara Nalar)

## 1. Architecture Overview

LIMENA menggunakan arsitektur **Unified Full-Stack Modular Monolith** di mana frontend SPA dan backend REST API berjalan dalam satu layanan Node.js (`server.ts` pada port `3000`) dengan satu basis data utama PostgreSQL.

- **Single Backend & Single Database**: Seluruh 10 modul (Website Publik, Limena Pustaka, Limena Karya, Toko Buku, Portal Penulis, Portal Pelanggan, Dashboard Admin, Sistem Kurasi, Lini Produksi, Invoice/Royalti) berbagi satu database PostgreSQL dan satu API server Express.
- **Alur Permintaan**:
  1. Klien React (`src/pages/*`) memanggil `/api/*` melalui `fetch` atau `authFetch` (menyertakan `Authorization: Bearer <Firebase ID Token>`).
  2. Middleware `requireAuth` (`src/middleware/auth.ts`) memverifikasi token menggunakan `firebase-admin` dan menyinkronkan profil pengguna secara atomik ke tabel `users`.
  3. Middleware `requireRole` memvalidasi peran (`ADMIN`, `EDITOR`, `AUTHOR`, `CUSTOMER`, `USER`) sebelum mengakses atau memutasi data.
  4. Lapisan domain (`src/lib/domain.ts`) menegakkan aturan bisnis murni (kurasi A/B/C/D, persetujuan eksplisit Grade B, alur Limena Karya, progres produksi, serta kalkulasi royalti).
  5. Penyimpanan berkas (`src/lib/storage.ts`) menyimpan metadata di tabel `file_assets` PostgreSQL dan menempatkan berkas di penyimpanan objek lokal (`./object_storage`) saat pengembangan atau S3 eksternal saat tersedia.

## 2. Folder Structure

```text
/
├── docs/
│   ├── API.md                   # Referensi lengkap endpoint REST API /api/v1
│   └── ARCHITECTURE.md          # Dokumentasi arsitektur & panduan pengembangan
├── object_storage/              # Penyimpanan objek lokal terisolasi (gitignored)
├── src/
│   ├── assets/images/           # Aset visual editorial hasil generasi
│   ├── components/
│   │   ├── ui/                  # Komponen dasar bergaya shadcn/ui + Radix UI
│   │   ├── BookCover.tsx        # Kartu sampul buku dengan fallback editorial
│   │   ├── CartContext.tsx      # State keranjang belanja toko buku
│   │   ├── CartDrawer.tsx       # Drawer checkout pesanan ke PostgreSQL
│   │   ├── ErrorBoundary.tsx    # Penangkap error runtime tingkat aplikasi React
│   │   ├── Layout.tsx           # Layout shell 3-zona & footer ekosistem
│   │   └── StateViews.tsx       # Komponen Loading, Empty, Error, dan AuthGate
│   ├── config/
│   │   ├── env.ts               # Konfigurasi environment (dev, staging, production)
│   │   └── env.test.ts          # Unit test konfigurasi & error handling
│   ├── context/
│   │   └── AuthContext.tsx      # Integrasi Firebase Auth + sinkronisasi profil DB
│   ├── db/
│   │   ├── drizzle.config.ts    # Konfigurasi skema PostgreSQL Drizzle Kit
│   │   ├── index.ts             # Pool koneksi pg (Object Method SQL_*)
│   │   ├── schema.ts            # Definisi 42 tabel relasional PostgreSQL (33 domain)
│   │   ├── seed.ts              # Data awal komprehensif & idempoten
│   │   └── users.ts             # Upsert profil & bootstrap admin utama
│   ├── lib/
│   │   ├── domain.ts            # Logika bisnis murni & kalkulasi royalti
│   │   ├── domain.test.ts       # Unit test aturan kurasi & alur layanan
│   │   ├── errors.ts            # Kelas AppError & middleware error Express
│   │   ├── firebase-admin.ts    # Verifikator token sisi server (firebase-admin)
│   │   ├── firebase.ts          # SDK klien Firebase Auth & authFetch
│   │   ├── storage.ts           # Abstraksi S3-compatible / local-object-store
│   │   ├── storage.test.ts      # Unit test fallback penyimpanan tanpa S3
│   │   └── utils.ts             # Utilitas penggabungan kelas Tailwind (cn)
│   ├── middleware/
│   │   └── auth.ts              # Middleware requireAuth & requireRole
│   ├── server/
│   │   ├── controllers/         # Handler HTTP REST API /api/v1
│   │   ├── middleware/          # CORS allowlist, rate limiter, audit logger, RBAC v1
│   │   ├── routes/              # Router modular /api/v1
│   │   ├── services/            # Layanan bisnis & transaksi database per domain
│   │   ├── utils/               # Hashing scrypt & penandatanganan token HMAC
│   │   └── validators/          # Skema validasi Zod v4 untuk seluruh endpoint v1
│   ├── pages/
│   │   ├── AdminDashboardPage.tsx
│   │   ├── AuthorPortalPage.tsx
│   │   ├── BookDetailPage.tsx
│   │   ├── BookstorePage.tsx
│   │   ├── CustomerPortalPage.tsx
│   │   ├── HomePage.tsx
│   │   ├── KaryaPage.tsx
│   │   └── PustakaPage.tsx
│   ├── App.tsx                  # Definisi rute React Router & QueryClient
│   ├── index.css                # Token visual Tailwind CSS v4 & tipografi
│   └── main.tsx                 # Entry point React DOM
├── .env.example                 # Template environment variables
├── firebase-applet-config.json  # Konfigurasi publik Firebase Auth proyek
├── metadata.json                # Identitas aplikasi LIMENA
├── package.json                 # Skrip & dependensi proyek
├── server.ts                    # Server Express + API (/api & /api/v1) + Vite middleware
├── tsconfig.json                # Konfigurasi TypeScript
└── vite.config.ts               # Konfigurasi bundler Vite
```

## 3. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, shadcn/ui (Radix UI + CVA), React Router v7, TanStack Query v5, React Hook Form + Zod.
- **Backend**: Node.js, Express 4, REST API (`/api/*` dan `/api/v1/*`), TypeScript (`tsx`).
- **Database**: PostgreSQL (Cloud SQL Developer Edition) dengan **Drizzle ORM** (`drizzle-orm`, `drizzle-kit`, `pg`) mencakup 42 tabel relasional pada 33 domain bisnis. *Catatan teknis: lingkungan Cloud SQL di AI Studio menggunakan Drizzle ORM dengan parameter `SQL_*` sebagai standar koneksi dan migrasi skema pengganti Prisma.*
- **Autentikasi & Keamanan**: Hashing kata sandi `crypto.scrypt`, token sesi HMAC-SHA256 & Firebase Authentication (`firebase-admin`), validasi Zod, rate limiter, CORS allowlist, RBAC, dan audit logging.
- **Penyimpanan File**: Metadata di PostgreSQL (`file_assets`), muatan di penyimpanan objek lokal saat dev atau S3-compatible opsional di produksi.

## 4. Environment Configuration (Development, Staging, Production)

Konfigurasi tahap runtime diatur melalui `APP_ENV` (`development` | `staging` | `production`) atau `NODE_ENV` pada `src/config/env.ts`:

- **Development (`APP_ENV=development`)**: Express menjalankan Vite middleware (`middlewareMode: true`), log terperinci aktif, dan penyimpanan objek menggunakan `./object_storage` tanpa memerlukan kredensial S3.
- **Staging (`APP_ENV=staging`)**: Dapat menggunakan instance/database staging dan log diagnostik aktif sebelum promosi ke produksi.
- **Production (`APP_ENV=production` / `NODE_ENV=production`)**: Express menyajikan hasil build statis `dist/`, menonaktifkan log verbose pengembangan, dan mendukung bucket S3 eksternal bila `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, dan `S3_SECRET_ACCESS_KEY` diisi.

Lihat `.env.example` untuk daftar lengkap variabel wajib platform (`SQL_*`, `APP_URL`) dan variabel opsional (`ADMIN_EMAIL`, `S3_*`, `GEMINI_API_KEY`).

## 5. Standar Penamaan (Naming Standards)

1. **Berkas & Direktori**:
   - Komponen & Halaman React: `PascalCase.tsx` (`HomePage.tsx`, `BookCover.tsx`).
   - Modul utilitas, database, middleware, konfigurasi: `kebab-case.ts` atau `camelCase.ts` (`firebase-admin.ts`, `domain.ts`, `env.ts`).
   - Unit test: `*.test.ts` berdampingan dengan modul yang diuji.
2. **Komponen & Fungsi**:
   - Komponen React: `PascalCase`.
   - Hook & fungsi helper: `camelCase` (`useAuth`, `formatIdr`).
3. **REST API Endpoints**:
   - Jamak & deskriptif berbasis sumber daya: `/api/books`, `/api/manuscripts`, `/api/service-requests`, `/api/invoices`, `/api/orders`, `/api/production`.
   - Aksi transisi spesifik: `POST /api/manuscripts/:id/grade-b-consent`, `PATCH /api/invoices/:id/verify`.
4. **Database PostgreSQL**:
   - Nama tabel & kolom SQL: `snake_case` jamak (`service_requests`, `royalty_ledger`, `file_assets`).
   - Properti Drizzle di TypeScript: `camelCase` (`authorUserId`, `priceIdr`).

## 6. Development Guide

- **Menjalankan aplikasi (Development)**: `npm run dev` (menjalankan `tsx server.ts` di port `3000`).
- **Build Produksi & Menjalankan**: `npm run build` lalu `NODE_ENV=production npm start`.
- **Pemeriksaan Tipe (Typecheck / Lint)**: `npm run lint`.
- **Menjalankan Unit Test**:
  ```bash
  npx --yes tsx --test src/lib/domain.test.ts
  npx --yes tsx --test src/lib/storage.test.ts
  npx --yes tsx --test src/config/env.test.ts
  ```
- **Sinkronisasi Skema Database**: Menggunakan `src/db/drizzle.config.ts` dengan `SQL_ADMIN_USER` dan `SQL_ADMIN_PASSWORD`.
