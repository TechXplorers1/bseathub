'use client';

import { useEffect, useState } from 'react';
import type { MenuItem as BaseMenuItem } from '@/lib/types';
import { MenuItem } from '@/components/restaurant/MenuItem';
import { MenuItemDialog } from '@/components/restaurant/MenuItemDialog';
import { Separator } from '../ui/separator';
import { fetchPopularDishes } from '@/services/api';

type EnrichedMenuItem = BaseMenuItem & {
  restaurantName?: string;
  rating?: number;
  recipe?: string;
};

export function MostOrdered() {
  const [mostOrderedItems, setMostOrderedItems] = useState<EnrichedMenuItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<EnrichedMenuItem | null>(null);

  useEffect(() => {
    fetchPopularDishes()
      .then((items: any[]) => {
        if (!Array.isArray(items)) return;
        const mapped = items.slice(0, 9).map((item) => ({
          ...item,
          type: item.providerType || 'restaurant',
          restaurantName: item.providerName || 'Restaurant',
          recipe: item.recipe ?? item.description,
        }));
        setMostOrderedItems(mapped);
      })
      .catch(() => {});
  }, []);

  if (mostOrderedItems.length === 0) return null;

  const handleItemClick = (item: EnrichedMenuItem) => {
    setSelectedItem(item);
  };

  return (
    <div className="py-8">
      <div className="mb-4">
        <h2 className="text-2xl font-bold">What's on your mind today!</h2>
        <p className="text-muted-foreground">
          😋 “Cravings kick off here — explore the top picks everyone keeps
          coming back for.”
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {mostOrderedItems.map((item) => (
          <MenuItem
            key={item.id}
            item={item}
            onClick={() => handleItemClick(item)}
          />
        ))}
      </div>

      {selectedItem && (
        <MenuItemDialog
          item={selectedItem}
          open={!!selectedItem}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedItem(null);
            }
          }}
        />
      )}

      <Separator className="my-8" />
    </div>
  );
}
