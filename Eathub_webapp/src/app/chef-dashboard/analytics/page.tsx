'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { ChefChart } from '@/components/dashboard/chef/ChefChart';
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
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { Cell, Pie, PieChart } from 'recharts';
import { fetchChefBookings, fetchChefBookingsByOwner, fetchChefServices } from '@/services/api';
import type { ChefBooking } from '@/lib/types';
import { ANALYTICS_COLORS } from '@/lib/restaurant-analytics';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function AnalyticsPage() {
  const [bookings, setBookings] = useState<ChefBooking[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const chefId = typeof window !== 'undefined' ? localStorage.getItem('chefId') : null;
    const userId = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;

    const bookingsPromise = chefId
      ? fetchChefBookings(chefId).catch(() => [])
      : userId
        ? fetchChefBookingsByOwner(userId).catch(() => [])
        : Promise.resolve([]);

    const servicesPromise = chefId
      ? fetchChefServices(chefId).catch(() => [])
      : Promise.resolve([]);

    Promise.all([bookingsPromise, servicesPromise])
      .then(([bData, sData]) => {
        setBookings(Array.isArray(bData) ? bData : []);
        setServices(Array.isArray(sData) ? sData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const bookingTrends = useMemo(() => {
    const now = new Date();
    const months: { key: string; name: string; bookings: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        name: MONTH_NAMES[d.getMonth()],
        bookings: 0,
      });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    for (const b of bookings) {
      const rawDate = b.eventDate || b.createdAt;
      if (!rawDate) continue;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) continue;
      const entry = map.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (entry) entry.bookings += 1;
    }
    return months;
  }, [bookings]);

  const servicePopularity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bookings) {
      if ((b.status || '').toLowerCase() === 'cancelled') continue;
      const name = b.serviceName || 'General Hire';
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    if (counts.size === 0) {
      for (const s of services) {
        if (s.name && !counts.has(s.name)) {
          counts.set(s.name, 0);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([name, value], idx) => ({
        key: `service-${idx}`,
        name,
        bookings: value,
        value,
        fill: ANALYTICS_COLORS[idx % ANALYTICS_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [bookings, services]);

  const chartConfig = useMemo<ChartConfig>(() => {
    const config: ChartConfig = {
      bookings: { label: 'Bookings' },
    };
    for (const svc of servicePopularity) {
      config[svc.key] = { label: svc.name, color: svc.fill };
    }
    return config;
  }, [servicePopularity]);

  const hasPieData = servicePopularity.some((s) => s.bookings > 0);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Analytics</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Booking Trends</CardTitle>
            <CardDescription>Last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <ChefChart data={bookingTrends} dataKey="bookings" type="bar" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Service Popularity</CardTitle>
            <CardDescription>A breakdown of your most popular services.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="mx-auto flex h-[250px] items-center justify-center text-sm text-muted-foreground">
                Loading chart...
              </div>
            ) : !hasPieData ? (
              <div className="mx-auto flex h-[250px] items-center justify-center text-sm text-muted-foreground">
                No confirmed service bookings yet.
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="mx-auto aspect-square h-[250px]">
                <PieChart>
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent hideLabel />}
                  />
                  <Pie
                    data={servicePopularity.filter((s) => s.bookings > 0)}
                    dataKey="bookings"
                    nameKey="name"
                    innerRadius={60}
                    strokeWidth={5}
                  >
                    {servicePopularity.filter((s) => s.bookings > 0).map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Services by Bookings</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead className="text-right">Bookings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground py-6">
                      Loading services...
                    </TableCell>
                  </TableRow>
                ) : servicePopularity.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground py-6">
                      No chef bookings yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  servicePopularity.map((service) => (
                    <TableRow key={service.name}>
                      <TableCell className="font-medium">{service.name}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline">{service.value}</Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
