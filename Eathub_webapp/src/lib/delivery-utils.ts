/**
 * Utility functions to resolve and match delivery and pickup services
 * across Restaurants, Home Food Providers, and Chefs.
 */

export type DeliveryMode = 'all' | 'delivery' | 'pickup';

/**
 * Resolves whether a provider offers 'delivery', 'pickup', or both.
 * 
 * Rules:
 * 1. Check `businessModel` (standard for Restaurants):
 *    - 'delivery', 'delivery-only' -> ['delivery']
 *    - 'dine-only', 'dine-in', 'pickup', 'pickup-only', 'takeaway' -> ['pickup']
 *    - 'both', 'all', or contains both 'delivery' and 'dine'/'pickup' -> ['delivery', 'pickup']
 * 2. Check `deliveryAvailability` (standard for Home Food and Chefs):
 *    - 'pickup only' or contains 'pickup' without 'delivery'/'both'/'available' -> ['pickup']
 *    - 'delivery only' or contains 'delivery' without 'pickup'/'both' -> ['delivery']
 *    - 'both', 'available', or contains both 'pickup' and 'delivery' -> ['delivery', 'pickup']
 * 3. Check explicit `services` array:
 *    - Array with 'delivery' and/or 'pickup'
 * 4. Fallback:
 *    - For chefs: in-person culinary bookings by default; returns [] unless explicit delivery availability is specified.
 *    - For restaurants & home foods: defaults to ['delivery', 'pickup'] if not specified.
 */
export function resolveServices(item: any): ('delivery' | 'pickup')[] {
  if (!item) return ['delivery', 'pickup'];

  // 1. Check businessModel (primarily Restaurants)
  const bm = (item.businessModel || '').toLowerCase().trim();
  if (bm) {
    if (bm === 'delivery-only' || bm === 'delivery') {
      return ['delivery'];
    }
    if (
      bm === 'dine-only' ||
      bm === 'dine-in' ||
      bm === 'pickup-only' ||
      bm === 'pickup' ||
      bm === 'takeaway'
    ) {
      return ['pickup'];
    }
    if (bm === 'both' || (bm.includes('delivery') && (bm.includes('dine') || bm.includes('pickup')))) {
      return ['delivery', 'pickup'];
    }
  }

  // 2. Check deliveryAvailability (primarily Home Food & Chefs)
  const da = (item.deliveryAvailability || '').toLowerCase().trim();
  if (da) {
    const isPickupOnly = da.includes('pickup only') || (da.includes('pickup') && !da.includes('delivery') && !da.includes('both') && !da.includes('available'));
    const isDeliveryOnly = da.includes('delivery only') || (da.includes('delivery') && !da.includes('pickup') && !da.includes('both'));

    if (isPickupOnly) {
      return ['pickup'];
    }
    if (isDeliveryOnly) {
      return ['delivery'];
    }
    if (da === 'both' || da === 'available' || (da.includes('pickup') && da.includes('delivery'))) {
      return ['delivery', 'pickup'];
    }
    if (da.includes('pickup') || da.includes('takeaway')) {
      return ['pickup'];
    }
    if (da.includes('delivery')) {
      return ['delivery'];
    }
  }

  // 3. Check explicit services array
  if (Array.isArray(item.services) && item.services.length > 0) {
    const valid = item.services
      .map((s: string) => (typeof s === 'string' ? s.toLowerCase().trim() : ''))
      .filter((s: string) => s === 'delivery' || s === 'pickup') as ('delivery' | 'pickup')[];
    if (valid.length > 0) {
      return Array.from(new Set(valid));
    }
  }

  // 4. Default for Chefs: in-person bookings, no delivery/pickup by default
  if (item.type === 'chef' || item.specialty !== undefined) {
    return [];
  }

  // 5. Default for restaurants and home food without specific restrictions
  return ['delivery', 'pickup'];
}

/**
 * Checks if a given item/provider matches the active DeliveryMode ('all', 'delivery', or 'pickup').
 */
export function matchesDeliveryMode(item: any, mode: DeliveryMode): boolean {
  if (mode === 'all') return true;
  const services = resolveServices(item);
  return services.includes(mode);
}
