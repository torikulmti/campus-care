import { del, issueSignedToken, presignUrl, put } from '@vercel/blob';
import type { ComplaintAttachment } from '@/lib/domain/types';

const BLOB_ACCESS = 'private' as const;
const SIGNED_URL_TTL_MS = 60 * 60 * 1000;
const SIGNED_TOKEN_TTL_MS = 6 * 24 * 60 * 60 * 1000;

type SignedToken = Awaited<ReturnType<typeof issueSignedToken>>;

let cachedSignedToken: { token: SignedToken; expiresAt: number } | null = null;

export function isBlobStorageConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)
  );
}

function extensionForMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export async function uploadComplaintBlob(
  attachment: ComplaintAttachment,
  scopeId: string
): Promise<{ url: string; pathname: string }> {
  const dataUrl = attachment.dataUrl ?? '';
  const prefix = `data:${attachment.mimeType};base64,`;
  if (!dataUrl.startsWith(prefix)) {
    throw new Error('Attachment data URL is missing or malformed.');
  }
  const buffer = Buffer.from(dataUrl.slice(prefix.length), 'base64');
  const safeId = attachment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const safeScope = scopeId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const blob = await put(
    `complaints/${safeScope}/${safeId}.${extensionForMime(attachment.mimeType)}`,
    buffer,
    {
      access: BLOB_ACCESS,
      contentType: attachment.mimeType,
      addRandomSuffix: true,
    }
  );
  return { url: blob.url, pathname: blob.pathname };
}

async function getSignedToken(): Promise<SignedToken> {
  const now = Date.now();
  if (cachedSignedToken && cachedSignedToken.expiresAt > now + 60_000) {
    return cachedSignedToken.token;
  }
  const token = await issueSignedToken({
    operations: ['get'],
    validUntil: now + SIGNED_TOKEN_TTL_MS,
  });
  cachedSignedToken = { token, expiresAt: token.validUntil };
  return token;
}

export async function getSignedBlobUrl(pathname: string): Promise<string | null> {
  if (!isBlobStorageConfigured()) return null;
  try {
    const token = await getSignedToken();
    const { presignedUrl } = await presignUrl(token, {
      operation: 'get',
      pathname,
      access: BLOB_ACCESS,
      validUntil: Date.now() + SIGNED_URL_TTL_MS,
    });
    return presignedUrl;
  } catch (err) {
    console.error('[blob] Failed to sign attachment URL:', err);
    return null;
  }
}

export async function deleteBlobsByPathname(
  pathnames: readonly string[]
): Promise<number> {
  const unique = [...new Set(pathnames.filter(Boolean))];
  if (unique.length === 0 || !isBlobStorageConfigured()) return 0;
  try {
    await del(unique);
    return unique.length;
  } catch (err) {
    console.error('[blob] Failed to delete attachments:', err);
    return 0;
  }
}
