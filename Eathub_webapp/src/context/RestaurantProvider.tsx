'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode
} from 'react';
import { usePathname } from 'next/navigation';
import type { Restaurant } from '@/lib/types';
import { getCuisinePlaceholder } from '@/lib/image-utils';
import { filterInStockCategories } from '@/lib/stock-utils';
import { resolveServices } from '@/lib/delivery-utils';

const API_BASE = "http://localhost:8085/api/v1";

function isNonCatalogRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/partner') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/admin') ||
    pathname.includes('-dashboard') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/')
  );
}

interface RestaurantContextType {
  restaurants: Restaurant[];
  homeFoods: Restaurant[];
  chefs: any[];
  allItems: Restaurant[];
  loading: boolean;
  getRestaurantById: (id: string) => Restaurant | undefined;
  getRestaurantByOwnerId: (ownerId: string) => Restaurant | undefined;
  fetchFullRestaurantData: (id: string) => Promise<Restaurant>;
  addDishToRestaurant: (
    providerId: string,
    dishData: any,
    type: 'restaurant' | 'home-food'
  ) => Promise<any>;
  refreshAll: () => Promise<void>;
}

const RestaurantContext =
  createContext<RestaurantContextType | undefined>(undefined);

// Simple global cache to persist between page navigations without re-renders
let cachedData: { restaurants: Restaurant[], homeFoods: Restaurant[], chefs: any[] } | null = null;
let cachedAt = 0;
const CATALOG_CACHE_TTL_MS = 30_000;
let inFlightFetch: Promise<void> | null = null;

export function RestaurantProvider({
  children
}: { children: ReactNode }) {
  const pathname = usePathname();
  const [allItems, setAllItems] = useState<Restaurant[]>([]);
  const [chefs, setChefs] = useState<any[]>([]);
  const [loading, setLoading] = useState(!isNonCatalogRoute(pathname));

  const fetchAllData = useCallback(async (forceUpdate = false) => {
    // If not a forced update and we have cached data, return it immediately (revalidate in background if older than TTL)
    const isFresh = Date.now() - cachedAt < CATALOG_CACHE_TTL_MS;
    if (!forceUpdate && cachedData && (cachedData.restaurants.length > 0 || cachedData.homeFoods.length > 0 || cachedData.chefs.length > 0)) {
      setAllItems([...cachedData.restaurants, ...cachedData.homeFoods]);
      setChefs(cachedData.chefs);
      setLoading(false);
      if (isFresh) return;
    } else {
      setLoading(true);
    }

    if (!forceUpdate && inFlightFetch) {
      await inFlightFetch;
      if (cachedData) {
        setAllItems([...cachedData.restaurants, ...cachedData.homeFoods]);
        setChefs(cachedData.chefs);
      }
      setLoading(false);
      return;
    }

    inFlightFetch = (async () => {
      try {
      const [restaurantsRes, homeFoodRes, chefsRes] =
        await Promise.all([
          fetch(`${API_BASE}/restaurants`).catch(e => { console.error("Restaurants API failed:", e); return null; }),
          fetch(`${API_BASE}/home-food`).catch(e => { console.error("Home-food API failed:", e); return null; }),
          fetch(`${API_BASE}/chefs`).catch(e => { console.error("Chefs API failed:", e); return null; })
        ]);

      const [rawRestaurantsData, homeFoodData, rawChefsData] = await Promise.all([
        restaurantsRes && restaurantsRes.ok ? restaurantsRes.json() : [],
        homeFoodRes && homeFoodRes.ok ? homeFoodRes.json() : [],
        chefsRes && chefsRes.ok ? chefsRes.json() : []
      ]);

      const restaurantsData = rawRestaurantsData.filter((item: any) =>
        item.businessModel !== 'HOME_KITCHEN' &&
        item.restaurantType !== 'Home Food' &&
        item.type !== 'home-food'
      );

      const mappedRestaurants =
        restaurantsData.map((item: any) => {
          const cuisine = item.cuisineType || item.cuisine || "Multi-cuisine";
          const services = resolveServices(item);
          return {
            ...item,
            type: 'restaurant',
            cuisine,
            categories: item.restaurantType ? [item.restaurantType] : (item.categories || ["General"]),
            deliveryTime: item.avgDeliveryTime ?? 30,
            deliveryFee: item.baseDeliveryFee ?? 0,
            reviews: item.reviewsCount ?? item.reviews ?? 0,
            services,
            businessModel: item.businessModel,
            imageId: item.imageId || getCuisinePlaceholder(cuisine),
            menu: filterInStockCategories(item.menuCategories?.map((cat: any) => ({
              id: cat.id,
              title: cat.title,
              items: cat.items ?? []
            })) ?? [])
          };
        });

      const mappedHomeFoods =
        homeFoodData.map((item: any) => {
          const services = resolveServices(item);
          return {
            ...item,
            type: 'home-food',
            cuisine: item.foodType || "Home-made",
            categories: item.foodType ? [item.foodType] : ["Home Food"],
            deliveryTime: item.avgDeliveryTime ?? item.deliveryTime ?? 30,
            deliveryFee: item.baseDeliveryFee ?? item.deliveryFee ?? 0,
            reviews: item.reviewsCount ?? item.reviews ?? 0,
            services,
            deliveryAvailability: item.deliveryAvailability,
            isOpen: item.isActive ?? true,
            imageId: item.imageId || getCuisinePlaceholder(item.foodType || "Home-made"),
            menu: filterInStockCategories(item.menuCategories?.map((cat: any) => ({
              id: cat.id,
              title: cat.title,
              items: cat.items ?? []
            })) ?? [])
          };
        });

      setAllItems([...mappedRestaurants, ...mappedHomeFoods]);
      setChefs(rawChefsData);

      // Update global cache only if at least some data was returned
      if (mappedRestaurants.length > 0 || mappedHomeFoods.length > 0 || rawChefsData.length > 0) {
        cachedData = {
          restaurants: mappedRestaurants,
          homeFoods: mappedHomeFoods,
          chefs: rawChefsData
        };
        cachedAt = Date.now();
      }

    } catch (error) {
      console.error("Fetch error:", error);
    } finally {
      inFlightFetch = null;
      setLoading(false);
    }
    })();

    await inFlightFetch;
  }, []);

  useEffect(() => {
    if (isNonCatalogRoute(pathname)) {
      setLoading(false);
      return;
    }
    fetchAllData();
  }, [pathname, fetchAllData]);

  useEffect(() => {
    const handleProfileUpdated = () => {
      cachedData = null;
      cachedAt = 0;
      if (!isNonCatalogRoute(pathname)) {
        fetchAllData(true);
      }
    };

    window.addEventListener('restaurant-profile-updated', handleProfileUpdated);
    window.addEventListener('home-food-profile-updated', handleProfileUpdated);
    window.addEventListener('chef-profile-updated', handleProfileUpdated);

    return () => {
      window.removeEventListener('restaurant-profile-updated', handleProfileUpdated);
      window.removeEventListener('home-food-profile-updated', handleProfileUpdated);
      window.removeEventListener('chef-profile-updated', handleProfileUpdated);
    };
  }, [pathname, fetchAllData]);

  const addDishToRestaurant = async (
    providerId: string,
    dishData: any,
    type: 'restaurant' | 'home-food' = 'restaurant'
  ): Promise<any> => {

    if (!providerId)
      throw new Error(`Invalid ${type} ID`);

    const path = type === 'restaurant' ? 'restaurants' : 'home-food';
    const response =
      await fetch(
        `${API_BASE}/${path}/${providerId}/menu-items`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dishData),
        }
      );

    if (!response.ok) {
      const errBody = await response.json().catch(() => null);
      throw new Error(errBody?.message || `Failed to add dish to ${type} (${response.status})`);
    }

    const newItem = await response.json();
    // Invalidate cache cleanly so public discovery pages reload fresh data without stalling dashboard actions
    cachedData = null;
    cachedAt = 0;
    if (!isNonCatalogRoute(pathname)) {
      fetchAllData(true);
    }
    return newItem;
  };


  const refreshAll = () => fetchAllData(true);

  const restaurants =
    allItems.filter(i => i.type === 'restaurant');

  const homeFoods =
    allItems.filter(i => i.type === 'home-food');

  const getRestaurantById =
    (id: string) =>
      allItems.find(r => r.id === id);

  const getRestaurantByOwnerId =
    (ownerId: string) =>
      allItems.find(r => r.owner?.id === ownerId);

  const fetchFullRestaurantData = async (id: string): Promise<Restaurant> => {
    const response = await fetch(`${API_BASE}/restaurants/id/${id}`);
    if (!response.ok) throw new Error("Failed to fetch full restaurant data");
    const item = await response.json();

    // Map the response to our frontend Restaurant type
    const cuisine = item.cuisineType || item.cuisine || "Multi-cuisine";
    const mapped = {
      ...item,
      type: item.type || 'restaurant',
      cuisine,
      deliveryTime: item.avgDeliveryTime ?? 30,
      deliveryFee: item.baseDeliveryFee ?? 0,
      reviews: item.reviewsCount ?? 0,
      services: item.services ?? ['delivery', 'pickup'],
      imageId: item.imageId || getCuisinePlaceholder(cuisine),
      menu: filterInStockCategories(item.menuCategories?.map((cat: any) => ({
        id: cat.id,
        title: cat.title,
        items: cat.items ?? []
      })) ?? [])
    };

    // Update local state if it's already in the list
    setAllItems(prev => prev.map(r => r.id === id ? mapped : r));

    return mapped;
  };

  return (
    <RestaurantContext.Provider
      value={{
        restaurants,
        homeFoods,
        chefs,
        allItems,
        loading,
        getRestaurantById,
        getRestaurantByOwnerId,
        fetchFullRestaurantData,
        addDishToRestaurant,
        refreshAll
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
}

export function useRestaurants() {
  const context = useContext(RestaurantContext);
  if (!context)
    throw new Error(
      'useRestaurants must be used inside Provider'
    );
  return context;
}
