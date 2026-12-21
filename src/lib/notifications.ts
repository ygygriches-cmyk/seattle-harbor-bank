import { db, type DbTx } from './db';
import type { NotificationCategory } from '@/generated/prisma/enums';

export async function createNotification(
  params: {
    userId: string;
    category: NotificationCategory;
    title: string;
    body: string;
    titleKey?: string;
    bodyKey?: string;
    href?: string;
  },
  tx?: DbTx,
) {
  return (tx || db()).notification.create({
    data: {
      userId: params.userId,
      category: params.category,
      title: params.title,
      body: params.body,
      titleKey: params.titleKey ?? null,
      bodyKey: params.bodyKey ?? null,
      href: params.href ?? null,
    },
  });
}
