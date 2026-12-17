'use client';

import { useState, useEffect } from 'react';
import type { Restaurant } from '@/lib/types';
import { RestaurantCard } from './RestaurantCard';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '../ui/button';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useDeliveryMode } from '@/context/DeliveryModeProvider';
import { useRatingFilter } from '@/context/RatingFilterProvider';
import { resolveServices } from '@/lib/delivery-utils';
import {
  EMPTY_SELF_IDENTITY,
  filterOutOwnProviders,
  subscribeSelfIdentity,
  type SelfIdentity,
} from '@/lib/self-filter';

interface RestaurantCarouselProps {
  title: string;
  restaurants: Restaurant[];
  href?: string;
}

const INITIAL_VISIBLE_COUNT = 8;

export function RestaurantCarousel({
  title,
  restaurants,
  href = "/restaurants"
}: RestaurantCarouselProps) {

  const { deliveryMode } = useDeliveryMode();
  const { ratingFilter } = useRatingFilter();
  const [selfIdentity, setSelfIdentity] = useState<SelfIdentity>(EMPTY_SELF_IDENTITY);

  useEffect(() => subscribeSelfIdentity(setSelfIdentity), []);

  const filteredRestaurants = filterOutOwnProviders(restaurants, selfIdentity).filter((restaurant) => {
    const services = resolveServices(restaurant);
    const deliveryModeMatch = deliveryMode === 'all' || services.includes(deliveryMode);
    const ratingMatch = ratingFilter === 0 || (restaurant.rating ?? 0) >= ratingFilter;
    return deliveryModeMatch && ratingMatch;
  });

  const visibleRestaurants =
    filteredRestaurants.slice(0, INITIAL_VISIBLE_COUNT);

  if (visibleRestaurants.length === 0) {
    if (deliveryMode !== 'all' || ratingFilter > 0) {
      const modeLabel = deliveryMode === 'delivery' ? 'Delivery' : deliveryMode === 'pickup' ? 'Pickup' : '';
      return (
        <div className="py-4 sm:py-6 px-4 sm:px-0">
          <div className="flex justify-between items-center mb-3 px-1">
            <h2 className="text-2xl font-bold">{title}</h2>
          </div>
          <div className="p-6 rounded-2xl bg-muted/20 border border-dashed border-muted text-center">
            <p className="text-muted-foreground text-sm">
              No options available for {modeLabel || 'the selected filter'} at this time.
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="py-4 sm:py-8 px-4 sm:px-0">
      <div className="flex justify-between items-center mb-4 px-1">
        <h2 className="text-2xl font-bold">{title}</h2>
        {href && (
          <Link href={href} className={cn(buttonVariants({ variant: 'ghost' }))}>
            See all <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {visibleRestaurants.map((restaurant) => (
          <RestaurantCard
            key={restaurant.id}
            restaurant={restaurant}
          />
        ))}
      </div>
    </div>
  );
}
