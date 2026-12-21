import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isS3Configured, storeObjectMetadataAndPayload } from './storage';

test('isS3Configured returns false when S3 credentials are empty or omitted', () => {
  assert.equal(isS3Configured({}), false);
  assert.equal(
    isS3Configured({
      S3_ENDPOINT: 'https://s3.example.com',
      S3_BUCKET: 'limena',
      S3_ACCESS_KEY_ID: '',
      S3_SECRET_ACCESS_KEY: '',
    }),
    false,
  );
  assert.equal(
    isS3Configured({
      S3_ENDPOINT: 'https://s3.example.com',
      S3_BUCKET: 'limena',
      S3_ACCESS_KEY_ID: 'key-id',
      S3_SECRET_ACCESS_KEY: 'secret-key',
    }),
    true,
  );
});

test('storeObjectMetadataAndPayload falls back cleanly to local-object-store without S3 keys', async () => {
  const prevEndpoint = process.env['S3_ENDPOINT'];
  const prevBucket = process.env['S3_BUCKET'];
  const prevKey = process.env['S3_ACCESS_KEY_ID'];
  const prevSecret = process.env['S3_SECRET_ACCESS_KEY'];

  delete process.env['S3_ENDPOINT'];
  delete process.env['S3_BUCKET'];
  delete process.env['S3_ACCESS_KEY_ID'];
  delete process.env['S3_SECRET_ACCESS_KEY'];

  try {
    const result = await storeObjectMetadataAndPayload({
      originalName: 'naskah-uji.pdf',
      mimeType: 'application/pdf',
      declaredSizeBytes: 1024,
      entityType: 'MANUSCRIPT',
    });

    assert.equal(result.storageProvider, 'local-object-store');
    assert.equal(result.bucket, 'limena-local-objects');
    assert.ok(result.storageKey.startsWith('manuscript/'));

    const writtenPath = path.resolve(process.cwd(), 'object_storage', result.storageKey);
    const stat = await fs.stat(writtenPath);
    assert.ok(stat.isFile());
    await fs.rm(writtenPath, { force: true });
  } finally {
    if (prevEndpoint !== undefined) process.env['S3_ENDPOINT'] = prevEndpoint;
    if (prevBucket !== undefined) process.env['S3_BUCKET'] = prevBucket;
    if (prevKey !== undefined) process.env['S3_ACCESS_KEY_ID'] = prevKey;
    if (prevSecret !== undefined) process.env['S3_SECRET_ACCESS_KEY'] = prevSecret;
  }
});
