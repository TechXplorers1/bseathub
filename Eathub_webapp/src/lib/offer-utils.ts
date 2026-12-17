import type { MenuItem } from './types';

export interface OfferDetails {
  isOnOffer: boolean;
  hasActiveOffer: boolean;
  discountLabel: string;
  discountedPrice: number;
  originalPrice: number;
  isDiscounted: boolean;
  offerType?: string;
  offerDescription?: string;
}

export function getOfferDetails(item?: MenuItem | null): OfferDetails {
  if (!item || !item.isOnOffer) {
    return {
      isOnOffer: false,
      hasActiveOffer: false,
      discountLabel: '',
      discountedPrice: item?.price || 0,
      originalPrice: item?.price || 0,
      isDiscounted: false,
      offerType: item?.offerType,
      offerDescription: item?.offerDescription,
    };
  }

  const rawType = (item.offerType || '').trim();
  const lowerType = rawType.toLowerCase();
  const val = Number(item.offerValue) || 0;
  const originalPrice = Number(item.price) || 0;

  let discountedPrice = originalPrice;
  let discountLabel = item.offerDescription || rawType || 'Special Offer';
  let isDiscounted = false;

  const isPercentage =
    lowerType.includes('percent') ||
    lowerType === 'percentage' ||
    lowerType === 'percentage discount' ||
    rawType.endsWith('%');

  const isFixed =
    lowerType.includes('fixed') ||
    lowerType.includes('amount') ||
    lowerType === 'fixed amount' ||
    rawType.startsWith('$');

  if (isPercentage && val > 0) {
    discountedPrice = Math.max(0, originalPrice * (1 - val / 100));
    discountLabel = `${val}% OFF`;
    isDiscounted = true;
  } else if (isFixed && val > 0) {
    discountedPrice = Math.max(0, originalPrice - val);
    discountLabel = `$${val} OFF`;
    isDiscounted = true;
  } else if (val > 0) {
    // If offerValue is given without a recognizable type, treat <= 100 as percentage
    if (val <= 100) {
      discountedPrice = Math.max(0, originalPrice * (1 - val / 100));
      discountLabel = `${val}% OFF`;
      isDiscounted = true;
    } else {
      discountedPrice = Math.max(0, originalPrice - val);
      discountLabel = `$${val} OFF`;
      isDiscounted = true;
    }
  }

  return {
    isOnOffer: true,
    hasActiveOffer: true,
    discountLabel,
    discountedPrice: Number(discountedPrice.toFixed(2)),
    originalPrice,
    isDiscounted,
    offerType: item.offerType,
    offerDescription: item.offerDescription,
  };
}
