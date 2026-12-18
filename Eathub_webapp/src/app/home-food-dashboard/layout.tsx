'use client';

import Link from 'next/link';
import {
  Home,
  LineChart,
  ShoppingCart,
  Utensils,
  Settings,
  Star,
  LifeBuoy,
  LogOut,
  Menu,
  Percent,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useHeader } from '@/context/HeaderProvider';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { fetchHomeFoodById, fetchMyOrders } from '@/services/api';
import { getUnseenSidebarCount, markSidebarIdsSeen } from '@/lib/sidebar-badge';

const navItems = [
  { href: "/home-food-dashboard", icon: Home, label: "Overview" },
  { href: "/home-food-dashboard/orders", icon: ShoppingCart, label: "Orders" },
  { href: "/home-food-dashboard/menu", icon: Utensils, label: "Menu" },
  { href: "/home-food-dashboard/feedback", icon: Star, label: "Feedback" },
  { href: "/home-food-dashboard/offers", icon: Percent, label: "Offers" },
  { href: "/home-food-dashboard/analytics", icon: LineChart, label: "Analytics" },
];

const accountItems = [
  { href: "/home-food-dashboard/settings", icon: Settings, label: "Profile & Settings" },
  { href: "/home-food-dashboard/support", icon: LifeBuoy, label: "Support" },
];

export default function HomeFoodDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { setHeaderTitle, setHeaderPath } = useHeader();
  const pathname = usePathname();
  const router = useRouter();

  const isActive = (href: string) => {
    if (href === '#') return false;
    if (href === '/home-food-dashboard') return pathname === '/home-food-dashboard';
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const [kitchenName, setKitchenName] = useState("Maria's Kitchen");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [newOrdersCount, setNewOrdersCount] = useState<number>(0);
  const pendingOrderIdsRef = useRef<string[]>([]);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const isOnOrdersScreen = (p: string | null) =>
    p === '/home-food-dashboard/orders' || Boolean(p?.startsWith('/home-food-dashboard/orders/'));

  useEffect(() => {
    if (isOnOrdersScreen(pathname)) {
      const homeFoodId = localStorage.getItem('homeFoodId') || 'homefood';
      markSidebarIdsSeen(`seenHomeFoodOrders_${homeFoodId}`, pendingOrderIdsRef.current);
      setNewOrdersCount(0);
    }
  }, [pathname]);

  useEffect(() => {
    const loadProfile = async () => {
      const homeFoodId = localStorage.getItem('homeFoodId');
      if (homeFoodId) {
        try {
          const profile = await fetchHomeFoodById(homeFoodId);
          if (profile && profile.name) {
            setKitchenName(profile.name);
          }
        } catch (error) {
          console.error("Failed to fetch homefood profile:", error);
          const storedName = localStorage.getItem('userName');
          const finalName = storedName ? `${storedName}'s Kitchen` : "Maria's Kitchen";
          setKitchenName(finalName);
        }
      } else {
        const storedName = localStorage.getItem('userName');
        const finalName = storedName ? `${storedName}'s Kitchen` : "Maria's Kitchen";
        setKitchenName(finalName);
      }
    };

    const fetchOrdersCount = async () => {
      try {
        const orders = await fetchMyOrders();
        const homeFoodId = localStorage.getItem('homeFoodId') || 'homefood';
        // Count unseen 'Confirmed' orders (initial status)
        const pendingIds = orders
          .filter(o => o.currentStatusId === 'Confirmed' && o.id)
          .map(o => String(o.id));
        pendingOrderIdsRef.current = pendingIds;
        const count = getUnseenSidebarCount(
          `seenHomeFoodOrders_${homeFoodId}`,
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

    const interval = setInterval(fetchOrdersCount, 30000);
    window.addEventListener('home-food-profile-updated', loadProfile);

    setHeaderPath('/home-food-dashboard');

    return () => {
      setHeaderTitle(null);
      setHeaderPath(null);
      clearInterval(interval);
      window.removeEventListener('home-food-profile-updated', loadProfile);
    };
  }, [setHeaderTitle, setHeaderPath]);

  const handleLogout = () => {
    localStorage.clear();
    router.push('/login');
  };

  const NavContent = () => (
    <div className="flex h-full flex-col gap-2">
      <div className="flex-1 py-2">
        <nav className="grid items-start gap-1 px-2 text-sm font-medium lg:px-4">
          {navItems.map(item => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${
                  active
                    ? 'bg-orange-600 text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-primary'
                }`}
              >
                <item.icon className={`h-4 w-4 ${active ? 'text-white' : ''}`} />
                {item.label}
                {item.label === 'Orders' && newOrdersCount > 0 && (
                  <Badge className={`ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-black text-[10px] ${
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
        <nav className="grid items-start gap-1 px-2 text-sm font-medium lg:px-4">
          {accountItems.map(item => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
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
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:bg-red-50 hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </nav>
      </div>
    </div>
  );

  return (
    <div className="grid w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <div className="hidden border-r bg-muted/40 md:block sticky top-[64px] h-[calc(100vh-64px)] overflow-y-auto">
        <NavContent />
      </div>

      <div className="flex flex-col min-h-screen">
        <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 md:hidden">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="shrink-0">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col p-0 w-[280px]">
              <SheetHeader className="p-4 border-b text-left">
                <SheetTitle className="text-lg font-bold text-primary">{kitchenName}</SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-auto">
                <NavContent />
              </div>
            </SheetContent>
          </Sheet>
          <div className="w-full flex-1">
            <h1 className="text-lg font-semibold md:hidden truncate">{kitchenName}</h1>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6 bg-muted/40">
          {children}
        </main>
      </div>
    </div>
  );
}
