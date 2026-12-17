export interface SelfIdentity {
  userId: string | null;
  providerIds: string[];
}

export const EMPTY_SELF_IDENTITY: SelfIdentity = {
  userId: null,
  providerIds: [],
};

const cleanStorageValue = (val: string | null): string | null => {
  if (!val || val === 'null' || val === 'undefined') return null;
  return val;
};

export function subscribeSelfIdentity(onChange: (identity: SelfIdentity) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const sync = () => onChange(readSelfIdentity());
  sync();
  window.addEventListener('auth-change', sync);
  window.addEventListener('storage', sync);
  return () => {
    window.removeEventListener('auth-change', sync);
    window.removeEventListener('storage', sync);
  };
}

export function readSelfIdentity(): SelfIdentity {
  if (typeof window === 'undefined') {
    return { userId: null, providerIds: [] };
  }
  const userId = cleanStorageValue(localStorage.getItem('userId'));
  const providerIds = [
    localStorage.getItem('restaurantId'),
    localStorage.getItem('homeFoodId'),
    localStorage.getItem('chefId'),
    localStorage.getItem('providerId'),
  ]
    .map(cleanStorageValue)
    .filter((v): v is string => v !== null);

  return {
    userId,
    providerIds: Array.from(new Set(providerIds)),
  };
}

export function isOwnProvider(
  item: { id?: string; ownerId?: string; owner?: { id?: string } } | null | undefined,
  identity?: SelfIdentity
): boolean {
  if (!item) return false;
  const { userId, providerIds } = identity ?? readSelfIdentity();
  if (item.id && providerIds.includes(item.id)) return true;
  const ownerId = item.ownerId ?? item.owner?.id;
  if (userId && ownerId && ownerId === userId) return true;
  return false;
}

export function filterOutOwnProviders<
  T extends { id?: string; ownerId?: string; owner?: { id?: string } }
>(items: T[], identity?: SelfIdentity): T[] {
  if (!Array.isArray(items)) return [];
  const resolved = identity ?? readSelfIdentity();
  if (!resolved.userId && resolved.providerIds.length === 0) return items;
  return items.filter((item) => !isOwnProvider(item, resolved));
}
