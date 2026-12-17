'use client';

import { useState, useEffect } from 'react';
import { RestaurantCard } from './RestaurantCard';
import { Restaurant } from '@/lib/types';
import { buttonVariants } from '../ui/button';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useDeliveryMode } from '@/context/DeliveryModeProvider';
import { useRatingFilter } from '@/context/RatingFilterProvider';
import { useRestaurants } from '@/context/RestaurantProvider';

const INITIAL_VISIBLE_COUNT = 8;

export function Personalized() {
  const [recommendations, setRecommendations] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const { restaurants, homeFoods, allItems, loading: vendorsLoading } = useRestaurants();
  const { deliveryMode } = useDeliveryMode();
  const { ratingFilter } = useRatingFilter();

  useEffect(() => {
    if (vendorsLoading) return;

    const topRestaurants = [...restaurants]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 6);
    const topHomeFoods = [...homeFoods]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 2);

    const combined = [...topRestaurants, ...topHomeFoods];
    const seen = new Set(combined.map((c) => c.id));
    for (const item of allItems) {
      if (combined.length >= INITIAL_VISIBLE_COUNT) break;
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }

    setRecommendations(combined);
    setLoading(false);
  }, [vendorsLoading, allItems, restaurants, homeFoods]);

  const filteredRestaurants = recommendations.filter(restaurant => {
    let services = restaurant.services;
    if (!services || services.length === 0) {
      const da = (restaurant as any).deliveryAvailability?.toLowerCase();
      if (da) {
        const list: ('delivery' | 'pickup')[] = [];
        if (da.includes('pickup') || da === 'both') list.push('pickup');
        if (da.includes('delivery') || da === 'both' || da === 'available') list.push('delivery');
        services = list.length > 0 ? list : ['delivery', 'pickup'];
      } else {
        services = ['delivery', 'pickup'];
      }
    }
    const deliveryModeMatch = deliveryMode === 'all' || services.includes(deliveryMode);
    const ratingMatch = ratingFilter === 0 || (restaurant.rating || 0) >= ratingFilter;
    return deliveryModeMatch && ratingMatch;
  });

  const visibleRestaurants = filteredRestaurants.slice(0, INITIAL_VISIBLE_COUNT);


  if (loading || vendorsLoading) {
    return (
      <div className="py-8">
        <h2 className="text-2xl font-bold mb-4">Picked from your location</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="border rounded-lg p-4">
              <div className="bg-gray-200 h-40 w-full rounded-md animate-pulse"></div>
              <div className="mt-4 bg-gray-200 h-6 w-3/4 rounded-md animate-pulse"></div>
              <div className="mt-2 bg-gray-200 h-4 w-1/2 rounded-md animate-pulse"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (visibleRestaurants.length === 0) {
    return null;
  }

  return (
    <div className="py-8">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Picked from your location</h2>
        {recommendations.length > INITIAL_VISIBLE_COUNT && (
          <Link href="/restaurants" className={cn(buttonVariants({ variant: 'ghost' }))}>
            See all <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {visibleRestaurants.map((restaurant) => (
          <RestaurantCard key={restaurant.id} restaurant={restaurant} />
        ))}
      </div>
    </div>
  );
}
