# Panduan Backup & Restore — LIMENA

## 1. Komponen yang Wajib Dibackup

1. **Database PostgreSQL** (`limena_prod`): seluruh transaksi, pengguna, naskah, kontrak, invoice, produksi, dan royalti.
2. **Object Storage / Berkas Unggahan:** isi folder `/app/object_storage` (bila penyimpanan lokal) atau replikasi lintas-region pada bucket S3/GCS produksi.
3. **Konfigurasi Lingkungan:** simpan salinan terenkripsi `.env` di secret manager terpisah (bukan di folder backup publik).

## 2. Backup Otomatis (Harian)

Gunakan skrip [`deploy/backup.sh`](../deploy/backup.sh):

```bash
chmod +x deploy/backup.sh
# Contoh crontab harian pukul 02:00 WIB (19:00 UTC)
0 19 * * * /opt/limena/deploy/backup.sh >> /var/log/limena-backup.log 2>&1
```

Skrip menjalankan:
- `pg_dump --format=custom --no-owner --no-acl` untuk PostgreSQL.
- `tar -czf` untuk arsip `object_storage/`.
- Penghapusan otomatis backup lokal yang lebih tua dari `RETENTION_DAYS` (default 14 hari).

Salin arsip backup ke penyimpanan eksternal terenkripsi (aturan 3-2-1: 3 salinan, 2 media berbeda, 1 off-site).

## 3. Prosedur Restore Database

```bash
# 1. Hentikan server aplikasi sementara
sudo systemctl stop limena

# 2. Restore ke database target (uji di staging terlebih dahulu!)
pg_restore \
  --clean --if-exists --no-owner --no-acl \
  --host="$SQL_HOST" --username="$SQL_ADMIN_USER" --dbname="$SQL_DB_NAME" \
  /var/backups/limena/db-YYYYMMDD-HHMMSS.dump

# 3. Verifikasi tabel inti
psql --host="$SQL_HOST" --username="$SQL_USER" --dbname="$SQL_DB_NAME" \
  -c "SELECT count(*) AS users FROM users; SELECT count(*) AS books FROM books; SELECT count(*) AS orders FROM orders;"

# 4. Nyalakan kembali aplikasi & uji /api/health
sudo systemctl start limena
curl -fsS https://limena.domainanda.id/api/health
```

## 4. Prosedur Restore File Unggahan

```bash
tar -xzf /var/backups/limena/files-YYYYMMDD-HHMMSS.tar.gz -C /opt/limena/
chown -R limena:limena /opt/limena/object_storage
```

## 5. Jadwal Uji Pemulihan (Restore Drill)

- Lakukan uji restore minimal **1 kali per kuartal** ke database staging terpisah.
- Verifikasi konsistensi checksum file unggahan dan kecocokan jumlah baris `orders`, `invoices`, dan `royalty_ledger`.
- Catat RTO (Recovery Time Objective) dan RPO (Recovery Point Objective) aktual.
