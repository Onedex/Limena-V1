import { authFetch } from '../../lib/firebase';

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadAdminFile(
  file: File,
  entityType:
    | 'BOOK_COVER'
    | 'BOOK_EBOOK'
    | 'CMS_BANNER'
    | 'ARTICLE_COVER'
    | 'MEDIA'
    | 'PRODUCTION',
  entityId?: number,
): Promise<{
  file: {
    id: number;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
  };
  url: string;
}> {
  const base64Content = await fileToBase64(file);
  const res = await authFetch('/api/files', {
    method: 'POST',
    body: JSON.stringify({
      originalName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      base64Content,
      entityType,
      entityId,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengunggah berkas ke server.');
  }
  return data;
}
