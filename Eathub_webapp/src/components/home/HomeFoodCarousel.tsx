'use client';

import { useRestaurants } from '@/context/RestaurantProvider';
import { RestaurantCarousel } from './RestaurantCarousel';

export function HomeFoodCarousel() {
  const { homeFoods, loading } = useRestaurants();

  if (loading) return <div>Loading Home Foods...</div>;
  if (homeFoods.length === 0) return null; // Hide if no data

  return (
    <RestaurantCarousel
      title="Home Food"
      restaurants={homeFoods}
      href="/home-food"
    />
  );
}