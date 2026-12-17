'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getFavoriteIds, getValidToken } from '@/services/api';

interface FavoritesContextType {
  favoriteIds: Record<string, string[]>;
  refreshFavorites: () => Promise<void>;
  isFavorite: (id: string, type: string) => boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<Record<string, string[]>>({});

  const refreshFavorites = useCallback(async () => {
    if (!getValidToken()) {
      setFavoriteIds({});
      return;
    }
    try {
      const ids = await getFavoriteIds();
      setFavoriteIds(ids);
    } catch (err: any) {
      if (err?.status === 401) {
        setFavoriteIds({});
        return;
      }
      console.error('Failed to fetch favorite IDs', err);
    }
  }, []);

  useEffect(() => {
    refreshFavorites();

    // Listen for auth/session changes in both same-tab and cross-tab storage
    const handleAuthOrStorage = () => refreshFavorites();
    window.addEventListener('storage', handleAuthOrStorage);
    window.addEventListener('auth-change', handleAuthOrStorage);
    return () => {
      window.removeEventListener('storage', handleAuthOrStorage);
      window.removeEventListener('auth-change', handleAuthOrStorage);
    };
  }, [refreshFavorites]);

  const isFavorite = (id: string, type: string) => {
    const typeIds = favoriteIds[type] || [];
    return typeIds.includes(id);
  };

  return (
    <FavoritesContext.Provider value={{ favoriteIds, refreshFavorites, isFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (context === undefined) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
}
