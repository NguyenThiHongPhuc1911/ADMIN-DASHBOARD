"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, DollarSign, Loader2, MessageSquare, RefreshCw, ShoppingBag, Users } from "lucide-react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDashboardCache } from "@/components/dashboard-cache-provider";
import { toast } from "sonner";

type Customer = {
  id: string;
  ten_hien_thi: string | null;
  email: string | null;
  so_dien_thoai: string | null;
};

type Order = {
  id: string;
  ma_don_hang: string | null;
  user_id: string | null;
  tong_tien: number | null;
  kenh_ban: string | null;
  trang_thai_don: string | null;
  trang_thai_tt: string | null;
  created_at: string | null;
  khach_hang: Customer | Customer[] | null;
};

type StatusVariant = "warning" | "info" | "success" | "destructive" | "secondary";

const channelColors = ["#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#64748b"];

const getCustomer = (order: Order) => {
  if (Array.isArray(order.khach_hang)) return order.khach_hang[0] ?? null;
  return order.khach_hang;
};

const getOrderCode = (order: Order) => order.ma_don_hang || `DH-${order.id.slice(0, 8).toUpperCase()}`;

const normalizeStatus = (status: string | null) => {
  if (!status) return "Chờ duyệt";
  const upperStatus = status.toUpperCase();
  if (upperStatus === "PENDING") return "Chờ duyệt";
  if (upperStatus === "APPROVED") return "Đã duyệt";
  if (upperStatus === "SHIPPING") return "Đang giao";
  if (upperStatus === "COMPLETED") return "Hoàn thành";
  if (upperStatus === "CANCELLED") return "Đã hủy";
  return status;
};

const getStatusVariant = (status: string): StatusVariant => {
  const normalized = status.toLowerCase();
  if (normalized.includes("chờ") || normalized.includes("pending")) return "warning";
  if (normalized.includes("duyệt") || normalized.includes("giao") || normalized.includes("approved") || normalized.includes("shipping")) return "info";
  if (normalized.includes("hoàn") || normalized.includes("complete") || normalized.includes("thành công")) return "success";
  if (normalized.includes("hủy") || normalized.includes("cancel")) return "destructive";
  return "secondary";
};

const getBadgeClassName = (variant: StatusVariant) => {
  if (variant === "warning") return "bg-amber-100 text-amber-700 border-amber-200";
  if (variant === "info") return "bg-sky-100 text-sky-700 border-sky-200";
  if (variant === "success") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (variant === "destructive") return "bg-rose-100 text-rose-700 border-rose-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
};

const formatCurrency = (value: number | null | undefined) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
};

const isSameDate = (dateA: Date, dateB: Date) => {
  return dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate();
};

const getLastSevenDays = () => {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return date;
  });
};

export default function DashboardPage() {
  const { getCachedData, refreshCacheKey, setCachedData, isHydrated } = useDashboardCache();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const hasRequestedInitialOrdersRef = useRef(false);

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setIsRefreshing(true);

    try {
      const nextOrders = await refreshCacheKey<Order>("orders");
      setOrders(nextOrders);
      setCachedData("orders", nextOrders);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải dữ liệu đơn hàng cho Dashboard.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [refreshCacheKey, setCachedData]);

  useEffect(() => {
    if (!isHydrated) return;

    queueMicrotask(() => {
      const cachedOrders = getCachedData<Order>("orders");
      if (cachedOrders) {
        setOrders(cachedOrders);
        setIsLoading(false);
      }

      if (!hasRequestedInitialOrdersRef.current) {
        hasRequestedInitialOrdersRef.current = true;
        void loadOrders({ silent: Boolean(cachedOrders) });
      }
    });
  }, [getCachedData, isHydrated, loadOrders]);

  const today = useMemo(() => new Date(), []);

  const summary = useMemo(() => {
    const todayOrders = orders.filter((order) => order.created_at && isSameDate(new Date(order.created_at), today));
    const totalRevenue = orders.reduce((sum, order) => sum + (order.tong_tien ?? 0), 0);
    const todayRevenue = todayOrders.reduce((sum, order) => sum + (order.tong_tien ?? 0), 0);
    const pendingCount = orders.filter((order) => getStatusVariant(normalizeStatus(order.trang_thai_don)) === "warning").length;

    return {
      totalRevenue,
      todayRevenue,
      todayOrders: todayOrders.length,
      pendingCount,
    };
  }, [orders, today]);

  const revenueData = useMemo(() => {
    return getLastSevenDays().map((date) => {
      const total = orders
        .filter((order) => order.created_at && isSameDate(new Date(order.created_at), date))
        .reduce((sum, order) => sum + (order.tong_tien ?? 0), 0);

      return {
        day: new Intl.DateTimeFormat("vi-VN", { weekday: "short" }).format(date),
        total,
      };
    });
  }, [orders]);

  const channelData = useMemo(() => {
    const totals = orders.reduce<Record<string, number>>((acc, order) => {
      const channel = order.kenh_ban || "App";
      acc[channel] = (acc[channel] ?? 0) + (order.tong_tien ?? 0);
      return acc;
    }, {});

    return Object.entries(totals).map(([name, value], index) => ({
      name,
      value,
      color: channelColors[index % channelColors.length],
    }));
  }, [orders]);

  const recentOrders = orders.slice(0, 5);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tổng quan doanh thu</h1>
          <p className="mt-1 text-sm text-slate-500">Báo cáo cập nhật tình hình kinh doanh thực tế của cửa hàng.</p>
          {!isLoading && <p className="mt-1 text-xs text-slate-400">Đã đồng bộ {orders.length} đơn hàng từ Supabase</p>}
        </div>
        <Button variant="outline" className="flex items-center gap-2 bg-white" onClick={() => loadOrders({ silent: true })} disabled={isRefreshing}>
          {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Làm mới
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/reports">
          <Card className="cursor-pointer border-slate-200 shadow-sm transition-all hover:border-blue-400 hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Tổng doanh thu</CardTitle>
              <DollarSign className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{formatCurrency(summary.totalRevenue)}</div>
              <p className="mt-1 text-xs font-medium text-emerald-600">Hôm nay: {formatCurrency(summary.todayRevenue)}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/orders">
          <Card className="cursor-pointer border-slate-200 shadow-sm transition-all hover:border-blue-400 hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Đơn hàng mới</CardTitle>
              <ShoppingBag className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{summary.todayOrders} đơn</div>
              <p className="mt-1 text-xs font-medium text-blue-600">{summary.pendingCount} đơn đang chờ duyệt</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/messages">
          <Card className="cursor-pointer border-slate-200 shadow-sm transition-all hover:border-blue-400 hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Tin nhắn đa kênh</CardTitle>
              <MessageSquare className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">Theo dõi</div>
              <p className="mt-1 text-xs font-medium text-amber-600">Mở hộp thư để xử lý hội thoại</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/schedule">
          <Card className="cursor-pointer border-slate-200 shadow-sm transition-all hover:border-blue-400 hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Nhân viên trong ca</CardTitle>
              <Users className="h-4 w-4 text-indigo-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">Lịch làm</div>
              <p className="mt-1 text-xs font-medium text-indigo-600">Xem phân ca hôm nay</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-7">
        <Card className="col-span-4 border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Doanh thu 7 ngày qua</CardTitle>
            <CardDescription>Đơn vị: VNĐ, tính theo bảng don_hang</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="mt-4 h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                  <XAxis dataKey="day" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${Number(value) / 1000000}M`} />
                  <Tooltip cursor={{ fill: "transparent" }} formatter={(value) => formatCurrency(Number(value))} />
                  <Bar dataKey="total" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3 border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Tỷ trọng doanh thu</CardTitle>
            <CardDescription>Theo kênh bán hàng</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-[300px] w-full items-center justify-center">
              {channelData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={channelData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                      {channelData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-sm text-slate-500">Chưa có doanh thu theo kênh bán.</div>
              )}
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-4">
              {channelData.map((item) => (
                <div key={item.name} className="flex items-center gap-1">
                  <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                  <span className="text-xs text-slate-600">{item.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="w-full border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Đơn hàng vừa cập nhật</CardTitle>
            <CardDescription>Danh sách các giao dịch phát sinh trên toàn hệ thống đa kênh.</CardDescription>
          </div>
          <Link href="/dashboard/orders" className="flex items-center gap-1 text-sm font-medium text-blue-600 transition-colors hover:text-blue-800">
            Xem tất cả đơn <ArrowUpRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader className="rounded-lg bg-slate-100/70">
              <TableRow>
                <TableHead className="w-[140px] font-semibold text-slate-700">Mã đơn</TableHead>
                <TableHead className="font-semibold text-slate-700">Khách hàng</TableHead>
                <TableHead className="font-semibold text-slate-700">Kênh bán</TableHead>
                <TableHead className="text-right font-semibold text-slate-700">Tổng tiền</TableHead>
                <TableHead className="text-center font-semibold text-slate-700">Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải đơn hàng từ Supabase...</span>
                  </TableCell>
                </TableRow>
              ) : recentOrders.length > 0 ? (
                recentOrders.map((order) => {
                  const customer = getCustomer(order);
                  const status = normalizeStatus(order.trang_thai_don);
                  const statusVariant = getStatusVariant(status);
                  return (
                    <TableRow key={order.id} className="transition-colors hover:bg-slate-50/80">
                      <TableCell className="font-bold text-slate-900">{getOrderCode(order)}</TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-800">{customer?.ten_hien_thi || "Khách hàng chưa đặt tên"}</div>
                        <div className="text-xs text-slate-400">{customer?.email || customer?.so_dien_thoai || "Chưa có liên hệ"}</div>
                      </TableCell>
                      <TableCell><span className="text-sm font-medium text-slate-600">{order.kenh_ban || "App"}</span></TableCell>
                      <TableCell className="text-right font-semibold text-slate-900">{formatCurrency(order.tong_tien)}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={getBadgeClassName(statusVariant)}>{status}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-slate-500">Chưa có đơn hàng nào trong Supabase.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
