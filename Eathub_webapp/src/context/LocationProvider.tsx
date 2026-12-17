'use client';

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

export interface Coordinates {
  lat: number;
  lng: number;
}

interface LocationContextType {
  location: string;
  setLocation: (location: string) => void;
  coordinates: Coordinates | null;
  setCoordinates: (coords: Coordinates | null) => void;
  locationError: string | null;
  isLocating: boolean;
  requestLocation: () => void;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<string>('Detecting location...');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);

  // Load from localStorage after mount to avoid hydration mismatch
  useEffect(() => {
    const savedLocation = localStorage.getItem('userLocation');
    if (savedLocation) {
      setLocation(savedLocation);
    }
    const savedCoords = localStorage.getItem('userCoords');
    if (savedCoords) {
      try {
        setCoordinates(JSON.parse(savedCoords));
      } catch (e) {
        console.warn('Failed to parse userCoords from localStorage');
      }
    }
  }, []);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const detectLocation = (interactive: boolean) => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation not supported');
      setLocation('Location unavailable');
      return;
    }
    setIsLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoordinates({ lat: latitude, lng: longitude });

        // Reverse geocode using Nominatim (free, no API key needed)
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
            { headers: { 'Accept-Language': 'en' } }
          );
          if (resp.ok) {
            const data = await resp.json();
            const addr = data.address;
            const city =
              addr?.city || addr?.town || addr?.village || addr?.county || 'Your location';
            const state = addr?.state || '';
            const fullLoc = state ? `${city}, ${state}` : city;
            setLocation(fullLoc);

            // Persist for fallback/Geocoding
            localStorage.setItem('userLocation', fullLoc);
            localStorage.setItem('userCity', city);
            localStorage.setItem('userCoords', JSON.stringify({ lat: latitude, lng: longitude }));
          } else {
            const simpleCoords = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
            setLocation(simpleCoords);
            localStorage.setItem('userCoords', JSON.stringify({ lat: latitude, lng: longitude }));
          }
        } catch {
          setLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1) { // PERMISSION_DENIED
          setLocationError('Location access was denied. Please enable it in your browser settings.');
          if (interactive) {
            alert('Location access was denied. Please enable it in your browser settings to use this feature.');
          }
        } else {
          setLocationError(err.message);
        }
        setLocation('Location unavailable');
      },
      interactive
        ? { timeout: 10000, enableHighAccuracy: true }
        : { timeout: 4000, enableHighAccuracy: false, maximumAge: 300000 }
    );
  };

  const requestLocation = () => detectLocation(true);

  // Skip forced GPS/external HTTP call if cached location & coords are already stored
  useEffect(() => {
    const savedLocation = localStorage.getItem('userLocation');
    const savedCoords = localStorage.getItem('userCoords');
    if (savedLocation && savedCoords) {
      return;
    }
    detectLocation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <LocationContext.Provider
      value={{ location, setLocation, coordinates, setCoordinates, locationError, isLocating, requestLocation }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
}
