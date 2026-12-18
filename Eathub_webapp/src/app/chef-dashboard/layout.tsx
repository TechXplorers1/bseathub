'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  LineChart,
  Settings,
  Star,
  LifeBuoy,
  LogOut,
  Calendar,
  DollarSign,
  Briefcase,
  Menu,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { useHeader } from '@/context/HeaderProvider';
import { useEffect, useRef, useState } from 'react';
import { fetchChefById, fetchChefBookingsByOwner } from '@/services/api';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { getUnseenSidebarCount, markSidebarIdsSeen } from '@/lib/sidebar-badge';

const navItems = [
  { href: '/chef-dashboard', icon: Home, label: 'Overview' },
  { href: '/chef-dashboard/bookings', icon: Calendar, label: 'Bookings' },
  { href: '/chef-dashboard/services', icon: Briefcase, label: 'Services' },
  { href: '/chef-dashboard/reviews', icon: Star, label: 'Reviews' },
  { href: '/chef-dashboard/earnings', icon: DollarSign, label: 'Earnings' },
  { href: '/chef-dashboard/analytics', icon: LineChart, label: 'Analytics' },
];

const accountItems = [
  { href: '/chef-dashboard/settings', icon: Settings, label: 'Profile & Settings' },
  { href: '/chef-dashboard/support', icon: LifeBuoy, label: 'Support' },
  { href: '#', icon: LogOut, label: 'Logout' },
];

export default function ChefDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { setHeaderTitle, setHeaderPath } = useHeader();
  const [chefName, setChefName] = useState('Chef Maria');
  const [newBookingsCount, setNewBookingsCount] = useState<number>(0);
  const pendingBookingIdsRef = useRef<string[]>([]);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const isOnBookingsScreen = (p: string | null) =>
    p === '/chef-dashboard/bookings' || Boolean(p?.startsWith('/chef-dashboard/bookings/'));

  const isActive = (href: string) => {
    if (href === '#') return false;
    if (href === '/chef-dashboard') return pathname === '/chef-dashboard';
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  useEffect(() => {
    if (isOnBookingsScreen(pathname)) {
      const userId = localStorage.getItem('userId') || 'chef';
      markSidebarIdsSeen(`seenChefBookings_${userId}`, pendingBookingIdsRef.current);
      setNewBookingsCount(0);
    }
  }, [pathname]);

  useEffect(() => {
    const chefId = localStorage.getItem('chefId');
    const userId = localStorage.getItem('userId');

    const loadProfile = async () => {
      if (chefId) {
        try {
          const profile = await fetchChefById(chefId);
          if (profile && profile.name) {
            setChefName(profile.name);
          }
        } catch (error) {
          console.error("Failed to fetch chef profile:", error);
        }
      }
    };

    const fetchBookingsCount = async () => {
      if (userId) {
        try {
          const bookings = await fetchChefBookingsByOwner(userId);
          const pendingIds = bookings
            .filter(b => b.status === 'Pending' && b.id)
            .map(b => String(b.id));
          pendingBookingIdsRef.current = pendingIds;
          const count = getUnseenSidebarCount(
            `seenChefBookings_${userId}`,
            pendingIds,
            isOnBookingsScreen(pathnameRef.current)
          );
          setNewBookingsCount(count);
        } catch (err) {
          console.warn("Failed to fetch new bookings count:", err);
        }
      }
    };

    loadProfile();
    fetchBookingsCount();

    const interval = setInterval(fetchBookingsCount, 30000);

    setHeaderPath('/chef-dashboard');
    return () => {
      setHeaderTitle(null);
      setHeaderPath(null);
      clearInterval(interval);
    };
  }, [setHeaderTitle, setHeaderPath]);

  return (
    <div className="flex min-h-screen w-full bg-muted/40">
      {/* Sidebar */}
      <aside className="hidden border-r bg-background md:block w-[220px] lg:w-[280px] sticky top-[64px] h-[calc(100vh-64px)] overflow-y-auto">
        <div className="flex h-full max-h-screen flex-col gap-2">
          <div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="">Chef Dashboard</span>
            </Link>
          </div>
          <div className="flex-1">
            <nav className="grid items-start gap-1 px-2 text-sm font-medium lg:px-4 mt-4">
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
                    {item.label === 'Bookings' && newBookingsCount > 0 && (
                      <Badge className={`ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-black text-[10px] ${
                        active ? 'bg-white text-orange-600' : 'bg-primary text-primary-foreground'
                      }`}>
                        {newBookingsCount}
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </nav>
            <Separator className="my-4" />
            <nav className="grid items-start gap-1 px-2 text-sm font-medium lg:px-4">
              {accountItems.map((item) => {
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
        </div>
      </aside>

      <div className="flex flex-col flex-1">
        {/* Mobile Header with Hamburger */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="shrink-0"
              >
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col w-[280px] p-0">
              <div className="flex h-14 items-center border-b px-6">
                <Link href="/" className="flex items-center gap-2 font-semibold">
                  <span>Chef Dashboard</span>
                </Link>
              </div>
              <div className="flex-1 overflow-auto py-2">
                <nav className="grid gap-1 px-4 text-sm font-medium">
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
                        {item.label === 'Bookings' && newBookingsCount > 0 && (
                          <Badge className={`ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-black text-[10px] ${
                            active ? 'bg-white text-orange-600' : 'bg-primary text-primary-foreground'
                          }`}>
                            {newBookingsCount}
                          </Badge>
                        )}
                      </Link>
                    );
                  })}
                </nav>
                <Separator className="my-4" />
                <nav className="grid gap-1 px-4 text-sm font-medium">
                  {accountItems.map((item) => {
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
            </SheetContent>
          </Sheet>
          <div className="flex-1">
            <h1 className="text-lg font-semibold md:hidden">Chef Hub</h1>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
