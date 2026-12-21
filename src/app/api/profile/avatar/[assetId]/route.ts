import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { readAvatarObject } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { assetId } = await (ctx as { params: Promise<{ assetId: string }> }).params;
  const asset = await db().avatarAsset.findFirst({ where: { id: assetId, userId: user.id } });
  if (!asset) throw new ApiError(404, 'AVATAR_NOT_FOUND');
  let bytes: Buffer;
  try {
    bytes = await readAvatarObject(asset.storageProvider, asset.storageKey);
  } catch {
    throw new ApiError(404, 'AVATAR_NOT_FOUND');
  }
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'Content-Type': asset.contentType,
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      ETag: `"${asset.sha256}"`,
    },
  });
}, { csrf: false });
