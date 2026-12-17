'use client';

import { useEffect, useState } from 'react';
import { RestaurantCarousel } from '@/components/home/RestaurantCarousel';
import { useRestaurants } from '@/context/RestaurantProvider';
import { FilterCategories } from '@/components/home/FilterCategories';
import { Banners } from '@/components/home/Banners';
import { OffersForYou } from '@/components/home/OffersForYou';
import { ChefsCarousel } from '@/components/home/ChefsCarousel';
import { useDistanceFilter } from '@/context/DistanceFilterProvider';
import { useDeliveryMode } from '@/context/DeliveryModeProvider';
import { Loader2, MapPin } from 'lucide-react';
import type { Restaurant, Chef } from '@/lib/types';
import { matchesDeliveryMode } from '@/lib/delivery-utils';
import { filterOutOwnProviders, readSelfIdentity, type SelfIdentity } from '@/lib/self-filter';

export default function Home() {
  const { restaurants, homeFoods, loading, chefs } = useRestaurants();
  const { deliveryMode } = useDeliveryMode();
  const { selectedRadius, nearbyData, isFetchingNearby, hasLocation, locationLabel } = useDistanceFilter();
  const [selfIdentity, setSelfIdentity] = useState<SelfIdentity>({ userId: null, providerIds: [] });

  useEffect(() => {
    const syncSelf = () => setSelfIdentity(readSelfIdentity());
    syncSelf();
    window.addEventListener('auth-change', syncSelf);
    window.addEventListener('storage', syncSelf);
    return () => {
      window.removeEventListener('auth-change', syncSelf);
      window.removeEventListener('storage', syncSelf);
    };
  }, []);

  // Only use proximity-based sorting/data if a distance radius is explicitly selected
  const useNearby = nearbyData !== null && selectedRadius !== null;
  const isFiltered = selectedRadius !== null; // Used for UI labels

  const rawRestaurants = useNearby
    ? (nearbyData?.restaurants as Restaurant[] || [])
    : (restaurants.length > 0 ? restaurants : (nearbyData?.restaurants as Restaurant[] || []));

  const rawHomeFoods = useNearby
    ? (nearbyData?.homeFoods as Restaurant[] || [])
    : (homeFoods.length > 0 ? homeFoods : (nearbyData?.homeFoods as Restaurant[] || []));

  const rawChefs = useNearby 
    ? (nearbyData?.chefs as Chef[] || [])
    : (chefs.length > 0 ? (chefs as Chef[]) : (nearbyData?.chefs as Chef[] || []));

  const displayRestaurants = filterOutOwnProviders(rawRestaurants, selfIdentity);
  const displayHomeFoods = filterOutOwnProviders(rawHomeFoods, selfIdentity);
  const displayChefs = filterOutOwnProviders(rawChefs, selfIdentity);

  // Filter based on active Delivery Mode ('all' | 'delivery' | 'pickup')
  const modeFilteredRestaurants = displayRestaurants.filter(r => matchesDeliveryMode(r, deliveryMode));
  const modeFilteredHomeFoods = displayHomeFoods.filter(h => matchesDeliveryMode(h, deliveryMode));

  // Chefs are private bookings and always shown on the home page without delivery/pickup tab filtering
  const totalResults = deliveryMode !== 'all'
    ? modeFilteredRestaurants.length + modeFilteredHomeFoods.length
    : modeFilteredRestaurants.length + modeFilteredHomeFoods.length + displayChefs.length;

  return (
    <div className="flex flex-col w-full min-w-0 overflow-x-hidden relative max-w-[100vw]">
      <FilterCategories />

      {/* ── Active Filter Status Banner ──────────────────────────── */}
      {(selectedRadius !== null || deliveryMode !== 'all') && (
        <div className="flex items-center gap-2 mb-3 px-1">
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            {isFetchingNearby ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin" />
                Finding providers within {selectedRadius && selectedRadius < 1 ? `${selectedRadius * 1000}m` : `${selectedRadius}km`}…
              </span>
            ) : isFiltered ? (
              <span>
                Showing{' '}
                {deliveryMode !== 'all' ? (
                  <strong className="text-primary capitalize">{deliveryMode}</strong>
                ) : 'all'}{' '}
                providers within{' '}
                <strong className="text-foreground">
                  {selectedRadius < 1 ? `${selectedRadius * 1000}m` : `${selectedRadius}km`}
                </strong>{' '}
                of{' '}
                <strong className="text-foreground truncate max-w-[160px] inline-block align-bottom">
                  {locationLabel}
                </strong>{' '}
                &mdash;{' '}
                <span className="text-primary font-semibold">
                  {totalResults} results
                </span>
              </span>
            ) : deliveryMode !== 'all' ? (
              <span>
                Showing providers offering{' '}
                <strong className="text-primary capitalize">{deliveryMode}</strong>
                {' '}&mdash;{' '}
                <span className="text-primary font-semibold">
                  {totalResults} results
                </span>
              </span>
            ) : !hasLocation ? (
              <span className="text-amber-600 font-medium">
                📍 Location not available — showing all providers
              </span>
            ) : null}
          </div>
        </div>
      )}

      {/* Removed NearbyScroller per user request — proximity sorting now happens in-place */}

      <div className="mt-2 mb-2">
        <OffersForYou />
      </div>

      <div className="mb-6">
        <Banners />
      </div>

      {loading ? (
        <div className="mb-6 py-4 px-4 sm:px-0">
          <div className="h-7 w-48 bg-muted rounded animate-pulse mb-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={`hf-skel-${i}`} className="h-64 rounded-xl bg-muted/60 animate-pulse" />
            ))}
          </div>
        </div>
      ) : modeFilteredHomeFoods.length > 0 ? (
        <div className="mb-6">
          <RestaurantCarousel
            title={useNearby ? `Home Food Near ${locationLabel} (${modeFilteredHomeFoods.length})` : `Home Food (${modeFilteredHomeFoods.length})`}
            restaurants={modeFilteredHomeFoods}
            href="/home-food"
          />
        </div>
      ) : (isFiltered || deliveryMode !== 'all') ? (
        <div className="mb-6 py-6 px-4 bg-muted/20 rounded-2xl border border-dashed border-muted text-center">
          <h2 className="text-xl font-bold mb-1">Home Food</h2>
          <p className="text-muted-foreground text-sm">
            {deliveryMode !== 'all'
              ? `No home food providers currently offering ${deliveryMode === 'delivery' ? 'Delivery' : 'Pickup'}.`
              : 'No home food providers found within this distance.'}
          </p>
        </div>
      ) : null}

      {loading ? (
        <div className="mb-8 py-4 px-4 sm:px-0">
          <div className="h-7 w-48 bg-muted rounded animate-pulse mb-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={`rest-skel-${i}`} className="h-64 rounded-xl bg-muted/60 animate-pulse" />
            ))}
          </div>
        </div>
      ) : modeFilteredRestaurants.length > 0 ? (
        <div className="mb-8">
          <RestaurantCarousel
            title={useNearby ? `Restaurants Near ${locationLabel} (${modeFilteredRestaurants.length})` : `Restaurants (${modeFilteredRestaurants.length})`}
            restaurants={modeFilteredRestaurants}
            href="/restaurants"
          />
        </div>
      ) : (isFiltered || deliveryMode !== 'all') ? (
        <div className="mb-8 py-6 px-4 bg-muted/20 rounded-2xl border border-dashed border-muted text-center">
          <h2 className="text-xl font-bold mb-1">Restaurants</h2>
          <p className="text-muted-foreground text-sm">
            {deliveryMode !== 'all'
              ? `No restaurants currently offering ${deliveryMode === 'delivery' ? 'Delivery' : 'Pickup'}.`
              : 'No restaurants found within this distance.'}
          </p>
        </div>
      ) : null}

      <ChefsCarousel filteredChefs={displayChefs} isFiltered={isFiltered} />
    </div>
  );
}
