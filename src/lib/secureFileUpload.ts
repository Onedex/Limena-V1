import { authFetch } from './firebase';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas lokal.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadSecureProjectFile(params: {
  file: File;
  entityType: 'PROJECT_DOCUMENT' | 'PROJECT_DELIVERABLE' | 'INVOICE_PROOF' | 'SERVICE_REQUEST';
  entityId?: number;
}): Promise<{ id: number; originalName: string; sizeBytes: number; mimeType: string }> {
  const maxBytes = 4 * 1024 * 1024;
  if (params.file.size > maxBytes) {
    throw new Error('Ukuran berkas maksimal 4 MB.');
  }
  const base64Content = await readFileAsBase64(params.file);
  const res = await authFetch('/api/files', {
    method: 'POST',
    body: JSON.stringify({
      originalName: params.file.name,
      mimeType: params.file.type || 'application/octet-stream',
      sizeBytes: params.file.size,
      base64Content,
      entityType: params.entityType,
      ...(params.entityId ? { entityId: params.entityId } : {}),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.file) {
    throw new Error(data.error || 'Gagal mengunggah berkas.');
  }
  return data.file;
}

export async function downloadSecureFile(url: string, fallbackName: string): Promise<void> {
  const res = await authFetch(url);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Gagal mengunduh berkas secara aman.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackName || 'dokumen';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
