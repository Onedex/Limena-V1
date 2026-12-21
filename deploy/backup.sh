#!/usr/bin/env bash
set -euo pipefail

# Skrip backup harian PostgreSQL & object storage lokal LIMENA.
# Jalankan dengan environment variables SQL_HOST, SQL_DB_NAME, SQL_USER, PGPASSWORD dimuat dari file aman.

BACKUP_DIR="${BACKUP_DIR:-/var/backups/limena}"
APP_DIR="${APP_DIR:-/opt/limena}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

if [[ -n "${SQL_HOST:-}" && -n "${SQL_DB_NAME:-}" && -n "${SQL_USER:-}" ]]; then
  echo "[$(date -u +%FT%TZ)] Memulai backup PostgreSQL..."
  pg_dump \
    --format=custom \
    --no-owner \
    --no-acl \
    --host="$SQL_HOST" \
    --username="$SQL_USER" \
    --dbname="$SQL_DB_NAME" \
    --file="$BACKUP_DIR/db-${TIMESTAMP}.dump"
  echo "[$(date -u +%FT%TZ)] Backup DB selesai: $BACKUP_DIR/db-${TIMESTAMP}.dump"
else
  echo "[$(date -u +%FT%TZ)] PERINGATAN: SQL_HOST/SQL_DB_NAME/SQL_USER tidak disetel; melewati backup DB." >&2
fi

if [[ -d "$APP_DIR/object_storage" ]]; then
  echo "[$(date -u +%FT%TZ)] Memulai arsip object_storage..."
  tar -czf "$BACKUP_DIR/files-${TIMESTAMP}.tar.gz" -C "$APP_DIR" object_storage
  echo "[$(date -u +%FT%TZ)] Arsip file selesai: $BACKUP_DIR/files-${TIMESTAMP}.tar.gz"
fi

# Hapus backup lokal melewati masa retensi
find "$BACKUP_DIR" -type f \( -name "db-*.dump" -o -name "files-*.tar.gz" \) -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -u +%FT%TZ)] Pembersihan backup > ${RETENTION_DAYS} hari selesai."
