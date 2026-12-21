import crypto from 'node:crypto';
import sharp from 'sharp';
import { db } from '@/lib/db';
import { apiRoute, enforceRateLimit } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { storeAvatarObject, deleteAvatarObject } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  await enforceRateLimit(req, 'avatar-upload', 30, 3600);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, 'INVALID_IMAGE');
  }
  const file = form.get('file');
  if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) throw new ApiError(400, 'IMAGE_REQUIRED');
  const upload = file as File;
  if (upload.size <= 0 || upload.size > 4 * 1024 * 1024) throw new ApiError(400, 'IMAGE_TOO_LARGE');
  if (!ALLOWED_MIME.has(upload.type)) throw new ApiError(400, 'IMAGE_TYPE_UNSUPPORTED');

  const input = Buffer.from(await upload.arrayBuffer());
  try {
    const metadata = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) throw new ApiError(400, 'IMAGE_TYPE_UNSUPPORTED');
    if (!metadata.width || !metadata.height || metadata.width < 32 || metadata.height < 32) {
      throw new ApiError(400, 'IMAGE_DIMENSIONS_TOO_SMALL');
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'INVALID_IMAGE');
  }

  const sanitized = await sharp(input, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(320, 320, { fit: 'cover', position: 'attention' })
    .webp({ quality: 84 })
    .toBuffer();

  const stored = await storeAvatarObject(user.id, sanitized, 'image/webp');
  const previous = user.avatarAssetId
    ? await db().avatarAsset.findFirst({ where: { id: user.avatarAssetId, userId: user.id } })
    : null;

  const asset = await db().$transaction(async (tx) => {
    const created = await tx.avatarAsset.create({
      data: {
        userId: user.id,
        storageProvider: stored.provider,
        storageKey: stored.storageKey,
        contentType: 'image/webp',
        sizeBytes: sanitized.byteLength,
        sha256: crypto.createHash('sha256').update(sanitized).digest('hex'),
      },
    });
    await tx.user.update({ where: { id: user.id }, data: { avatarAssetId: created.id } });
    return created;
  });

  if (previous) {
    await deleteAvatarObject(previous.storageProvider, previous.storageKey);
    await db().avatarAsset.deleteMany({ where: { id: previous.id, userId: user.id } });
  }

  await auditLog({
    userId: user.id,
    action: 'PROFILE_AVATAR_UPDATED',
    entityType: 'AvatarAsset',
    entityId: asset.id,
  });

  return { ok: true, avatarAssetId: asset.id, avatarUrl: `/api/profile/avatar/${asset.id}` };
});

export const DELETE = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  if (!user.avatarAssetId) return { ok: true };
  const previous = await db().avatarAsset.findFirst({ where: { id: user.avatarAssetId, userId: user.id } });
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { avatarAssetId: null } });
    if (previous) await tx.avatarAsset.delete({ where: { id: previous.id } });
  });
  if (previous) await deleteAvatarObject(previous.storageProvider, previous.storageKey);
  await auditLog({ userId: user.id, action: 'PROFILE_AVATAR_REMOVED', entityType: 'User', entityId: user.id });
  return { ok: true };
});
