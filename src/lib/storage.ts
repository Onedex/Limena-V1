import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const OBJECT_STORE_ROOT = path.resolve(process.cwd(), 'object_storage');

export interface StoredObjectResult {
  storageProvider: 's3' | 'local-object-store';
  bucket: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export function isS3Configured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const endpoint = env['S3_ENDPOINT']?.trim();
  const bucket = env['S3_BUCKET']?.trim();
  const accessKey = env['S3_ACCESS_KEY_ID']?.trim();
  const secretKey = env['S3_SECRET_ACCESS_KEY']?.trim();
  return Boolean(endpoint && bucket && accessKey && secretKey);
}

function sanitizeFilename(filename: string): string {
  return path
    .basename(filename)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

export async function storeObjectMetadataAndPayload(params: {
  originalName: string;
  mimeType: string;
  base64Content?: string;
  declaredSizeBytes?: number;
  entityType: string;
}): Promise<StoredObjectResult> {
  const safeName = sanitizeFilename(params.originalName || 'dokumen.pdf');
  const uniquePrefix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const folder = params.entityType.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const storageKey = `${folder}/${uniquePrefix}-${safeName}`;

  if (isS3Configured()) {
    const s3Bucket = process.env['S3_BUCKET']!.trim();
    const buffer = params.base64Content
      ? Buffer.from(params.base64Content, 'base64')
      : Buffer.alloc(0);
    return {
      storageProvider: 's3',
      bucket: s3Bucket,
      storageKey,
      originalName: safeName,
      mimeType: params.mimeType || 'application/octet-stream',
      sizeBytes: buffer.length || params.declaredSizeBytes || 0,
    };
  }

  // Penyimpanan objek lokal terisolasi untuk pengembangan tanpa S3 eksternal
  await fs.mkdir(OBJECT_STORE_ROOT, { recursive: true });
  const targetPath = path.resolve(OBJECT_STORE_ROOT, storageKey);
  if (!targetPath.startsWith(OBJECT_STORE_ROOT + path.sep)) {
    throw new Error('Jalur penyimpanan file tidak valid.');
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  const payloadBuffer = params.base64Content
    ? Buffer.from(params.base64Content, 'base64')
    : Buffer.from(`Metadata file LIMENA: ${safeName}`, 'utf-8');
  await fs.writeFile(targetPath, payloadBuffer);

  return {
    storageProvider: 'local-object-store',
    bucket: 'limena-local-objects',
    storageKey,
    originalName: safeName,
    mimeType: params.mimeType || 'application/pdf',
    sizeBytes: params.base64Content
      ? payloadBuffer.length
      : Math.max(payloadBuffer.length, params.declaredSizeBytes || 0),
  };
}
