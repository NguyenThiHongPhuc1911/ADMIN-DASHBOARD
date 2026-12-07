"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { useDashboardCache } from "@/components/dashboard-cache-provider";
import { supabase } from "@/lib/supabaseClient";
import { CheckCircle2, Eye, Filter, Loader2, MapPin, Phone, RefreshCw, Search, Truck, User, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

type Customer = {
  id: number;
  ten_hien_thi: string | null;
  so_dien_thoai: string | null;
  avatar_url: string | null;
  tong_chi_tieu: number | null;
  hang_thanhvien: string | null;
  updated_at: string | null;
};

type Order = {
  id: number;
  ma_don_hang: string | null;
  user_id: string | null;
  tong_tien: number | null;
  kenh_ban: string | null;
  trang_thai_don: string | null;
  trang_thai_tt: string | null;
  created_at: string | null;
  khach_hang: Customer | Customer[] | null;
};

type StatusVariant = "warning" | "info" | "success" | "destructive" | "default";

const statusOptions = ["Chờ duyệt", "Đã duyệt", "Đang giao", "Hoàn thành", "Đã hủy"];

const getCustomer = (order: Order) => {
  if (Array.isArray(order.khach_hang)) return order.khach_hang[0] ?? null;
  return order.khach_hang;
};

const getOrderCode = (order: Order) => order.ma_don_hang || `DH-${order.id}`;

const normalizeStatus = (status: string | null) => {
  if (!status) return "Chờ duyệt";
  return status;
};

const getStatusVariant = (status: string): StatusVariant => {
  const normalized = status.toLowerCase();
  if (normalized.includes("chờ") || normalized.includes("cho") || normalized.includes("pending")) return "warning";
  if (normalized.includes("duyệt") || normalized.includes("dang") || normalized.includes("đang") || normalized.includes("giao")) return "info";
  if (normalized.includes("hoàn") || normalized.includes("xong") || normalized.includes("complete")) return "success";
  if (normalized.includes("hủy") || normalized.includes("huy") || normalized.includes("cancel")) return "destructive";
  return "default";
};

const getBadgeClassName = (variant: StatusVariant) => {
  if (variant === "warning") return "bg-amber-100 text-amber-700 border-amber-200";
  if (variant === "info") return "bg-sky-100 text-sky-700 border-sky-200";
  if (variant === "success") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (variant === "destructive") return "bg-rose-100 text-rose-700 border-rose-200";
  return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700";
};

const formatCurrency = (value: number | null) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
};

const formatDateTime = (value: string | null) => {
  if (!value) return "Chưa có ngày tạo";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

function OrdersPageContent() {
  const searchParams = useSearchParams();
  const { getCachedData, isCacheFresh, refreshCacheKey, setCachedData, isHydrated } = useDashboardCache();
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [channelFilters, setChannelFilters] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const applyOrders = useCallback((nextOrders: Order[]) => {
    setOrders(nextOrders);
    setCachedData("orders", nextOrders);
  }, [setCachedData]);

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setIsRefreshing(true);
    setErrorMessage("");

    try {
      const nextOrders = await refreshCacheKey<Order>("orders");
      setOrders(nextOrders);
      if (nextOrders.length === 0) {
        setErrorMessage("Kết nối Supabase thành công nhưng hiện chưa có đơn hàng nào trong bảng don_hang.");
      }
    } catch (error) {
      console.error(error);
      setErrorMessage("Không thể tải danh sách đơn hàng từ Supabase.");
      toast.error("Không thể tải danh sách đơn hàng.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [refreshCacheKey]);

  useEffect(() => {
    if (!isHydrated) return;

    queueMicrotask(() => {
      const cachedOrders = getCachedData<Order>("orders");
      if (cachedOrders) {
        setOrders(cachedOrders);
        setIsLoading(false);
      }

      if (cachedOrders && isCacheFresh("orders")) return;
      void fetchOrders({ silent: Boolean(cachedOrders) });
    });
  }, [fetchOrders, getCachedData, isCacheFresh, isHydrated]);

  const channels = useMemo(
    () => Array.from(new Set(orders.map((order) => order.kenh_ban || "App").filter(Boolean))),
    [orders]
  );

  const toggleStatus = (status: string) => setStatusFilters((current) => current.includes(status) ? current.filter((item) => item !== status) : [...current, status]);
  const toggleChannel = (channel: string) => setChannelFilters((current) => current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]);
  const selectedCustomerId = searchParams.get("customer");

  const filteredOrders = orders.filter((order) => {
    const customer = getCustomer(order);
    const orderCode = getOrderCode(order).toLowerCase();
    const customerName = (customer?.ten_hien_thi ?? "").toLowerCase();
    const phone = customer?.so_dien_thoai ?? "";
    const channel = order.kenh_ban || "App";
    const status = normalizeStatus(order.trang_thai_don);
    const keyword = searchTerm.toLowerCase();

    const matchSearch = orderCode.includes(keyword) || customerName.includes(keyword) || phone.includes(searchTerm);
    const matchStatus = statusFilters.length === 0 || statusFilters.includes(status);
    const matchChannel = channelFilters.length === 0 || channelFilters.includes(channel);
    const matchCustomer = !selectedCustomerId || order.user_id === selectedCustomerId || String(customer?.id ?? "") === selectedCustomerId;

    return matchCustomer && matchSearch && matchStatus && matchChannel;
  });

  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerId) return null;
    return orders.map(getCustomer).find((customer) => String(customer?.id ?? "") === selectedCustomerId) ?? null;
  }, [orders, selectedCustomerId]);

  const pendingCount = orders.filter((order) => getStatusVariant(normalizeStatus(order.trang_thai_don)) === "warning").length;

  const updateOrderStatus = async (order: Order, nextStatus: string) => {
    const previousOrders = orders;
    const orderCode = getOrderCode(order);

    setUpdatingOrderId(order.id);
    const nextOrders = orders.map((item) => item.id === order.id ? { ...item, trang_thai_don: nextStatus } : item);
    applyOrders(nextOrders);

    try {
      const { error } = await supabase
        .from("don_hang")
        .update({ trang_thai_don: nextStatus } as never)
        .eq("id", order.id);

      if (error) throw error;

      toast.success(nextStatus === "Đã duyệt" ? "Đã duyệt đơn hàng thành công!" : "Đã cập nhật trạng thái đơn hàng.", {
        description: `Đơn hàng ${orderCode} đã đồng bộ trạng thái "${nextStatus}" lên Supabase.`,
      });
      void fetchOrders({ silent: true });
    } catch (error) {
      console.error(error);
      applyOrders(previousOrders);
      toast.error("Không thể đồng bộ trạng thái đơn hàng lên Supabase.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Quản lý Đơn hàng</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Kiểm tra, xét duyệt và đồng bộ trạng thái đơn hàng từ Supabase.</p>
          {!isLoading && (
            <p className="text-xs text-slate-400 mt-1">
              {selectedCustomerId
                ? `Đang xem lịch sử mua của ${selectedCustomer?.ten_hien_thi || `KH-${selectedCustomerId.slice(0, 8)}`}: ${filteredOrders.length} đơn hàng`
                : `Đã tải ${orders.length} đơn hàng, ${pendingCount} đơn chờ duyệt`}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {selectedCustomerId && (
            <Button asChild variant="outline" className="bg-white dark:bg-slate-900">
              <Link href="/dashboard/orders">Xem tất cả đơn</Link>
            </Button>
          )}
          <Button
            variant="outline"
            className="flex items-center gap-2 bg-white dark:bg-slate-900"
            onClick={() => fetchOrders({ silent: true })}
            disabled={isRefreshing}
          >
            {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Làm mới
          </Button>
        </div>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex w-full gap-2 md:w-auto">
            <div className="relative w-full md:w-72">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Tìm mã đơn, SĐT khách..."
                className="pl-9 bg-white dark:bg-slate-900"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="relative flex items-center gap-2 bg-white dark:bg-slate-900">
                  <Filter className="h-4 w-4" /> Bộ lọc
                  {(statusFilters.length > 0 || channelFilters.length > 0) && (
                    <span className="absolute -right-1 -top-1 flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500"></span>
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Trạng thái</DropdownMenuLabel>
                {statusOptions.map((status) => (
                  <DropdownMenuCheckboxItem key={status} checked={statusFilters.includes(status)} onCheckedChange={() => toggleStatus(status)}>
                    {status}
                  </DropdownMenuCheckboxItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Kênh bán hàng</DropdownMenuLabel>
                {channels.length > 0 ? channels.map((channel) => (
                  <DropdownMenuCheckboxItem key={channel} checked={channelFilters.includes(channel)} onCheckedChange={() => toggleChannel(channel)}>
                    {channel}
                  </DropdownMenuCheckboxItem>
                )) : (
                  <div className="px-2 py-1.5 text-sm text-slate-500">Chưa có kênh bán</div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <Table>
            <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
              <TableRow>
                <TableHead className="w-[120px] font-semibold text-slate-700 dark:text-slate-200">Mã đơn</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Khách hàng</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Nguồn</TableHead>
                <TableHead className="text-right font-semibold text-slate-700 dark:text-slate-200">Tổng tiền</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Ngày tạo</TableHead>
                <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-200">Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải đơn hàng từ Supabase...</span>
                  </TableCell>
                </TableRow>
              ) : filteredOrders.length > 0 ? (
                filteredOrders.map((order) => {
                  const customer = getCustomer(order);
                  const status = normalizeStatus(order.trang_thai_don);
                  const statusVariant = getStatusVariant(status);
                  const orderCode = getOrderCode(order);
                  const channel = order.kenh_ban || "App";
                  const isUpdating = updatingOrderId === order.id;

                  return (
                    <TableRow key={order.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <TableCell className="font-bold text-slate-900 dark:text-slate-100">{orderCode}</TableCell>
                      <TableCell>
                        <Link href="/dashboard/lists" className="font-semibold text-blue-600 transition-colors hover:text-blue-800 hover:underline">
                          {customer?.ten_hien_thi || "Khách hàng chưa đặt tên"}
                        </Link>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{customer?.so_dien_thoai || "Chưa có SĐT"}</div>
                      </TableCell>
                      <TableCell><span className="text-sm text-slate-600 dark:text-slate-300">{channel}</span></TableCell>
                      <TableCell className="text-right font-bold text-slate-700 dark:text-slate-200">{formatCurrency(order.tong_tien)}</TableCell>
                      <TableCell className="text-sm text-slate-500 dark:text-slate-400">{formatDateTime(order.created_at)}</TableCell>
                      <TableCell className="text-center">
                        <Badge className={getBadgeClassName(statusVariant)} variant="outline">{status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Sheet>
                          <SheetTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-blue-600 hover:bg-blue-50 hover:text-blue-800">
                              <Eye className="mr-1 h-4 w-4" /> Xem
                            </Button>
                          </SheetTrigger>
                          <SheetContent className="w-[400px] overflow-y-auto p-6 sm:w-[540px] sm:p-8">
                            <SheetHeader className="mb-6 border-b pb-5">
                              <SheetTitle className="flex items-center gap-2 text-xl">
                                Đơn hàng {orderCode}
                                <Badge variant="outline" className={getBadgeClassName(statusVariant)}>{status}</Badge>
                              </SheetTitle>
                              <SheetDescription className="mt-1 text-sm">Tạo lúc: {formatDateTime(order.created_at)} từ kênh {channel}</SheetDescription>
                            </SheetHeader>

                            <div className="space-y-8">
                              <div>
                                <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                                  <User className="h-4 w-4" /> Thông tin người nhận
                                </h3>
                                <div className="space-y-3 rounded-lg border bg-slate-50 p-5 text-sm shadow-sm dark:bg-slate-800/50">
                                  <p><span className="text-slate-500 dark:text-slate-400">Họ tên:</span> <span className="ml-1 font-medium text-slate-900 dark:text-slate-100">{customer?.ten_hien_thi || "Chưa có tên khách hàng"}</span></p>
                                  <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" /> <span className="font-medium text-slate-900 dark:text-slate-100">{customer?.so_dien_thoai || "Chưa có SĐT"}</span></p>
                                  <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400" /> <span className="leading-relaxed text-slate-700 dark:text-slate-200">Chưa có địa chỉ giao hàng trong bảng don_hang.</span></p>
                                </div>
                              </div>

                              <div>
                                <h3 className="mb-3 font-semibold text-slate-900 dark:text-slate-100">Tổng quan thanh toán</h3>
                                <div className="overflow-hidden rounded-lg border shadow-sm">
                                  <Table>
                                    <TableBody>
                                      <TableRow>
                                        <TableCell className="pl-4 font-medium text-sm">Trạng thái thanh toán</TableCell>
                                        <TableCell className="text-right pr-4">{order.trang_thai_tt || "Chưa cập nhật"}</TableCell>
                                      </TableRow>
                                      <TableRow className="bg-slate-50/80 font-bold dark:bg-slate-800/50">
                                        <TableCell className="py-4 pl-4">Tổng thanh toán</TableCell>
                                        <TableCell className="pr-4 text-right text-base text-rose-600">{formatCurrency(order.tong_tien)}</TableCell>
                                      </TableRow>
                                    </TableBody>
                                  </Table>
                                </div>
                              </div>
                            </div>

                            <SheetFooter className="mt-10 flex items-center border-t pt-5 sm:justify-between">
                              <SheetClose asChild>
                                <Button variant="outline" className="px-6">Đóng</Button>
                              </SheetClose>
                              {statusVariant === "warning" && (
                                <div className="flex gap-3">
                                  <Button variant="destructive" className="flex items-center gap-1.5 px-4" onClick={() => updateOrderStatus(order, "Đã hủy")} disabled={isUpdating}>
                                    {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Hủy đơn
                                  </Button>
                                  <Button className="flex items-center gap-1.5 bg-emerald-600 px-6 text-white shadow-sm hover:bg-emerald-700" onClick={() => updateOrderStatus(order, "Đã duyệt")} disabled={isUpdating}>
                                    {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Duyệt đơn này
                                  </Button>
                                </div>
                              )}
                              {status === "Đang giao" && (
                                <Button className="flex items-center gap-1.5 bg-sky-600 px-6 text-white shadow-sm hover:bg-sky-700" disabled>
                                  <Truck className="h-4 w-4" /> Cập nhật hành trình
                                </Button>
                              )}
                            </SheetFooter>
                          </SheetContent>
                        </Sheet>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-slate-500 dark:text-slate-400">
                    {errorMessage || `Không tìm thấy đơn hàng nào khớp với "${searchTerm}"`}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Tabs>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải đơn hàng...</div>}>
      <OrdersPageContent />
    </Suspense>
  );
}
