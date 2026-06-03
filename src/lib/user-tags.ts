import { db } from '@/lib/db';

export function normalizeUserTagName(rawName: string) {
  return rawName.trim().toLowerCase();
}

export async function findUserTagByName(name: string, userId: string) {
  const normalizedName = normalizeUserTagName(name);
  if (!normalizedName) {
    return null;
  }

  return db.tag.findFirst({
    where: {
      name: normalizedName,
      userId,
    },
  });
}

export async function findOrCreateUserTag(name: string, userId: string, color?: string | null) {
  const normalizedName = normalizeUserTagName(name);
  if (!normalizedName) {
    throw new Error('Tag name is required');
  }

  const existing = await findUserTagByName(normalizedName, userId);
  if (existing) {
    return existing;
  }

  return db.tag.create({
    data: {
      name: normalizedName,
      color: color || null,
      userId,
    },
  });
}
