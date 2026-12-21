import test from 'node:test';
import assert from 'node:assert/strict';
import { getServerConfig, resolveAppEnvironment } from './env';
import { AppError, NotFoundError, ValidationError } from '../lib/errors';

test('resolveAppEnvironment maps development, staging, and production correctly', () => {
  assert.equal(resolveAppEnvironment(undefined, undefined), 'development');
  assert.equal(resolveAppEnvironment('staging', 'production'), 'staging');
  assert.equal(resolveAppEnvironment('production', 'development'), 'production');
  assert.equal(resolveAppEnvironment(undefined, 'production'), 'production');
});

test('getServerConfig provides safe defaults without requiring optional S3 vars', () => {
  const cfg = getServerConfig({});
  assert.equal(cfg.appEnv, 'development');
  assert.equal(cfg.port, 3000);
  assert.equal(cfg.primaryAdminEmail, 'yudhajakharia@gmail.com');
  assert.equal(cfg.enableDetailedLogs, true);
});

test('AppError subclasses preserve HTTP status codes and error codes', () => {
  const valErr = new ValidationError('Judul wajib diisi');
  assert.equal(valErr.statusCode, 400);
  assert.equal(valErr.code, 'VALIDATION_ERROR');

  const notFound = new NotFoundError();
  assert.equal(notFound.statusCode, 404);
  assert.ok(notFound instanceof AppError);
});
