'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { RestaurantChart } from '@/components/dashboard/restaurant/RestaurantChart';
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
import { Pie, PieChart, Cell } from 'recharts';
import { fetchItemsByRestaurant, fetchOrdersByRestaurant } from '@/services/api';
import type { OrderResponse } from '@/lib/types';
import { computeRestaurantAnalytics } from '@/lib/restaurant-analytics';

export default function AnalyticsPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restaurantId =
      typeof window !== 'undefined' ? localStorage.getItem('restaurantId') : null;

    if (!restaurantId) {
      setLoading(false);
      return;
    }

    Promise.all([
      fetchOrdersByRestaurant(restaurantId).catch(() => [] as OrderResponse[]),
      fetchItemsByRestaurant(restaurantId).catch(() => []),
    ])
      .then(([ordersData, menuData]) => {
        setOrders(Array.isArray(ordersData) ? ordersData : []);
        setMenuItems(Array.isArray(menuData) ? menuData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const salesAnalytics = useMemo(
    () => computeRestaurantAnalytics(orders, menuItems, [], '7d'),
    [orders, menuItems]
  );

  const analytics = useMemo(
    () => computeRestaurantAnalytics(orders, menuItems, [], 'all'),
    [orders, menuItems]
  );

  const chartConfig = useMemo<ChartConfig>(() => {
    const config: ChartConfig = {
      revenue: {
        label: 'Revenue',
      },
    };
    for (const slice of analytics.topDishesPie) {
      config[slice.key] = {
        label: slice.name,
        color: slice.fill,
      };
    }
    return config;
  }, [analytics.topDishesPie]);

  const topDishesData = analytics.topDishesPie;
  const displayedTrends = analytics.orderTrends.slice(0, 5);

  return (
    <div className="space-y-6 w-full min-w-0">
      <h1 className="text-2xl sm:text-3xl font-bold">Analytics</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>Sales Performance</CardTitle>
            <CardDescription>Last 7 days</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <RestaurantChart data={salesAnalytics.salesPerformance} />
          </CardContent>
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>Top Dishes by Revenue</CardTitle>
            <CardDescription>A breakdown of your most popular items.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="mx-auto flex h-[220px] sm:h-[250px] items-center justify-center text-sm text-muted-foreground">
                Loading chart...
              </div>
            ) : topDishesData.length === 0 ? (
              <div className="mx-auto flex h-[220px] sm:h-[250px] items-center justify-center text-sm text-muted-foreground text-center px-2">
                No dish sales recorded yet.
              </div>
            ) : (
              <ChartContainer
                config={chartConfig}
                className="mx-auto aspect-square h-[220px] sm:h-[250px] w-full max-w-[250px]"
              >
                <PieChart>
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent hideLabel />}
                  />
                  <Pie
                    data={topDishesData}
                    dataKey="revenue"
                    nameKey="name"
                    innerRadius={60}
                    strokeWidth={5}
                  >
                    {topDishesData.map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>Top Selling Dishes</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dish</TableHead>
                  <TableHead>Orders</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground py-6">
                      Loading dishes...
                    </TableCell>
                  </TableRow>
                ) : analytics.topSellingDishes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground py-6">
                      No dish orders yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  analytics.topSellingDishes.slice(0, 5).map((dish) => (
                    <TableRow key={dish.name}>
                      <TableCell className="font-medium">{dish.name}</TableCell>
                      <TableCell>{dish.orders}</TableCell>
                      <TableCell className="text-right">
                        ${dish.revenue.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>Order Trends & Peak Times</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {displayedTrends.map((trend) => (
              <div
                key={trend.day}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5"
              >
                <span className="font-medium text-sm sm:text-base">{trend.day}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm text-muted-foreground">
                    Peak Time: {trend.peakTime}
                  </span>
                  <Badge
                    className="shrink-0 whitespace-nowrap"
                    variant={
                      trend.volume === 'High'
                        ? 'default'
                        : trend.volume === 'Medium'
                        ? 'secondary'
                        : 'outline'
                    }
                  >
                    {trend.volume} Volume
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
