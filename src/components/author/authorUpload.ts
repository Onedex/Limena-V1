import { authFetch } from '../../lib/firebase';
import { fileToBase64 } from '../admin/adminUpload';

export type AuthorUploadEntityType =
  | 'MANUSCRIPT'
  | 'MANUSCRIPT_PROPOSAL'
  | 'MANUSCRIPT_REFERENCE'
  | 'WRITER_SUBMISSION'
  | 'AUTHOR_AVATAR';

export interface UploadedAuthorFile {
  id: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export async function uploadAuthorFile(
  file: File,
  entityType: AuthorUploadEntityType,
  entityId?: number,
): Promise<UploadedAuthorFile> {
  const maxBytes =
    entityType === 'AUTHOR_AVATAR' ? 3 * 1024 * 1024 : 4 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      `Ukuran berkas melebihi batas ${(maxBytes / (1024 * 1024)).toFixed(0)} MB untuk unggahan langsung.`,
    );
  }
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
  return {
    id: data.file.id,
    originalName: data.file.originalName,
    mimeType: data.file.mimeType,
    sizeBytes: data.file.sizeBytes,
    url: data.url,
  };
}

export async function downloadAuthorFile(
  url: string,
  fileName: string,
): Promise<void> {
  const res = await authFetch(url, { method: 'GET' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal mengunduh berkas.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName || 'dokumen';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
