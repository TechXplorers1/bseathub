'use client';

import { Tag, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { MenuItem as MenuItemType } from '@/lib/types';
import { getDisplayImage } from '@/lib/image-utils';
import { getOfferDetails } from '@/lib/offer-utils';
import Image from 'next/image';

interface DealsAndDiscountsProps {
  offeredItems?: MenuItemType[];
  onItemClick?: (item: MenuItemType) => void;
}

export function DealsAndDiscounts({ offeredItems = [], onItemClick }: DealsAndDiscountsProps) {
  return (
    <div className="mt-4 sm:mt-8">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-5 w-5 text-orange-500" />
        <h2 className="text-xl sm:text-2xl font-bold" id="Deals & Discounts">Deals & Discounts</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {offeredItems.map((item) => {
          const offer = getOfferDetails(item);
          const displayImage = getDisplayImage((item as any).imageId || (item as any).imageUrl, 'food-1');

          return (
            <Card
              key={item.id}
              onClick={() => onItemClick?.(item)}
              className="flex items-center p-3 gap-3 cursor-pointer hover:shadow-md hover:border-orange-300 transition-all bg-gradient-to-r from-orange-50/60 to-amber-50/40 border border-orange-200/80 group"
            >
              <div className="relative h-14 w-14 rounded-lg overflow-hidden shrink-0 border border-orange-200 bg-muted">
                <Image
                  src={displayImage}
                  alt={item.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <Badge className="bg-red-500 hover:bg-red-500 text-white text-[9px] font-black tracking-wider px-1.5 py-0 border-none shadow-sm">
                    {offer.discountLabel}
                  </Badge>
                </div>
                <h3 className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                  {item.name}
                </h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-extrabold text-sm text-orange-600">${offer.discountedPrice}</span>
                  {offer.isDiscounted && (
                    <span className="text-xs line-through text-muted-foreground font-medium">${offer.originalPrice}</span>
                  )}
                </div>
              </div>
            </Card>
          );
        })}

        <Card className="flex items-center p-3 gap-3 cursor-pointer hover:bg-gray-50 border-dashed border-gray-200">
          <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
            <Tag className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <h3 className="font-bold text-sm">50TREAT - 50% off</h3>
            <p className="text-xs text-muted-foreground line-clamp-1">50% off your first order of $15+</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
