'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  ShoppingCart,
  Utensils,
  Star,
  LineChart,
  Settings,
  LifeBuoy,
  LogOut,
  Menu,
  X,
  Percent,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useHeader } from '@/context/HeaderProvider';
import { fetchRestaurantById, fetchMyOrders } from '@/services/api';
import { getUnseenSidebarCount, markSidebarIdsSeen } from '@/lib/sidebar-badge';

const navItems = [
  { href: '/restaurant-dashboard', icon: Home, label: 'Overview' },
  {
    href: '/restaurant-dashboard/orders',
    icon: ShoppingCart,
    label: 'Orders',
  },
  { href: '/restaurant-dashboard/menu', icon: Utensils, label: 'Menu' },
  { href: '/restaurant-dashboard/feedback', icon: Star, label: 'Feedback' },
  { href: '/restaurant-dashboard/offers', icon: Percent, label: 'Offers' },
  { href: '/restaurant-dashboard/analytics', icon: LineChart, label: 'Analytics' },
];

const accountItems = [
  { href: '/restaurant-dashboard/settings', icon: Settings, label: 'Profile & Settings' },
  { href: '/restaurant-dashboard/support', icon: LifeBuoy, label: 'Support' },
  { href: '#', icon: LogOut, label: 'Logout' },
];

export default function RestaurantDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { setHeaderTitle, setHeaderPath } = useHeader();

  const isActive = (href: string) => {
    if (href === '#') return false;
    if (href === '/restaurant-dashboard') return pathname === '/restaurant-dashboard';
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const handleLogout = () => {
    localStorage.clear();
    window.dispatchEvent(new Event('auth-change'));
    router.push('/login');
  };
  const [restaurantName, setRestaurantName] = useState('The Golden Spoon');
  const [newOrdersCount, setNewOrdersCount] = useState<number>(0);
  const pendingOrderIdsRef = useRef<string[]>([]);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const isOnOrdersScreen = (p: string | null) =>
    p === '/restaurant-dashboard/orders' || Boolean(p?.startsWith('/restaurant-dashboard/orders/'));

  useEffect(() => {
    if (isOnOrdersScreen(pathname)) {
      const restaurantId = localStorage.getItem('restaurantId') || 'restaurant';
      markSidebarIdsSeen(`seenRestaurantOrders_${restaurantId}`, pendingOrderIdsRef.current);
      setNewOrdersCount(0);
    }
  }, [pathname]);

  useEffect(() => {
    const loadProfile = async () => {
      const restaurantId = localStorage.getItem('restaurantId');
      if (restaurantId) {
        try {
          const profile = await fetchRestaurantById(restaurantId);
          if (profile && profile.name) {
            setRestaurantName(profile.name);
          }
        } catch (error) {
          console.error("Failed to fetch restaurant profile:", error);
        }
      }
    };

    const fetchOrdersCount = async () => {
      try {
        const orders = await fetchMyOrders();
        const restaurantId = localStorage.getItem('restaurantId') || 'restaurant';
        // Count unseen 'Confirmed' orders (initial status)
        const pendingIds = orders
          .filter(o => o.currentStatusId === 'Confirmed' && o.id)
          .map(o => String(o.id));
        pendingOrderIdsRef.current = pendingIds;
        const count = getUnseenSidebarCount(
          `seenRestaurantOrders_${restaurantId}`,
          pendingIds,
          isOnOrdersScreen(pathnameRef.current)
        );
        setNewOrdersCount(count);
      } catch (err) {
        console.warn("Failed to fetch new orders count:", err);
      }
    };

    loadProfile();
    fetchOrdersCount();

    // Set up polling for order counts
    const interval = setInterval(fetchOrdersCount, 30000); // Poll every 30 seconds

    setHeaderPath('/restaurant-dashboard');

    return () => {
      setHeaderTitle(null);
      setHeaderPath(null);
      clearInterval(interval);
    };
  }, [setHeaderTitle, setHeaderPath]);

  const toggleSidebar = () => {
    document
      .getElementById('mobile-sidebar')
      ?.classList.toggle('-translate-x-full');
  };

  return (
    <div className="flex min-h-screen w-full bg-muted/40">
      {/* ===== DESKTOP SIDEBAR (FIXED & UNSCROLLABLE) ===== */}
      <aside className="hidden md:block w-[260px] border-r bg-white sticky top-[64px] h-[calc(100vh-64px)] overflow-y-auto">
        <div className="h-full flex flex-col py-2">
          <nav className="grid items-start gap-1 px-4 text-sm font-medium">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${
                    active
                      ? 'bg-orange-600 text-white font-semibold shadow-sm'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-primary'
                  }`}
                >
                  <item.icon className={`h-4 w-4 ${active ? 'text-white' : ''}`} />
                  {item.label}
                  {item.label === 'Orders' && newOrdersCount > 0 && (
                    <Badge className={`ml-auto flex h-6 w-6 items-center justify-center rounded-full font-black text-[10px] ${
                      active ? 'bg-white text-orange-600' : 'bg-primary text-primary-foreground'
                    }`}>
                      {newOrdersCount}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>

          <Separator className="my-4" />

          <nav className="grid items-start gap-1 px-4 text-sm font-medium">
            {accountItems.map((item) => {
              if (item.label === 'Logout') {
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-muted-foreground transition-all hover:bg-muted/60 hover:text-primary"
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              }
              const active = isActive(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${
                    active
                      ? 'bg-orange-600 text-white font-semibold shadow-sm'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-primary'
                  }`}
                >
                  <item.icon className={`h-4 w-4 ${active ? 'text-white' : ''}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* ===== MOBILE SIDEBAR (HAMBURGER DRAWER) ===== */}
      <aside
        id="mobile-sidebar"
        className="fixed inset-y-0 left-0 w-[260px] bg-white border-r shadow-lg transform -translate-x-full transition-transform duration-300 md:hidden z-50"
      >
        <div className="flex justify-between items-center px-4 py-3 border-b">
          <h2 className="font-semibold">Dashboard Menu</h2>
          <button onClick={toggleSidebar}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="grid items-start gap-1 px-4 text-sm font-medium mt-2">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={toggleSidebar}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${
                  active
                    ? 'bg-orange-600 text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-primary'
                }`}
              >
                <item.icon className={`h-4 w-4 ${active ? 'text-white' : ''}`} />
                {item.label}
                {item.label === 'Orders' && newOrdersCount > 0 && (
                  <Badge className={`ml-auto flex h-5 w-5 items-center justify-center rounded-full font-black text-[10px] ${
                    active ? 'bg-white text-orange-600' : 'bg-primary text-primary-foreground'
                  }`}>
                    {newOrdersCount}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <Separator className="my-4" />

        <nav className="grid items-start gap-1 px-4 text-sm font-medium">
          {accountItems.map((item) => {
            if (item.label === 'Logout') {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    toggleSidebar();
                    handleLogout();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-muted-foreground transition-all hover:bg-muted/60 hover:text-primary"
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            }
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={toggleSidebar}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${
                  active
                    ? 'bg-orange-600 text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-primary'
                }`}
              >
                <item.icon className={`h-4 w-4 ${active ? 'text-white' : ''}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* ===== MAIN CONTENT (ONLY THIS SCROLLS) ===== */}
      <div className="flex-1">
        <main className="p-4 lg:p-6">
          {/* Dashboard Drawer Trigger on Mobile */}
          <button
            onClick={toggleSidebar}
            className="md:hidden mb-4 inline-flex items-center justify-center h-10 w-10 rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 active:scale-95 transition-all"
            aria-label="Toggle Dashboard Menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {children}
        </main>
      </div>
    </div>
  );
}
