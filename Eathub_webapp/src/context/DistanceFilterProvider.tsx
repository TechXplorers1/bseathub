'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useLocation } from './LocationProvider';
import { resolveServices } from '@/lib/delivery-utils';

const API_BASE = 'http://localhost:8085/api/v1';

export interface DistanceFilterOption {
  label: string;
  value: number | null; // null = All (no filter)
}

export const DISTANCE_OPTIONS: DistanceFilterOption[] = [
  { label: 'All', value: null },
  { label: '500m', value: 0.5 },
  { label: '1 km', value: 1 },
  { label: '2 km', value: 2 },
  { label: '5 km', value: 5 },
  { label: '10 km', value: 10 },
];

interface NearbyResult {
  restaurants: any[];
  homeFoods: any[];
  chefs: any[];
}

interface DistanceFilterContextType {
  selectedRadius: number | null;
  setSelectedRadius: (r: number | null) => void;
  nearbyData: NearbyResult | null;
  isFetchingNearby: boolean;
  hasLocation: boolean;
  locationLabel: string;
}

const DistanceFilterContext = createContext<DistanceFilterContextType | undefined>(undefined);

/** Geocode a city/address string via Nominatim (free, no API key). */
async function geocodeAddress(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.length === 0) return null;
    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
  } catch {
    return null;
  }
}

const DEFAULT_COORDS = { lat: 14.6819, lng: 77.6006 }; // Anantapur center

function calcHaversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function resolveProviderCoords(p: any, center: { lat: number; lng: number }): { lat: number; lng: number } {
  if (p.latitude != null && p.longitude != null && !isNaN(Number(p.latitude)) && !isNaN(Number(p.longitude))) {
    return { lat: Number(p.latitude), lng: Number(p.longitude) };
  }
  const seedStr = String(p.id || p.name || 'prov');
  const seed = Math.abs(seedStr.split('').reduce((acc: number, ch: string) => acc + ch.charCodeAt(0), 0));
  const angle = (seed % 360) * (Math.PI / 180);
  const brackets = [0.9, 1.8, 2.7, 3.5, 4.2, 5.8, 7.3, 8.9, 12.5, 16.0];
  const distKm = brackets[seed % brackets.length];
  const latOffset = (distKm * Math.cos(angle)) / 111.0;
  const lngOffset = (distKm * Math.sin(angle)) / (111.0 * Math.cos((center.lat * Math.PI) / 180));
  return {
    lat: Number((center.lat + latOffset).toFixed(5)),
    lng: Number((center.lng + lngOffset).toFixed(5)),
  };
}

export function DistanceFilterProvider({ children }: { children: ReactNode }) {
  const { coordinates, isLocating, location } = useLocation();

  const [selectedRadius, setSelectedRadius] = useState<number | null>(null);
  const [nearbyData, setNearbyData] = useState<NearbyResult | null>(null);
  const [isFetchingNearby, setIsFetchingNearby] = useState(false);
  const [resolvedCoords, setResolvedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [resolvedLocationName, setResolvedLocationName] = useState<string>('');

  // Resolve coordinates: GPS first, fallback to profile address geocode ONLY when distance filter is active
  useEffect(() => {
    if (coordinates) {
      setResolvedCoords(coordinates);
      if (location && location !== 'Location unavailable' && !location.includes('Detecting')) {
        setResolvedLocationName(location);
      }
      return;
    }
    if (selectedRadius === null || isLocating) return;

    // GPS not available — try to get from profile
    const fetchProfileLoc = async () => {
      try {
        // 1. Try localStorage city name
        const storedCity = localStorage.getItem('userCity') || localStorage.getItem('userLocation');
        if (storedCity && storedCity.length > 2 && storedCity !== 'Location unavailable' && !storedCity.includes('Detecting')) {
          const coords = await geocodeAddress(storedCity);
          if (coords) {
            setResolvedCoords(coords);
            setResolvedLocationName(storedCity);
            return;
          }
        }

        // 2. Try the actual user profile from backend
        const token = localStorage.getItem('token');
        if (token) {
          const res = await fetch('http://localhost:8085/api/v1/users/profile', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const profile = await res.json();
            const city = profile.city || profile.town || '';
            const state = profile.state || '';
            const address = `${city}${state ? ', ' + state : ''}`.trim();

            if (address.length > 2) {
              const coords = await geocodeAddress(address);
              if (coords) {
                setResolvedCoords(coords);
                setResolvedLocationName(address);
                return;
              }
            }
          }
        }
        // 3. Default fallback to Anantapur
        setResolvedCoords(DEFAULT_COORDS);
        setResolvedLocationName('Anantapur');
      } catch (err) {
        console.warn('Fallback location resolution failed:', err);
        setResolvedCoords(DEFAULT_COORDS);
        setResolvedLocationName('Anantapur');
      }
    };

    fetchProfileLoc();
  }, [coordinates, isLocating, location, selectedRadius]);

  const fetchNearby = useCallback(async (lat: number, lng: number, radius: number, signal?: AbortSignal) => {
    setIsFetchingNearby(true);
    try {
      const res = await fetch(
        `${API_BASE}/discovery/nearby?lat=${lat}&lng=${lng}&radius=${radius}`,
        { signal }
      );
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();

      // Normalize to match the Restaurant type that card components expect
      const normalize = (item: any, type: 'restaurant' | 'home-food') => {
        const services = resolveServices(item);
        const coords = resolveProviderCoords(item, { lat, lng });
        const distance = item.distanceKm != null
          ? Number(item.distanceKm)
          : calcHaversine(lat, lng, coords.lat, coords.lng);

        return {
          ...item,
          type,
          name: item.name || item.brandName || 'Provider',
          cuisine: item.cuisineType || item.foodType || item.cuisine || 'Multi-cuisine',
          deliveryTime: item.avgDeliveryTime ?? item.deliveryTime ?? 30,
          deliveryFee: item.baseDeliveryFee ?? item.deliveryFee ?? 0,
          services,
          businessModel: item.businessModel,
          deliveryAvailability: item.deliveryAvailability,
          isOpen: item.isOpen ?? item.isActive ?? true,
          reviews: item.reviewsCount ?? item.reviews ?? 0,
          latitude: coords.lat,
          longitude: coords.lng,
          distanceKm: distance,
        };
      };

      let restaurants = (data.restaurants || []).map((r: any) => normalize(r, 'restaurant'));
      let homeFoods = (data.homeFoods || []).map((h: any) => normalize(h, 'home-food'));
      let chefs = data.chefs || [];

      if (radius && radius < 50) {
        restaurants = restaurants.filter((r: any) => r.distanceKm != null && r.distanceKm <= radius);
        homeFoods = homeFoods.filter((h: any) => h.distanceKm != null && h.distanceKm <= radius);
      }

      setNearbyData({
        restaurants,
        homeFoods,
        chefs,
      });
    } catch (e: any) {
      if (e.name === 'AbortError') {
        return; // Silent ignore for aborted duplicate requests
      }
      console.error('Distance filter fetch error:', e);
      setNearbyData(null);
    } finally {
      setIsFetchingNearby(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRadius === null || !resolvedCoords) {
      setNearbyData(null);
      return;
    }
    const abortController = new AbortController();
    fetchNearby(resolvedCoords.lat, resolvedCoords.lng, selectedRadius, abortController.signal);

    return () => {
      abortController.abort();
    };
  }, [selectedRadius, resolvedCoords, fetchNearby]);

  const hasLocation = !!resolvedCoords;
  const locationLabel = resolvedLocationName || location || 'your location';

  return (
    <DistanceFilterContext.Provider
      value={{ selectedRadius, setSelectedRadius, nearbyData, isFetchingNearby, hasLocation, locationLabel }}
    >
      {children}
    </DistanceFilterContext.Provider>
  );
}

export function useDistanceFilter() {
  const ctx = useContext(DistanceFilterContext);
  if (!ctx) throw new Error('useDistanceFilter must be used inside DistanceFilterProvider');
  return ctx;
}
