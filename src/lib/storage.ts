import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ApiError } from './errors';

export type StoredObject = {
  provider: 'VERCEL_BLOB' | 'S3' | 'LOCAL';
  storageKey: string;
};

export function imageStorageStatus(): 'vercel-blob' | 's3' | 'local-development' | 'not-configured' {
  if (process.env.BLOB_READ_WRITE_TOKEN) return 'vercel-blob';
  if (isS3Configured()) return 's3';
  if (localStorageAllowed()) return 'local-development';
  return 'not-configured';
}

function isS3Configured(): boolean {
  return Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
}

function localStorageAllowed(): boolean {
  if (process.env.VERCEL === '1') return false;
  return process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCAL_PRIVATE_STORAGE === 'true';
}

let s3Client: S3Client | null = null;
function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.S3_REGION || 'us-west-2',
      ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true' || Boolean(process.env.S3_ENDPOINT),
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    });
  }
  return s3Client;
}

function localPathFor(storageKey: string): string {
  const root = path.resolve(process.cwd(), '.local-storage');
  const full = path.resolve(root, storageKey);
  if (!full.startsWith(`${root}${path.sep}`)) throw new ApiError(400, 'INVALID_STORAGE_PATH');
  return full;
}

export async function storeAvatarObject(userId: string, data: Buffer, contentType: string): Promise<StoredObject> {
  const storageKey = `avatars/${userId}/${crypto.randomUUID()}.webp`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob');
    await put(storageKey, data, {
      access: 'private',
      contentType,
      token: process.env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
    });
    return { provider: 'VERCEL_BLOB', storageKey };
  }

  if (isS3Configured()) {
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: storageKey,
        Body: data,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
        CacheControl: 'private, no-store',
      }),
    );
    return { provider: 'S3', storageKey };
  }

  if (localStorageAllowed()) {
    const filePath = localPathFor(storageKey);
    await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
    await fs.writeFile(filePath, data, { mode: 0o600 });
    return { provider: 'LOCAL', storageKey };
  }

  throw new ApiError(503, 'IMAGE_STORAGE_NOT_CONFIGURED');
}

export async function readAvatarObject(provider: string, storageKey: string): Promise<Buffer> {
  if (provider === 'VERCEL_BLOB') {
    const { get } = await import('@vercel/blob');
    const result = await get(storageKey, {
      access: 'private',
      token: process.env.BLOB_READ_WRITE_TOKEN,
      useCache: false,
    });
    if (!result || result.statusCode === 304 || !result.stream) throw new ApiError(404, 'AVATAR_NOT_FOUND');
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }

  if (provider === 'S3') {
    const response = await getS3Client().send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: storageKey,
      }),
    );
    if (!response.Body) throw new ApiError(404, 'AVATAR_NOT_FOUND');
    return Buffer.from(await response.Body.transformToByteArray());
  }

  if (provider === 'LOCAL' && localStorageAllowed()) {
    return fs.readFile(localPathFor(storageKey));
  }

  throw new ApiError(503, 'IMAGE_STORAGE_NOT_CONFIGURED');
}

export async function deleteAvatarObject(provider: string, storageKey: string): Promise<void> {
  try {
    if (provider === 'VERCEL_BLOB' && process.env.BLOB_READ_WRITE_TOKEN) {
      const { del } = await import('@vercel/blob');
      await del(storageKey, { token: process.env.BLOB_READ_WRITE_TOKEN });
      return;
    }
    if (provider === 'S3' && isS3Configured()) {
      await getS3Client().send(
        new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: storageKey }),
      );
      return;
    }
    if (provider === 'LOCAL') {
      await fs.unlink(localPathFor(storageKey));
    }
  } catch (error) {
    // Never expose storage internals to clients; orphan cleanup can be reconciled later.
    console.warn('Avatar cleanup warning:', (error as { name?: string }).name);
  }
}
