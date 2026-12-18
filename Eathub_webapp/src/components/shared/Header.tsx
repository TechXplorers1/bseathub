'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from '@/components/ui/sheet';
import {
  Search,
  ShoppingCart,
  Flame,
  LogOut,
  LayoutDashboard,
  MapPin,
  ChevronDown,
  Bell,
  Utensils,
  Store,
  ChefHat,
  User,
  Star,
  X,
  Menu
} from 'lucide-react';

import { useCart } from '@/context/CartProvider';
import { useLocation } from '@/context/LocationProvider';
import { useHeader } from '@/context/HeaderProvider';
import { useNotifications } from '@/context/NotificationProvider';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Skeleton } from '../ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '../ui/dropdown-menu';

import { useRestaurants } from '@/context/RestaurantProvider';
import { ADMIN_EMAIL, clearAuthSession, getValidToken, searchDiscoveryCatalog } from '@/services/api';
import type { Chef } from '@/lib/types';

const Cart = dynamic(() => import('./Cart').then((m) => m.Cart), { ssr: false });
const Notifications = dynamic(() => import('./Notifications').then((m) => m.Notifications), { ssr: false });
const AuthSuggestionDialog = dynamic(() => import('./AuthSuggestionDialog').then((m) => m.AuthSuggestionDialog), { ssr: false });

interface HeaderProps {
  className?: string;
  style?: React.CSSProperties;
}

export function Header({ className, style }: HeaderProps) {

  const { itemCount } = useCart();
  const { setLocation } = useLocation();
  const { headerTitle, headerPath, searchQuery, setSearchQuery, searchPlaceholder, localItems, setIsSidebarOpen, isSidebarOpen } = useHeader();
  const { unreadCount } = useNotifications();
  const router = useRouter();
  const pathname = usePathname();

  const [isLoading, setIsLoading] = useState(true);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024);
  const isMdUp = windowWidth >= 768;

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Search States
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const [auth, setAuth] = useState<{
    email: string | null;
    name: string | null;
    role: string | null;
    token: string | null;
    avatarUrl: string | null;
  }>({ email: null, name: null, role: null, token: null, avatarUrl: null });

  const [chefData, setChefData] = useState<any>(null);

  useEffect(() => {
    const loadAuth = () => {
      const token = getValidToken();
      const email = localStorage.getItem('userEmail');
      const name = localStorage.getItem('userName');
      const role = localStorage.getItem('userRole');
      const avatarUrl = localStorage.getItem('userAvatar');

      setAuth({ email, name, role, token, avatarUrl });
      setIsLoading(false);

      const syncProviderHeader = (data: any, includeChefData = false) => {
        if (!data) return;
        if (includeChefData) setChefData(data);
        const providerName = data.name || data.brandName;
        const picUrl = data.avatarUrl || data.imageId;
        if (providerName || picUrl) {
          setAuth(prev => ({
            ...prev,
            name: providerName || prev.name,
            avatarUrl: picUrl || prev.avatarUrl,
          }));
          try {
            if (providerName) localStorage.setItem('userName', providerName);
            if (picUrl) localStorage.setItem('userAvatar', picUrl);
          } catch (e) {
            console.warn("Avatar too large for storage");
          }
        }
      };

      if (role === 'CHEF') {
        const chefId = localStorage.getItem('chefId');
        if (chefId) {
          fetch(`http://localhost:8085/api/v1/chefs/${chefId}`)
            .then(res => (res.ok ? res.json() : null))
            .then(data => syncProviderHeader(data, true))
            .catch(err => console.error("Header fetch chef error:", err));
        }
      } else if (role === 'HOMEFOOD') {
        const providerId = localStorage.getItem('homeFoodId') || localStorage.getItem('providerId');
        if (providerId) {
          fetch(`http://localhost:8085/api/v1/home-food/${providerId}`)
            .then(res => (res.ok ? res.json() : null))
            .then(data => syncProviderHeader(data, true))
            .catch(err => console.error("Header fetch homefood error:", err));
        }
      } else if (role === 'RESTAURANT') {
        const restaurantId = localStorage.getItem('restaurantId');
        if (restaurantId) {
          fetch(`http://localhost:8085/api/v1/restaurants/id/${restaurantId}`)
            .then(res => (res.ok ? res.json() : null))
            .then(data => syncProviderHeader(data, false))
            .catch(err => console.error("Header fetch restaurant error:", err));
        }
      } else {
        setChefData(null);
      }

      if (token && !avatarUrl) {
        fetch('http://localhost:8085/api/v1/users/profile', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
          .then(res => {
            if (res.status === 401) {
              clearAuthSession();
              setAuth({ email: null, name: null, role: null, token: null, avatarUrl: null });
              return null;
            }
            if (!res.ok) return null;
            return res.json();
          })
          .then(data => {
            if (!data) return;
            const picUrl = data.avatarUrl || data.imageId;
            if (picUrl) {
              try {
                localStorage.setItem('userAvatar', picUrl);
              } catch (e) {
                console.warn("Storage quota exceeded, could not save avatar.");
              }
              setAuth(prev => ({ ...prev, avatarUrl: picUrl }));
            }
          })
          .catch(err => console.error("Header profile sync error:", err));
      }
    };

    loadAuth();
    window.addEventListener('storage', loadAuth);
    window.addEventListener('auth-change', loadAuth);
    window.addEventListener('chef-profile-updated', loadAuth);
    window.addEventListener('home-food-profile-updated', loadAuth);
    window.addEventListener('restaurant-profile-updated', loadAuth);
    return () => {
      window.removeEventListener('storage', loadAuth);
      window.removeEventListener('auth-change', loadAuth);
      window.removeEventListener('chef-profile-updated', loadAuth);
      window.removeEventListener('home-food-profile-updated', loadAuth);
      window.removeEventListener('restaurant-profile-updated', loadAuth);
    };
  }, []);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Clear search on route change (unless going to the same provider/dashboard)
  useEffect(() => {
    setIsSearchFocused(false);
  }, [pathname]);

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to logout?")) {
      localStorage.clear();
      setAuth({ email: null, name: null, role: null, token: null, avatarUrl: null });
      window.dispatchEvent(new Event('auth-change'));
      router.push('/');
      router.refresh();
    }
  };

  const { restaurants: allRestaurantsData, homeFoods: allHomeFoodsData, chefs } = useRestaurants();
  const [remoteSearchItems, setRemoteSearchItems] = useState<any[]>([]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const isDashboard = pathname.includes('-dashboard') || (pathname.startsWith('/dashboard') && !pathname.includes('-dashboard'));
    const isProviderPage = pathname.startsWith('/restaurant/') || pathname.startsWith('/home-food/');

    if (!isSearchFocused || trimmed.length < 2 || isDashboard || (isProviderPage && localItems && localItems.length > 0)) {
      setRemoteSearchItems([]);
      return;
    }

    const timer = setTimeout(() => {
      searchDiscoveryCatalog(trimmed)
        .then((res) => setRemoteSearchItems(Array.isArray(res?.items) ? res.items : []))
        .catch(() => setRemoteSearchItems([]));
    }, 220);

    return () => clearTimeout(timer);
  }, [searchQuery, isSearchFocused, pathname, localItems]);

  // --- Context-Aware Unified Search Logic ---
  const searchResults = useMemo(() => {
    if (!searchQuery.trim() || searchQuery.length < 1) return null;

    const isDashboard = pathname.includes('-dashboard') || (pathname.startsWith('/dashboard') && !pathname.includes('-dashboard'));
    const isProviderPage = pathname.startsWith('/restaurant/') || pathname.startsWith('/home-food/');

    if (isDashboard) return null;

    const query = searchQuery.toLowerCase();

    let vendors = [...allRestaurantsData, ...allHomeFoodsData];
    let items: any[] = [];

    if (isProviderPage && localItems && localItems.length > 0) {
      items = localItems;
    } else if (remoteSearchItems.length > 0) {
      items = remoteSearchItems.map((item: any) => ({
        ...item,
        vendorName: item.providerName,
        vendorSlug: item.providerSlug,
        vendorType: item.providerType,
      }));
    } else {
      items = vendors.flatMap(v =>
        v.menu?.flatMap((cat: any) =>
          cat.items?.map((item: any) => ({
            ...item,
            vendorName: v.name,
            vendorSlug: v.slug,
            vendorType: v.type
          }))
        ) || []
      );
    }

    let chefList = chefs;

    if (isProviderPage) {
      if (!localItems) {
        const providerSlugFromUrl = pathname.split('/')[2].split('?')[0];
        items = items.filter(i => i.vendorSlug === providerSlugFromUrl);
      }
      vendors = [];
      chefList = [];
    }

    const foundVendors = vendors.filter(v => {
      const nameMatch = v.name?.toLowerCase().includes(query);
      let cuisineMatch = false;
      if (Array.isArray(v.cuisine)) cuisineMatch = v.cuisine.some((c: string) => c.toLowerCase().includes(query));
      else if (typeof v.cuisine === 'string') cuisineMatch = v.cuisine.toLowerCase().includes(query);
      return nameMatch || cuisineMatch;
    });

    const foundItems = items.filter(i =>
      i.name?.toLowerCase().includes(query) ||
      i.description?.toLowerCase().includes(query)
    );

    const foundChefs = chefList.filter(c =>
      c.name?.toLowerCase().includes(query) ||
      c.specialty?.toLowerCase().includes(query)
    );

    const foundCategories: any[] = [];
    if (!isProviderPage) {
      const categoriesSet = new Set<string>();
      remoteSearchItems.forEach((item: any) => {
        if (item.category && item.category.toLowerCase().includes(query) && !categoriesSet.has(item.category.toLowerCase())) {
          categoriesSet.add(item.category.toLowerCase());
          foundCategories.push({ title: item.category, type: item.providerType || 'restaurant', vendorSlug: item.providerSlug });
        }
      });
    }

    return { vendors: foundVendors, items: foundItems, chefs: foundChefs, categories: foundCategories };
  }, [searchQuery, chefs, allRestaurantsData, allHomeFoodsData, pathname, localItems, remoteSearchItems]);

  const isLoggedIn = !!auth.token;
  const hasNotifications = unreadCount > 0;

  const navigateToProvider = (slug: string, type: string, isChef = false, chefName = '', isItem = false) => {
    const prefix = type === 'home-food' ? 'home-food' : 'restaurant';
    let url = `/${prefix}/${slug}`;
    if (isChef && chefName) {
      url += `?chef=${encodeURIComponent(chefName)}`;
    }

    const isHomepage = pathname === '/';
    const isCurrentlyOnThisProvider = pathname.includes(slug);

    if (isItem) {
      if (isCurrentlyOnThisProvider) {
        setIsSearchFocused(false);
      } else {
        router.push(url);
        setIsSearchFocused(false);
      }
      return;
    }

    if (isHomepage) {
      window.open(url, '_blank');
    } else {
      router.push(url);
    }
    setIsSearchFocused(false);
  };

  const dashboard = (() => {
    if (!auth.role || !auth.token) return null;
    const role = auth.role.toUpperCase();
    if (role === 'ADMIN' && (auth.email || '').trim().toLowerCase() !== ADMIN_EMAIL) {
      return null;
    }
    const map: Record<string, { label: string; href: string }> = {
      ADMIN: { label: 'Admin Dashboard', href: '/admin/dashboard' },
      USER: { label: 'User Dashboard', href: '/dashboard' },
      HOMEFOOD: { label: 'Homefood Dashboard', href: '/home-food-dashboard' },
      RESTAURANT: { label: 'Restaurant Dashboard', href: '/restaurant-dashboard' },
      CHEF: { label: 'Chef Dashboard', href: '/chef-dashboard' },
      PARTNER: { label: 'Partner Dashboard', href: '/partner-dashboard' },
    };
    return map[role] || null;
  })();

  return (
    <header className={cn("fixed top-0 z-50 border-b bg-background shadow-md", className)} style={style}>
      <div className="h-16 flex items-center justify-center gap-4 sm:gap-8 md:gap-12 w-full px-4 sm:px-6">

        {/* LEFT: LOGO AREA (flex-1 with SiteLayout balancing) */}
        <div className="flex-none flex items-center gap-2 min-w-0">
          <Link href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
            <Flame className="h-7 w-7 text-primary shrink-0" />
            <span className="hidden lg:inline text-xl font-black text-primary tracking-tighter">Eat Hub</span>
          </Link>
        </div>

        {/* MIDDLE: SEARCH BAR (Universal Center) */}
        <div className="flex-1 max-w-3xl relative" ref={searchRef}>
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={windowWidth < 400 ? "Search..." : "Search for food, chefs..."}
            className="pl-8 h-9 sm:h-10 rounded-full bg-muted/60 border-none text-[12px] sm:text-sm focus-visible:ring-1 focus-visible:ring-primary/30 w-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          {/* Search Results Dropdown */}
          {isSearchFocused && searchResults && (
            <div className="absolute top-full mt-2 w-full bg-card border rounded-xl shadow-2xl max-h-[75vh] overflow-y-auto z-[60] p-2">
              {/* CATEGORY: FOOD ITEMS */}
              {searchResults.items.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    <Utensils className="mr-2 h-3 w-3" /> Dishes
                  </div>
                  {searchResults.items.slice(0, 10).map((item, idx) => (
                    <button
                      key={`item-${idx}`}
                      onClick={() => navigateToProvider(item.vendorSlug, item.vendorType || 'restaurant', false, '', true)}
                      className="w-full text-left px-3 py-2 hover:bg-muted rounded-lg transition-colors group"
                    >
                      <p className="text-sm font-semibold group-hover:text-primary">{item.name}</p>
                      <p className="text-[11px] text-muted-foreground">from {item.vendorName || 'this provider'}</p>
                    </button>
                  ))}
                </div>
              )}

              {/* CATEGORY: MENU CATEGORIES */}
              {searchResults.categories && searchResults.categories.length > 0 && (
                <div className="mb-3 border-t pt-2">
                  <div className="flex items-center px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    <LayoutDashboard className="mr-2 h-3 w-3" /> Categories
                  </div>
                  {searchResults.categories.slice(0, 5).map((cat: any, idx: number) => (
                    <button
                      key={`cat-${idx}`}
                      onClick={() => navigateToProvider(cat.vendorSlug, cat.type)}
                      className="w-full text-left px-3 py-2 hover:bg-muted rounded-lg transition-colors group"
                    >
                      <p className="text-sm font-semibold group-hover:text-primary">{cat.title}</p>
                      <p className="text-[11px] text-muted-foreground capitalize">Browse in {cat.type}</p>
                    </button>
                  ))}
                </div>
              )}

              {/* CATEGORY: VENDORS */}
              {searchResults.vendors.length > 0 && (
                <div className="mb-3 border-t pt-2">
                  <div className="flex items-center px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    <Store className="mr-2 h-3 w-3" /> Places
                  </div>
                  {searchResults.vendors.slice(0, 4).map(v => (
                    <button
                      key={v.id}
                      onClick={() => navigateToProvider(v.slug, v.type)}
                      className="w-full text-left px-3 py-2 hover:bg-muted rounded-lg transition-colors group"
                    >
                      <div className="flex justify-between items-center">
                        <p className="text-sm font-semibold group-hover:text-primary">{v.name}</p>
                        <Badge variant="outline" className="text-[10px] h-4 text-primary bg-primary/5 uppercase font-black">{v.type === 'restaurant' ? 'Restaurant' : 'Home Kitchen'}</Badge>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* CATEGORY: CHEFS */}
              {searchResults.chefs.length > 0 && (
                <div className="border-t pt-2">
                  <div className="flex items-center px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    <ChefHat className="mr-2 h-3 w-3" /> Private Chefs
                  </div>
                  {searchResults.chefs.slice(0, 3).map(chef => (
                    <button
                      key={chef.id}
                      onClick={() => navigateToProvider(chef.slug, 'restaurant', true, chef.name)}
                      className="w-full text-left px-3 py-2 hover:bg-muted rounded-lg transition-colors group"
                    >
                      <p className="text-sm font-semibold group-hover:text-primary">Chef {chef.name}</p>
                      <p className="text-[11px] text-muted-foreground">{chef.specialty}</p>
                    </button>
                  ))}
                </div>
              )}

              {/* EMPTY RESULTS */}
              {(searchResults.items.length === 0 && searchResults.vendors.length === 0 && searchResults.chefs.length === 0 && searchResults.categories.length === 0) && (
                <div className="p-4 text-center">
                  <p className="text-sm text-muted-foreground">No matches for <span className="font-bold text-foreground">"{searchQuery}"</span></p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT: NAV AREA (flex-1 with SiteLayout balancing) */}
        <nav className="flex-none flex items-center justify-end space-x-2 sm:space-x-3 shrink-0">
          <Sheet open={isNotificationsOpen} onOpenChange={setIsNotificationsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="relative rounded-full h-9 w-9 sm:h-12 sm:w-12">
                <Bell className="h-5 w-5 sm:h-6 sm:w-6" />
                {unreadCount > 0 && (
                  <Badge className="absolute -top-0.5 -right-0.5 h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center p-0 text-[8px] sm:text-[10px] rounded-full">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent className="p-0">
              {isNotificationsOpen && <Notifications onClose={() => setIsNotificationsOpen(false)} />}
            </SheetContent>
          </Sheet>

          <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="relative rounded-full h-9 w-9 sm:h-12 sm:w-12">
                <ShoppingCart className="h-5 w-5 sm:h-6 sm:w-6" />
                {itemCount > 0 && <Badge className="absolute -top-0.5 -right-0.5 h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center p-0 text-[8px] sm:text-[10px] rounded-full">{itemCount}</Badge>}
              </Button>
            </SheetTrigger>
            <SheetContent className="p-0 sm:max-w-lg w-[90vw] md:w-[500px]">
              {isCartOpen && <Cart />}
            </SheetContent>
          </Sheet>

          {isLoading ? (
            <Skeleton className="h-9 w-9 sm:h-12 sm:w-12 rounded-full" />
          ) : isLoggedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-9 w-9 sm:h-12 sm:w-12 rounded-full p-0 border border-border overflow-hidden transition-all hover:ring-2 hover:ring-primary/20">
                  <Avatar className="h-full w-full object-cover">
                    {(chefData?.avatarUrl || auth.avatarUrl) ? (
                      <AvatarImage src={chefData?.avatarUrl || auth.avatarUrl || undefined} alt={chefData?.name || auth.email || ''} className="object-cover" />
                    ) : null}
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs sm:text-sm flex items-center justify-center font-bold">
                      {(auth.name || auth.email || 'U')[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-xl shadow-xl p-1">
                <DropdownMenuLabel className="font-normal p-3">
                  <div className="flex flex-col space-y-1.5 max-w-[180px]">
                    <p className="text-sm font-extrabold leading-tight text-foreground line-clamp-2">{auth.name || auth.email}</p>
                    <p className="text-[10px] font-black uppercase tracking-widest text-primary/80">{auth.role}</p>
                  </div>
                </DropdownMenuLabel>
                {dashboard && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href={dashboard.href} className="cursor-pointer w-full flex items-center py-2.5 px-3 text-sm rounded-lg hover:bg-muted font-bold">
                        <LayoutDashboard className="mr-3 h-4 w-4 text-orange-500" />
                        {dashboard.label}
                      </Link>
                    </DropdownMenuItem>
                    {auth.role === 'USER' && (
                      <>
                        <DropdownMenuItem asChild>
                          <Link href="/reviews" className="cursor-pointer w-full flex items-center py-2.5 px-3 text-sm rounded-lg hover:bg-muted font-bold">
                            <Star className="mr-3 h-4 w-4 text-amber-500 fill-amber-500" />
                            My Reviews
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href="/profile" className="cursor-pointer w-full flex items-center py-2.5 px-3 text-sm rounded-lg hover:bg-muted font-bold">
                            <User className="mr-3 h-4 w-4 text-blue-500" />
                            Profile
                          </Link>
                        </DropdownMenuItem>
                      </>
                    )}
                  </>
                )}
                <DropdownMenuSeparator /><DropdownMenuItem onClick={handleLogout} className="text-destructive cursor-pointer py-2.5 px-3 text-sm rounded-lg hover:bg-red-50 font-bold"><LogOut className="mr-3 h-4 w-4" />Sign Out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button variant="outline" size="sm" asChild className="rounded-full px-3 sm:px-5 h-8 sm:h-10 text-[10px] sm:text-xs font-bold leading-none"><Link href="/login">Sign In</Link></Button>
          )}
        </nav>
      </div>
      <AuthSuggestionDialog />
    </header>
  );
}