# Panduan Database & Migrasi — LIMENA

## 1. Gambaran Umum

LIMENA menggunakan **PostgreSQL** dengan **Drizzle ORM** (`src/db/schema.ts`, konfigurasi `src/db/drizzle.config.ts`).

Ketika `SQL_HOST` dan `SQL_DB_NAME` **belum diatur**, aplikasi secara otomatis menggunakan database fallback in-memory untuk keperluan pratinjau/pengembangan. Data pada fallback in-memory **tidak persisten** dan akan direset saat server dimulai ulang. **Jangan gunakan fallback in-memory di produksi.**

## 2. Kelompok Tabel Utama

- **Pengguna & RBAC:** `users`, `roles`, `permissions`, `role_permissions`, `auth_sessions`, `author_profiles`.
- **Katalog & CMS:** `imprints`, `categories`, `books`, `book_formats`, `book_marketplace_listings`, `articles`, `cms_banners`, `testimonials`, `faqs`, `editorial_settings`.
- **Kurasi Limena Pustaka:** `manuscripts`, `submissions`, `manuscript_versions`, `editorial_reviews`, `editorial_decisions`, `editorial_notes`.
- **Layanan Limena Karya & Proyek:** `services_catalog`, `service_packages`, `service_addons`, `service_requests`, `service_workflow_logs`, `quotations`, `quotation_items`, `contracts`, `contract_versions`, `client_projects`, `project_milestones`, `project_deliverables`, `project_comments`, `project_revisions`.
- **Produksi 11 Tahap & Royalti:** `production_jobs` (kolom `stage_workflow` JSONB untuk 11 tahap), `production_tasks`, `production_proofs`, `royalty_ledger`, `royalty_statements`.
- **E-Commerce & Keuangan:** `carts`, `cart_items`, `orders`, `order_items`, `shipments`, `invoices`, `payments`, `payment_events`, `vouchers`, `inventory_movements`, `ebook_downloads`.
- **Operasional & Audit:** `file_assets`, `notifications`, `audit_logs`.

## 3. Persiapan PostgreSQL Baru

```sql
CREATE DATABASE limena_prod;
CREATE USER limena_app WITH ENCRYPTED PASSWORD '<ganti-password-kuat>';
GRANT ALL PRIVILEGES ON DATABASE limena_prod TO limena_app;
```

Isi variabel lingkungan `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, serta `SQL_ADMIN_USER` & `SQL_ADMIN_PASSWORD`.

## 4. Migrasi Skema (Drizzle Kit)

```bash
# Periksa & terapkan skema ke PostgreSQL
npx drizzle-kit push --config=src/db/drizzle.config.ts

# Atau generate file migrasi SQL untuk audit perubahan
npx drizzle-kit generate --config=src/db/drizzle.config.ts
npx drizzle-kit migrate --config=src/db/drizzle.config.ts
```

> **Catatan Perubahan Skema Terbaru (Prompt 11):** Pastikan kolom tambahan `production_jobs.stage_workflow`, `production_tasks.{description,file_asset_id,file_name,file_url,comments}`, `royalty_ledger.{payout_method,payout_reference,paid_at}`, dan `royalty_statements.{payment_method,payment_reference,payment_history}` telah ikut termigrasi saat pertama kali menjalankan `drizzle-kit push`.

## 5. Data Awal (Seeding)

Fungsi `ensureSeeded()` bersifat idempoten dan dipanggil otomatis saat server mengakses domain. Seed mencakup:
- Katalog buku awal, imprint, kategori, artikel CMS.
- Katalog layanan, paket, dan add-on Limena Karya.
- Akun demo penulis dan pelanggan (hanya untuk pengembangan — **hapus/nonaktifkan data demo sebelum go-live produksi**).
- Admin utama di-bootstrap berdasarkan `ADMIN_EMAIL` pada login pertama atau proses seed.

## 6. Verifikasi Integritas Database

- Pastikan koneksi menggunakan SSL/TLS di lingkungan produksi terkelola.
- Gunakan user database berbeda untuk runtime (`limena_app`, tanpa izin `DROP DATABASE`) dan migrasi (`SQL_ADMIN_USER`).
- Aktifkan backup otomatis harian (lihat [`BACKUP_RESTORE.md`](BACKUP_RESTORE.md)).
