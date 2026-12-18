'use client';

import { useEffect, useState } from 'react';
import { updateBookingStatus, updateOrderStatus } from '@/services/api';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { MoreHorizontal } from 'lucide-react';
import type { ChefBooking, PlatformOrder } from '@/lib/admin-data';
import { Input } from '../ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

export interface AdminProviderBooking extends PlatformOrder {
  sourceType?: 'Restaurant' | 'HomeFood';
  deliveryAddress?: string;
}

interface BookingsTableProps {
  bookings: ChefBooking[];
  restaurantBookings?: AdminProviderBooking[];
  homeFoodBookings?: AdminProviderBooking[];
}

type BookingTab = 'restaurant' | 'homefood' | 'chef';

export function BookingsTable({
  bookings: initialChefBookings,
  restaurantBookings: initialRestaurantBookings = [],
  homeFoodBookings: initialHomeFoodBookings = [],
}: BookingsTableProps) {
  const [activeTab, setActiveTab] = useState<BookingTab>('restaurant');
  const [chefBookings, setChefBookings] = useState<ChefBooking[]>(initialChefBookings);
  const [restaurantBookings, setRestaurantBookings] = useState<AdminProviderBooking[]>(initialRestaurantBookings);
  const [homeFoodBookings, setHomeFoodBookings] = useState<AdminProviderBooking[]>(initialHomeFoodBookings);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setChefBookings(initialChefBookings);
  }, [initialChefBookings]);

  useEffect(() => {
    setRestaurantBookings(initialRestaurantBookings);
  }, [initialRestaurantBookings]);

  useEffect(() => {
    setHomeFoodBookings(initialHomeFoodBookings);
  }, [initialHomeFoodBookings]);

  const handleChefStatusChange = async (bookingId: string, status: 'Confirmed' | 'Completed' | 'Cancelled') => {
    setChefBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status } : b)));
    try {
      await updateBookingStatus(bookingId, status);
    } catch (err) {
      console.error('Failed to update booking status from admin:', err);
    }
  };

  const handleOrderBookingStatusChange = async (
    orderId: string,
    status: PlatformOrder['status'],
    source: 'restaurant' | 'homefood'
  ) => {
    const updater = (prev: AdminProviderBooking[]) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o));

    if (source === 'restaurant') {
      setRestaurantBookings(updater);
    } else {
      setHomeFoodBookings(updater);
    }

    try {
      await updateOrderStatus(orderId, status);
    } catch (err) {
      console.error('Failed to update booking status from admin:', err);
    }
  };

  const q = searchTerm.trim().toLowerCase();

  const filteredRestaurants = restaurantBookings.filter(
    (b) =>
      !q ||
      b.customerName.toLowerCase().includes(q) ||
      b.partnerName.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)
  );

  const filteredHomeFoods = homeFoodBookings.filter(
    (b) =>
      !q ||
      b.customerName.toLowerCase().includes(q) ||
      b.partnerName.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)
  );

  const filteredChefs = chefBookings.filter(
    (b) =>
      !q ||
      b.customer.name.toLowerCase().includes(q) ||
      b.chef.name.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)
  );

  const renderProviderBookingsTable = (
    items: AdminProviderBooking[],
    source: 'restaurant' | 'homefood',
    partnerColumnLabel: string,
    emptyText: string
  ) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Booking ID</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>{partnerColumnLabel}</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Date</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
              {emptyText}
            </TableCell>
          </TableRow>
        ) : (
          items.map((booking) => (
            <TableRow key={booking.id}>
              <TableCell className="font-medium">{String(booking.id).slice(0, 8)}</TableCell>
              <TableCell>{booking.customerName}</TableCell>
              <TableCell>{booking.partnerName}</TableCell>
              <TableCell>${booking.amount.toFixed(2)}</TableCell>
              <TableCell>
                <Badge
                  variant={
                    booking.status === 'Delivered'
                      ? 'default'
                      : booking.status === 'Cancelled'
                        ? 'destructive'
                        : 'secondary'
                  }
                >
                  {booking.status}
                </Badge>
              </TableCell>
              <TableCell>{booking.date}</TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleOrderBookingStatusChange(booking.id, 'Confirmed', source)}>
                      Confirm
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleOrderBookingStatusChange(booking.id, 'Preparing', source)}>
                      Start Preparing
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleOrderBookingStatusChange(booking.id, 'Out for Delivery', source)}>
                      Out for Delivery
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleOrderBookingStatusChange(booking.id, 'Delivered', source)}>
                      Mark as Delivered
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleOrderBookingStatusChange(booking.id, 'Cancelled', source)}
                      className="text-destructive"
                    >
                      Cancel Booking
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Bookings</CardTitle>
        <CardDescription>
          View and manage Restaurant, Home Food, and Chef bookings by category.
        </CardDescription>
        <Input
          placeholder="Search by customer, partner, chef, or ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm mt-2"
        />
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as BookingTab)}>
          <TabsList className="mb-4">
            <TabsTrigger value="restaurant">
              Restaurants ({filteredRestaurants.length})
            </TabsTrigger>
            <TabsTrigger value="homefood">
              Home Foods ({filteredHomeFoods.length})
            </TabsTrigger>
            <TabsTrigger value="chef">
              Chefs ({filteredChefs.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="restaurant">
            {renderProviderBookingsTable(
              filteredRestaurants,
              'restaurant',
              'Restaurant',
              'No restaurant bookings found.'
            )}
          </TabsContent>

          <TabsContent value="homefood">
            {renderProviderBookingsTable(
              filteredHomeFoods,
              'homefood',
              'Home Food Kitchen',
              'No home food bookings found.'
            )}
          </TabsContent>

          <TabsContent value="chef">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Chef</TableHead>
                  <TableHead>Event Date</TableHead>
                  <TableHead>Guests</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredChefs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No chef bookings found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredChefs.map((booking) => (
                    <TableRow key={booking.id}>
                      <TableCell>
                        <div className="font-medium">{booking.customer.name}</div>
                        <div className="text-sm text-muted-foreground">{booking.customer.email}</div>
                      </TableCell>
                      <TableCell>{booking.chef.name}</TableCell>
                      <TableCell>{booking.eventDate}</TableCell>
                      <TableCell>{booking.guests}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            booking.status === 'Completed'
                              ? 'default'
                              : booking.status === 'Cancelled'
                                ? 'destructive'
                                : 'secondary'
                          }
                        >
                          {booking.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleChefStatusChange(booking.id, 'Confirmed')}>
                              Mark as Confirmed
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleChefStatusChange(booking.id, 'Completed')}>
                              Mark as Completed
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleChefStatusChange(booking.id, 'Cancelled')}
                              className="text-destructive"
                            >
                              Cancel Booking
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
