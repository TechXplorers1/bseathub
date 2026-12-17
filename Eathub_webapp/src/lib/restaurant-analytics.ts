import type { OrderResponse, ReviewResponse } from '@/lib/types';

export type AnalyticsRange = '7d' | '30d' | 'all';

export interface SalesPoint {
  name: string;
  fullDate: string;
  total: number;
  orders: number;
}

export interface DishPerformance {
  name: string;
  orders: number;
  units: number;
  revenue: number;
  status?: string;
  isSpecial?: boolean;
}

export interface DishPieSlice {
  key: string;
  name: string;
  revenue: number;
  sharePct: number;
  fill: string;
}

export interface DayTrend {
  day: string;
  orders: number;
  peakTime: string;
  volume: 'High' | 'Medium' | 'Low';
}

export interface StatusBreakdownItem {
  label: string;
  count: number;
  pct: number;
  colorClass: string;
}

export interface RestaurantAnalyticsSummary {
  totalRevenue: number;
  deliveredRevenue: number;
  totalOrders: number;
  activeOrdersCount: number;
  deliveredCount: number;
  inProgressCount: number;
  cancelledCount: number;
  paidCount: number;
  completionRate: number;
  averageOrderValue: number;
  uniqueCustomers: number;
  repeatCustomers: number;
  avgRating: number;
  reviewCount: number;
  menuTotal: number;
  menuAvailable: number;
  menuSpecials: number;
}

export const ANALYTICS_COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--secondary-foreground))',
  'hsl(var(--accent))',
  'hsl(var(--muted-foreground))',
  '#6366f1',
  '#94a3b8',
];

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const parseOrderDate = (value?: string): Date | null => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toLocalDayKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatHour12 = (hour24: number): string => {
  const normalized = ((hour24 % 24) + 24) % 24;
  const suffix = normalized >= 12 ? 'PM' : 'AM';
  const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${hour12} ${suffix}`;
};

export function filterOrdersByRange(
  orders: OrderResponse[],
  range: AnalyticsRange,
  now: Date = new Date()
): OrderResponse[] {
  if (range === 'all') return orders;
  const days = range === '7d' ? 7 : 30;
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));

  return orders.filter((order) => {
    const dt = parseOrderDate(order.orderPlacedAt);
    return dt !== null && dt >= cutoff;
  });
}

export function computeRestaurantAnalytics(
  allOrders: OrderResponse[],
  menuItems: any[],
  reviews: ReviewResponse[],
  range: AnalyticsRange,
  now: Date = new Date()
) {
  const filteredOrders = filterOrdersByRange(allOrders, range, now);
  const nonCancelledOrders = filteredOrders.filter(
    (o) => o.currentStatusId !== 'Cancelled'
  );

  // 1. Summary KPIs
  const totalRevenue = nonCancelledOrders.reduce(
    (sum, o) => sum + (o.totalAmount || 0),
    0
  );
  const deliveredOrders = filteredOrders.filter(
    (o) => o.currentStatusId === 'Delivered'
  );
  const deliveredRevenue = deliveredOrders.reduce(
    (sum, o) => sum + (o.totalAmount || 0),
    0
  );
  const cancelledCount = filteredOrders.filter(
    (o) => o.currentStatusId === 'Cancelled'
  ).length;
  const inProgressCount =
    filteredOrders.length - deliveredOrders.length - cancelledCount;
  const paidCount = nonCancelledOrders.filter(
    (o) => (o.paymentStatus || '').toLowerCase() === 'paid'
  ).length;

  const customerOrderCounts = new Map<string, number>();
  for (const order of nonCancelledOrders) {
    const customerKey = order.customerId || order.customerName;
    if (!customerKey) continue;
    customerOrderCounts.set(
      customerKey,
      (customerOrderCounts.get(customerKey) ?? 0) + 1
    );
  }
  const uniqueCustomers = customerOrderCounts.size;
  const repeatCustomers = Array.from(customerOrderCounts.values()).filter(
    (count) => count >= 2
  ).length;

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
      : 0;

  const menuAvailable = menuItems.filter(
    (m) => m.status !== 'Out of Stock'
  ).length;
  const menuSpecials = menuItems.filter((m) => Boolean(m.isSpecial)).length;

  const summary: RestaurantAnalyticsSummary = {
    totalRevenue,
    deliveredRevenue,
    totalOrders: filteredOrders.length,
    activeOrdersCount: nonCancelledOrders.length,
    deliveredCount: deliveredOrders.length,
    inProgressCount,
    cancelledCount,
    paidCount,
    completionRate:
      filteredOrders.length > 0
        ? Math.round((deliveredOrders.length / filteredOrders.length) * 100)
        : 0,
    averageOrderValue:
      nonCancelledOrders.length > 0
        ? totalRevenue / nonCancelledOrders.length
        : 0,
    uniqueCustomers,
    repeatCustomers,
    avgRating,
    reviewCount: reviews.length,
    menuTotal: menuItems.length,
    menuAvailable,
    menuSpecials,
  };

  // 2. Sales Performance series
  const salesPerformance = buildSalesSeries(nonCancelledOrders, range, now);

  // 3. Top Selling Dishes & Pie Slices
  const topSellingDishes = buildTopDishes(nonCancelledOrders, menuItems);
  const topDishesPie = buildDishPieData(topSellingDishes);

  // 4. Order Trends & Peak Times by weekday
  const orderTrends = buildOrderTrends(nonCancelledOrders);

  // 5. Fulfillment Status Breakdown
  const totalCountForPct = filteredOrders.length || 1;
  const statusBreakdown: StatusBreakdownItem[] = [
    {
      label: 'Delivered',
      count: deliveredOrders.length,
      pct: filteredOrders.length
        ? Math.round((deliveredOrders.length / totalCountForPct) * 100)
        : 0,
      colorClass: 'bg-emerald-500',
    },
    {
      label: 'In Progress',
      count: inProgressCount,
      pct: filteredOrders.length
        ? Math.round((inProgressCount / totalCountForPct) * 100)
        : 0,
      colorClass: 'bg-amber-500',
    },
    {
      label: 'Cancelled',
      count: cancelledCount,
      pct: filteredOrders.length
        ? Math.round((cancelledCount / totalCountForPct) * 100)
        : 0,
      colorClass: 'bg-rose-500',
    },
  ];

  return {
    summary,
    salesPerformance,
    topSellingDishes,
    topDishesPie,
    orderTrends,
    statusBreakdown,
  };
}

function buildSalesSeries(
  orders: OrderResponse[],
  range: AnalyticsRange,
  now: Date
): SalesPoint[] {
  if (range === 'all') {
    const validDates = orders
      .map((o) => parseOrderDate(o.orderPlacedAt))
      .filter((d): d is Date => d !== null);

    if (validDates.length === 0) {
      return buildDailySeries(orders, 7, now);
    }

    const earliest = new Date(
      Math.min(...validDates.map((d) => d.getTime()))
    );
    const diffDays = Math.ceil(
      (now.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays <= 30) {
      return buildDailySeries(orders, Math.max(7, diffDays + 1), now);
    }

    const byMonth = new Map<
      string,
      { name: string; fullDate: string; total: number; orders: number }
    >();
    for (const order of orders) {
      const dt = parseOrderDate(order.orderPlacedAt);
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const existing = byMonth.get(key) ?? {
        name: dt.toLocaleDateString([], { month: 'short', year: '2-digit' }),
        fullDate: dt.toLocaleDateString([], { month: 'long', year: 'numeric' }),
        total: 0,
        orders: 0,
      };
      existing.total += order.totalAmount || 0;
      existing.orders += 1;
      byMonth.set(key, existing);
    }

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, entry]) => ({
        ...entry,
        total: Number(entry.total.toFixed(2)),
      }));
  }

  return buildDailySeries(orders, range === '7d' ? 7 : 30, now);
}

function buildDailySeries(
  orders: OrderResponse[],
  dayCount: number,
  now: Date
): SalesPoint[] {
  const byDay = new Map<string, { total: number; orders: number }>();

  for (const order of orders) {
    const dt = parseOrderDate(order.orderPlacedAt);
    if (!dt) continue;
    const key = toLocalDayKey(dt);
    const entry = byDay.get(key) ?? { total: 0, orders: 0 };
    entry.total += order.totalAmount || 0;
    entry.orders += 1;
    byDay.set(key, entry);
  }

  const points: SalesPoint[] = [];
  for (let i = dayCount - 1; i >= 0; i--) {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);

    const key = toLocalDayKey(date);
    const bucket = byDay.get(key) ?? { total: 0, orders: 0 };
    const name =
      dayCount <= 7
        ? SHORT_WEEKDAYS[date.getDay()]
        : date.toLocaleDateString([], { month: 'short', day: 'numeric' });

    points.push({
      name,
      fullDate: date.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      total: Number(bucket.total.toFixed(2)),
      orders: bucket.orders,
    });
  }

  return points;
}

function buildTopDishes(
  orders: OrderResponse[],
  menuItems: any[]
): DishPerformance[] {
  const menuById = new Map<string, any>();
  const menuByName = new Map<string, any>();

  for (const item of menuItems) {
    if (item?.id) menuById.set(item.id, item);
    if (item?.name) menuByName.set(item.name.trim().toLowerCase(), item);
  }

  const dishStats = new Map<
    string,
    {
      name: string;
      orderIds: Set<string>;
      units: number;
      revenue: number;
      status?: string;
      isSpecial?: boolean;
    }
  >();

  for (const order of orders) {
    for (const item of order.items ?? []) {
      const displayName = (item.itemName || 'Unnamed Item').trim();
      const matchedMenu =
        (item.itemRefId && menuById.get(item.itemRefId)) ||
        menuByName.get(displayName.toLowerCase());
      const key = matchedMenu?.id || displayName.toLowerCase();

      const existing = dishStats.get(key) ?? {
        name: matchedMenu?.name || displayName,
        orderIds: new Set<string>(),
        units: 0,
        revenue: 0,
        status: matchedMenu?.status,
        isSpecial: Boolean(matchedMenu?.isSpecial),
      };

      const qty = item.quantity || 1;
      const lineRevenue =
        item.totalPrice != null
          ? item.totalPrice
          : (item.unitPrice || 0) * qty;

      existing.orderIds.add(order.id);
      existing.units += qty;
      existing.revenue += lineRevenue;
      dishStats.set(key, existing);
    }
  }

  return Array.from(dishStats.values())
    .map((entry) => ({
      name: entry.name,
      orders: entry.orderIds.size,
      units: entry.units,
      revenue: Number(entry.revenue.toFixed(2)),
      status: entry.status,
      isSpecial: entry.isSpecial,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units);
}

function buildDishPieData(topDishes: DishPerformance[]): DishPieSlice[] {
  if (topDishes.length === 0) return [];
  const totalDishRevenue = topDishes.reduce((s, d) => s + d.revenue, 0);
  if (totalDishRevenue <= 0) return [];

  const primary = topDishes.slice(0, 5);
  const rest = topDishes.slice(5);
  const slices = [...primary];

  if (rest.length > 0) {
    const otherRevenue = rest.reduce((s, d) => s + d.revenue, 0);
    slices.push({
      name: 'Other Dishes',
      orders: rest.reduce((s, d) => s + d.orders, 0),
      units: rest.reduce((s, d) => s + d.units, 0),
      revenue: Number(otherRevenue.toFixed(2)),
    });
  }

  return slices.map((dish, idx) => ({
    key: `dish_${idx}`,
    name: dish.name,
    revenue: dish.revenue,
    sharePct: Math.round((dish.revenue / totalDishRevenue) * 100),
    fill: ANALYTICS_COLORS[idx % ANALYTICS_COLORS.length],
  }));
}

function buildOrderTrends(orders: OrderResponse[]): DayTrend[] {
  const buckets = WEEKDAYS.map((day) => ({
    day,
    orders: 0,
    hourly: new Array<number>(24).fill(0),
  }));

  for (const order of orders) {
    const dt = parseOrderDate(order.orderPlacedAt);
    if (!dt) continue;
    const bucket = buckets[dt.getDay()];
    bucket.orders += 1;
    bucket.hourly[dt.getHours()] += 1;
  }

  const maxDayOrders = Math.max(...buckets.map((b) => b.orders), 0);

  return buckets
    .map((bucket) => {
      if (bucket.orders === 0) {
        return {
          day: bucket.day,
          orders: 0,
          peakTime: 'N/A',
          volume: 'Low' as const,
        };
      }

      // Best 2-hour window
      let bestStartHour = 0;
      let bestWindowOrders = -1;
      for (let h = 0; h < 24; h++) {
        const windowOrders = bucket.hourly[h] + bucket.hourly[(h + 1) % 24];
        if (windowOrders > bestWindowOrders) {
          bestWindowOrders = windowOrders;
          bestStartHour = h;
        }
      }

      let volume: DayTrend['volume'] = 'Low';
      if (maxDayOrders >= 3 && bucket.orders >= maxDayOrders * 0.7) {
        volume = 'High';
      } else if (bucket.orders >= Math.max(2, maxDayOrders * 0.35)) {
        volume = 'Medium';
      }

      return {
        day: bucket.day,
        orders: bucket.orders,
        peakTime: `${formatHour12(bestStartHour)} - ${formatHour12(
          bestStartHour + 2
        )}`,
        volume,
      };
    })
    .sort((a, b) => b.orders - a.orders);
}
