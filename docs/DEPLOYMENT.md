# Panduan Deployment Produksi — LIMENA

## 1. Status Kesiapan Produksi Saat Ini

**Belum siap produksi penuh.** Sebelum membuka akses publik:
1. Sediakan & migrasikan PostgreSQL produksi (hindari fallback in-memory).
2. Implementasikan upload & streaming biner nyata ke S3/GCS di `src/lib/storage.ts` (saat ini mode S3 hanya mencatat metadata tanpa mengirim byte ke bucket).
3. Setel secret produksi kuat: `AUTH_TOKEN_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `EBOOK_SIGNING_SECRET`, dan kredensial Firebase/DB.
4. Uji end-to-end payment gateway nyata (Midtrans/Xendit/sesuai kontrak) termasuk signature webhook HMAC-SHA256.
5. Aktifkan domain, HTTPS (Caddy/Nginx + Let's Encrypt), backup terjadwal, logging terpusat, dan monitoring uptime/alerting.

## 2. Build Produksi

```bash
npm ci
npm run lint
find src -name '*.test.ts' | sort | xargs -r npx tsx --test
npm run build
```

Hasil build frontend SPA berada di `dist/`. Server Express (`server.ts`) menyajikan aset statis `dist/` secara otomatis ketika `NODE_ENV=production`.

## 3. Environment Variables Wajib

```env
NODE_ENV=production
APP_ENV=production
PORT=3000
APP_URL=https://limena.domainanda.id
CORS_ALLOWED_ORIGINS=https://limena.domainanda.id
ADMIN_EMAIL=admin@domainanda.id
AUTH_TOKEN_SECRET=<openssl rand -hex 32>
PAYMENT_WEBHOOK_SECRET=<openssl rand -hex 32>
EBOOK_SIGNING_SECRET=<openssl rand -hex 32>
SQL_HOST=<host-postgres>
SQL_DB_NAME=limena_prod
SQL_USER=limena_app
SQL_PASSWORD=<password-kuat>
```

> Untuk `S3_*`, jangan aktifkan sebelum klien SDK PUT/GET streaming di `src/lib/storage.ts` selesai diimplementasikan dan diuji. Jika masih memakai volume lokal sementara, mount persistent volume pada `/app/object_storage` dan jadwalkan backup rutin.

## 4. Menjalankan Backend + Frontend

### Opsi A — Systemd / Node.js Langsung
```ini
[Unit]
Description=LIMENA Platform
After=network.target postgresql.service

[Service]
Type=simple
WorkingDirectory=/opt/limena
EnvironmentFile=/opt/limena/.env
ExecStart=/usr/bin/npx tsx server.ts
Restart=always
RestartSec=5
User=limena

[Install]
WantedBy=multi-user.target
```

### Opsi B — Docker / Container Cloud
- Build image dengan base `node:22-slim`.
- Jalankan `npm ci && npm run build`.
- Jalankan dengan `NODE_ENV=production npm start`.
- Expose port `3000`, pasang health check HTTP ke `GET /api/health`.

## 5. Reverse Proxy & HTTPS

Template konfigurasi siap pakai tersedia di:
- [`deploy/Caddyfile`](../deploy/Caddyfile) — HTTPS otomatis Let's Encrypt.
- [`deploy/nginx.conf.example`](../deploy/nginx.conf.example) — Nginx dengan proxy headers, batas ukuran upload, dan security headers.

Pastikan reverse proxy meneruskan `Host`, `X-Forwarded-For`, `X-Forwarded-Proto`, dan `X-Forwarded-Host` agar `corsAllowlistMiddleware`, `csrfOriginCheckMiddleware`, dan `req.ip` untuk rate limiting bekerja akurat.

## 6. Domain, DNS & SEO

- Arahkan record `A` / `CNAME` domain utama ke IP reverse proxy.
- Setel `APP_URL=https://domainanda.id` agar `/sitemap.xml` dan `/robots.txt` menghasilkan URL kanonik yang benar.

## 7. Logging & Monitoring

- **Health Check:** Pantau `GET /api/health` dan `GET /api/v1/health` (interval 30–60 detik).
- **Logging:** Tangkap stdout/stderr via `journald`, Docker log driver, atau Cloud Logging. Pantau kode error `5xx`, `INVALID_SIGNATURE`, `WEBHOOK_NOT_CONFIGURED`, `RATE_LIMITED`, dan lonjakan `CSRF_FORBIDDEN`.
- **Audit Log:** Tinjau tabel `audit_logs` secara berkala melalui Dashboard Admin atau query terotorisasi untuk aktivitas pembayaran, verifikasi invoice, dan perubahan peran.
- **Alerting:** Pasang notifikasi jika health check gagal ≥ 2 kali berturut-turut, penggunaan disk > 80%, atau error rate `5xx` meningkat.
- **Rate Limiter Multi-Instance:** Rate limiter bawaan disimpan di memori per proses. Jika menjalankan > 1 replika server, pindahkan store rate limit ke Redis.

## 8. Backup & Pemulihan

Gunakan skrip [`deploy/backup.sh`](../deploy/backup.sh) dan ikuti checklist di [`BACKUP_RESTORE.md`](BACKUP_RESTORE.md).
