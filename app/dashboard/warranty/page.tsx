"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Clock, Filter, Loader2, MoreHorizontal, Plus, RefreshCw, Search, Truck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabaseClient";
import { toast } from "sonner";

type Product = {
  id: string;
  ten_sp: string | null;
};

type WarrantyTicket = {
  id: string;
  donhang_id: string | null;
  sanpham_id: string | null;
  imei_seri: string | null;
  tinh_trang_loi: string | null;
  chi_phi: number | null;
  trang_thai_bh: string | null;
  created_at: string | null;
  ngay_hen_tra?: string | null;
  ten_khach_hang?: string | null;
  so_dien_thoai?: string | null;
  ten_san_pham?: string | null;
  ghi_chu?: string | null;
};

type CurrentUser = {
  id: string;
  name: string;
  role: string;
  email: string;
};

type ManagerNotification = {
  id: string;
  module: string;
  title: string;
  message: string;
  status: "unread" | "read";
  reference_id: string | null;
  created_at: string | null;
};

const statusOptions = ["Mới tiếp nhận", "Đang sửa chữa", "Chờ khách lấy", "Đã trả máy"];
const appointmentOptions = [
  { value: "5", label: "5 ngày" },
  { value: "7", label: "7 ngày" },
  { value: "10", label: "10 ngày" },
];

const getStoredCurrentUser = (): CurrentUser | null => {
  if (typeof window === "undefined") return null;

  try {
    const storedUser = localStorage.getItem("currentUser");
    return storedUser ? (JSON.parse(storedUser) as CurrentUser) : null;
  } catch {
    return null;
  }
};

const addDays = (date: Date, days: number) => {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
};

const toDateInputValue = (date: Date) => date.toISOString().slice(0, 10);

const formatCurrency = (value: number | null | undefined) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return "Chưa cập nhật";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

const getStatusBadgeClass = (status: string) => {
  if (status === "Mới tiếp nhận") return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700";
  if (status === "Đang sửa chữa") return "bg-amber-100 text-amber-700 border-amber-200";
  if (status === "Chờ khách lấy") return "bg-sky-100 text-sky-700 border-sky-200";
  if (status === "Đã trả máy") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
};

const getStatusIcon = (status: string) => {
  if (status === "Mới tiếp nhận") return <Wrench className="mr-1 inline h-3 w-3" />;
  if (status === "Đang sửa chữa") return <Truck className="mr-1 inline h-3 w-3" />;
  if (status === "Chờ khách lấy") return <Clock className="mr-1 inline h-3 w-3" />;
  if (status === "Đã trả máy") return <CheckCircle2 className="mr-1 inline h-3 w-3" />;
  return null;
};

const getTicketCode = (ticket: WarrantyTicket) => `BH-${ticket.id.slice(0, 8).toUpperCase()}`;

export default function WarrantyPage() {
  const [tickets, setTickets] = useState<WarrantyTicket[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [managerNotifications, setManagerNotifications] = useState<ManagerNotification[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [costFilters, setCostFilters] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [draft, setDraft] = useState({
    ten_khach_hang: "",
    so_dien_thoai: "",
    sanpham_id: "",
    ten_san_pham: "",
    imei_seri: "",
    tinh_trang_loi: "",
    appointment_days: "7",
    chi_phi: "0",
    ghi_chu: "",
  });

  const isManager = currentUser?.role === "quan_ly";

  const resetDraft = () => {
    setDraft({
      ten_khach_hang: "",
      so_dien_thoai: "",
      sanpham_id: "",
      ten_san_pham: "",
      imei_seri: "",
      tinh_trang_loi: "",
      appointment_days: "7",
      chi_phi: "0",
      ghi_chu: "",
    });
  };

  const fetchWarrantyData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setIsRefreshing(true);

    try {
      const [ticketsResult, productsResult] = await Promise.all([
        supabase.from("bao_hanh").select("*").order("created_at", { ascending: false }),
        supabase.from("san_pham").select("id, ten_sp").order("ten_sp", { ascending: true }),
      ]);

      if (ticketsResult.error) throw ticketsResult.error;
      if (productsResult.error) throw productsResult.error;

      setTickets((ticketsResult.data ?? []) as WarrantyTicket[]);
      setProducts((productsResult.data ?? []) as Product[]);

      const { data: notificationData, error: notificationError } = await supabase
        .from("thong_bao_quan_ly")
        .select("*")
        .eq("module", "bao_hanh")
        .eq("status", "unread")
        .order("created_at", { ascending: false });

      if (notificationError) {
        console.warn("Không thể tải thông báo quản lý. Kiểm tra bảng thong_bao_quan_ly trong Supabase.", notificationError);
        setManagerNotifications([]);
      } else {
        setManagerNotifications((notificationData ?? []) as ManagerNotification[]);
      }
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải dữ liệu bảo hành từ Supabase.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setCurrentUser(getStoredCurrentUser());
      void fetchWarrantyData();
    });
  }, [fetchWarrantyData]);

  const toggleStatus = (status: string) => setStatusFilters((current) => current.includes(status) ? current.filter((item) => item !== status) : [...current, status]);
  const toggleCost = (cost: string) => setCostFilters((current) => current.includes(cost) ? current.filter((item) => item !== cost) : [...current, cost]);

  const filteredTickets = useMemo(() => {
    const keyword = searchTerm.toLowerCase();

    return tickets.filter((ticket) => {
      const status = ticket.trang_thai_bh || "Mới tiếp nhận";
      const cost = ticket.chi_phi ?? 0;
      const productName = ticket.ten_san_pham || products.find((product) => product.id === ticket.sanpham_id)?.ten_sp || "";
      const matchSearch =
        getTicketCode(ticket).toLowerCase().includes(keyword) ||
        (ticket.ten_khach_hang ?? "").toLowerCase().includes(keyword) ||
        (ticket.so_dien_thoai ?? "").includes(searchTerm) ||
        (ticket.imei_seri ?? "").toLowerCase().includes(keyword) ||
        productName.toLowerCase().includes(keyword);

      const matchStatus = statusFilters.length === 0 || statusFilters.includes(status);
      const matchCost = costFilters.length === 0 ||
        (costFilters.includes("Miễn phí") && cost === 0) ||
        (costFilters.includes("Có phí") && cost > 0);

      return matchSearch && matchStatus && matchCost;
    });
  }, [costFilters, products, searchTerm, statusFilters, tickets]);

  const createManagerNotification = async (ticket: WarrantyTicket) => {
    const { error } = await supabase.from("thong_bao_quan_ly").insert({
      module: "bao_hanh",
      title: "Phiếu bảo hành mới",
      message: `${currentUser?.name || "Nhân viên"} vừa tiếp nhận bảo hành ${getTicketCode(ticket)} cho ${ticket.ten_khach_hang || "khách hàng"}.`,
      status: "unread",
      reference_id: ticket.id,
      created_by: currentUser?.id ?? null,
      created_by_name: currentUser?.name ?? null,
    } as never);

    if (error) {
      console.warn("Không thể tạo thông báo quản lý.", error);
      return;
    }

    setManagerNotifications((current) => [
      {
        id: ticket.id,
        module: "bao_hanh",
        title: "Phiếu bảo hành mới",
        message: `${currentUser?.name || "Nhân viên"} vừa tiếp nhận bảo hành ${getTicketCode(ticket)} cho ${ticket.ten_khach_hang || "khách hàng"}.`,
        status: "unread",
        reference_id: ticket.id,
        created_at: new Date().toISOString(),
      },
      ...current,
    ]);
  };

  const handleCreateTicket = async () => {
    if (!draft.ten_khach_hang.trim() || !draft.so_dien_thoai.trim()) {
      toast.error("Vui lòng nhập tên khách hàng và số điện thoại.");
      return;
    }

    const selectedProduct = products.find((product) => product.id === draft.sanpham_id);
    const productName = selectedProduct?.ten_sp || draft.ten_san_pham.trim();
    if (!productName) {
      toast.error("Vui lòng chọn hoặc nhập tên sản phẩm.");
      return;
    }

    if (!draft.imei_seri.trim() || !draft.tinh_trang_loi.trim()) {
      toast.error("Vui lòng nhập IMEI/Serial và tình trạng lỗi.");
      return;
    }

    const appointmentDays = Number(draft.appointment_days);
    const expectedReturnDate = toDateInputValue(addDays(new Date(), Number.isFinite(appointmentDays) ? appointmentDays : 7));
    const cost = Number(draft.chi_phi.replace(/[^\d]/g, "")) || 0;

    setIsCreating(true);
    try {
      const { data, error } = await supabase
        .from("bao_hanh")
        .insert({
          donhang_id: null,
          sanpham_id: selectedProduct?.id ?? null,
          imei_seri: draft.imei_seri.trim(),
          tinh_trang_loi: draft.tinh_trang_loi.trim(),
          chi_phi: cost,
          trang_thai_bh: "Mới tiếp nhận",
          ngay_hen_tra: expectedReturnDate,
          ten_khach_hang: draft.ten_khach_hang.trim(),
          so_dien_thoai: draft.so_dien_thoai.trim(),
          ten_san_pham: productName,
          ghi_chu: draft.ghi_chu.trim() || null,
          created_by: currentUser?.id ?? null,
          created_by_name: currentUser?.name ?? null,
        } as never)
        .select("*")
        .single();

      if (error) throw error;

      const nextTicket = data as WarrantyTicket;
      setTickets((current) => [nextTicket, ...current]);
      await createManagerNotification(nextTicket);
      toast.success("Đã tạo phiếu tiếp nhận bảo hành.", {
        description: `Hẹn trả khách sau ${draft.appointment_days} ngày: ${formatDate(expectedReturnDate)}.`,
      });
      resetDraft();
      setOpenCreateDialog(false);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tạo phiếu bảo hành trên Supabase. Kiểm tra các cột bổ sung trong file SQL.");
    } finally {
      setIsCreating(false);
    }
  };

  const updateTicketStatus = async (ticket: WarrantyTicket, nextStatus: string) => {
    setUpdatingTicketId(ticket.id);
    try {
      const { data, error } = await supabase
        .from("bao_hanh")
        .update({ trang_thai_bh: nextStatus } as never)
        .eq("id", ticket.id)
        .select("*")
        .single();

      if (error) throw error;

      setTickets((current) => current.map((item) => item.id === ticket.id ? (data as WarrantyTicket) : item));
      toast.success(`Đã chuyển phiếu ${getTicketCode(ticket)} sang "${nextStatus}".`);
    } catch (error) {
      console.error(error);
      toast.error("Không thể cập nhật trạng thái bảo hành.");
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const markNotificationRead = async (notification: ManagerNotification) => {
    try {
      const { error } = await supabase
        .from("thong_bao_quan_ly")
        .update({ status: "read", read_at: new Date().toISOString() } as never)
        .eq("id", notification.id);

      if (error) throw error;

      setManagerNotifications((current) => current.filter((item) => item.id !== notification.id));
      toast.success("Đã đánh dấu thông báo đã xử lý.");
    } catch (error) {
      console.error(error);
      toast.error("Không thể cập nhật thông báo.");
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Bảo hành & Sửa chữa</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Quản lý quy trình nhận máy, chuyển trạm bảo hành và trả khách từ Supabase.</p>
          {!isLoading && <p className="mt-1 text-xs text-slate-400">Đã tải {tickets.length} phiếu bảo hành</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2 bg-white dark:bg-slate-900" onClick={() => fetchWarrantyData({ silent: true })} disabled={isRefreshing}>
            {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Làm mới
          </Button>
          <Dialog open={openCreateDialog} onOpenChange={setOpenCreateDialog}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700">
                <Plus className="h-4 w-4" /> Tạo phiếu tiếp nhận
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[620px]">
              <DialogHeader>
                <DialogTitle>Tiếp nhận Bảo hành / Sửa chữa</DialogTitle>
                <DialogDescription>Khởi tạo phiếu mới và gửi thông báo đến tài khoản quản lý.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Tên khách hàng</Label>
                    <Input value={draft.ten_khach_hang} onChange={(event) => setDraft((current) => ({ ...current, ten_khach_hang: event.target.value }))} placeholder="Nguyễn Văn A" />
                  </div>
                  <div className="space-y-2">
                    <Label>Số điện thoại</Label>
                    <Input value={draft.so_dien_thoai} onChange={(event) => setDraft((current) => ({ ...current, so_dien_thoai: event.target.value }))} placeholder="090..." />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Sản phẩm trong kho</Label>
                    <Select value={draft.sanpham_id || "manual"} onValueChange={(value) => setDraft((current) => ({ ...current, sanpham_id: value === "manual" ? "" : value }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Nhập sản phẩm ngoài danh mục</SelectItem>
                        {products.map((product) => <SelectItem key={product.id} value={product.id}>{product.ten_sp || product.id}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Tên sản phẩm</Label>
                    <Input
                      value={draft.sanpham_id ? products.find((product) => product.id === draft.sanpham_id)?.ten_sp ?? "" : draft.ten_san_pham}
                      onChange={(event) => setDraft((current) => ({ ...current, ten_san_pham: event.target.value }))}
                      placeholder="iPhone 15 Pro Max"
                      disabled={Boolean(draft.sanpham_id)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Số IMEI / Serial</Label>
                  <Input value={draft.imei_seri} onChange={(event) => setDraft((current) => ({ ...current, imei_seri: event.target.value }))} placeholder="3592..." />
                </div>
                <div className="space-y-2">
                  <Label>Mô tả tình trạng lỗi</Label>
                  <Textarea value={draft.tinh_trang_loi} onChange={(event) => setDraft((current) => ({ ...current, tinh_trang_loi: event.target.value }))} placeholder="Ví dụ: Máy bị sọc màn hình, liệt cảm ứng..." className="min-h-20" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Hẹn trả khách</Label>
                    <Select value={draft.appointment_days} onValueChange={(value) => setDraft((current) => ({ ...current, appointment_days: value }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {appointmentOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500">Dự kiến: {formatDate(toDateInputValue(addDays(new Date(), Number(draft.appointment_days))))}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Phí dự kiến</Label>
                    <Input value={draft.chi_phi} onChange={(event) => setDraft((current) => ({ ...current, chi_phi: event.target.value }))} placeholder="0" inputMode="numeric" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Ghi chú nội bộ</Label>
                  <Textarea value={draft.ghi_chu} onChange={(event) => setDraft((current) => ({ ...current, ghi_chu: event.target.value }))} placeholder="Phụ kiện kèm theo, tình trạng ngoại hình..." />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" disabled={isCreating}>Hủy</Button>
                </DialogClose>
                <Button className="bg-blue-600 text-white hover:bg-blue-700" onClick={handleCreateTicket} disabled={isCreating}>
                  {isCreating && <Loader2 className="h-4 w-4 animate-spin" />} In phiếu & Lưu
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isManager && managerNotifications.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 shadow-sm dark:border-amber-900 dark:bg-amber-950/30">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-100">
                <Bell className="h-4 w-4" /> Thông báo tiếp nhận bảo hành
              </h2>
              <p className="mt-1 text-sm text-amber-800/80 dark:text-amber-200/80">Phiếu mới do nhân viên tạo đang chờ quản lý xem.</p>
            </div>
            <Badge variant="outline" className="border-amber-300 bg-white text-amber-700 dark:bg-amber-950">{managerNotifications.length} thông báo</Badge>
          </div>
          <div className="space-y-3">
            {managerNotifications.map((notification) => (
              <div key={notification.id} className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-900 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{notification.title}</div>
                  <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">{notification.message}</div>
                  <div className="mt-1 text-xs text-slate-500">{formatDate(notification.created_at)}</div>
                </div>
                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => markNotificationRead(notification)}>
                  <CheckCircle2 className="h-4 w-4" /> Đã xem
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Tabs defaultValue="all" className="w-full">
        <div className="mb-4 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div className="flex w-full gap-2 md:w-auto">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Tìm mã phiếu, SĐT, IMEI..."
                className="bg-white pl-9 dark:bg-slate-900"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="relative flex items-center gap-2 bg-white dark:bg-slate-900">
                  <Filter className="h-4 w-4" /> Lọc
                  {(statusFilters.length > 0 || costFilters.length > 0) && (
                    <span className="absolute -right-1 -top-1 flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500"></span>
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Trạng thái xử lý</DropdownMenuLabel>
                {statusOptions.map((status) => (
                  <DropdownMenuCheckboxItem key={status} checked={statusFilters.includes(status)} onCheckedChange={() => toggleStatus(status)}>
                    {status}
                  </DropdownMenuCheckboxItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Chi phí</DropdownMenuLabel>
                <DropdownMenuCheckboxItem checked={costFilters.includes("Miễn phí")} onCheckedChange={() => toggleCost("Miễn phí")}>Miễn phí</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={costFilters.includes("Có phí")} onCheckedChange={() => toggleCost("Có phí")}>Có phí</DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <Table>
            <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
              <TableRow>
                <TableHead className="w-[120px] font-semibold text-slate-700 dark:text-slate-200">Mã phiếu</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Khách hàng</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Sản phẩm & IMEI</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Ghi chú lỗi</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Thời hạn trả</TableHead>
                <TableHead className="text-right font-semibold text-slate-700 dark:text-slate-200">Chi phí</TableHead>
                <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-200">Trạng thái</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải phiếu bảo hành...</span>
                  </TableCell>
                </TableRow>
              ) : filteredTickets.length > 0 ? (
                filteredTickets.map((ticket) => {
                  const status = ticket.trang_thai_bh || "Mới tiếp nhận";
                  const productName = ticket.ten_san_pham || products.find((product) => product.id === ticket.sanpham_id)?.ten_sp || "Chưa có sản phẩm";
                  const isUpdating = updatingTicketId === ticket.id;

                  return (
                    <TableRow key={ticket.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <TableCell className="font-bold text-slate-900 dark:text-slate-100">{getTicketCode(ticket)}</TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900 dark:text-slate-100">{ticket.ten_khach_hang || "Chưa có tên khách"}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{ticket.so_dien_thoai || "Chưa có SĐT"}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-800 dark:text-slate-200">{productName}</div>
                        <div className="font-mono text-xs text-slate-400">IMEI: {ticket.imei_seri || "Chưa cập nhật"}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-[240px] items-start gap-1">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />
                          <span className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{ticket.tinh_trang_loi || "Chưa ghi lỗi"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-slate-500 dark:text-slate-400">Nhận: {formatDate(ticket.created_at)}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                          <Clock className="h-3 w-3 text-amber-500" /> {formatDate(ticket.ngay_hen_tra)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium text-slate-900 dark:text-slate-100">{ticket.chi_phi ? formatCurrency(ticket.chi_phi) : "Miễn phí"}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={getStatusBadgeClass(status)}>
                          {getStatusIcon(status)}
                          {status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0" disabled={isUpdating}>
                              {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Cập nhật phiếu</DropdownMenuLabel>
                            {statusOptions.filter((item) => item !== status).map((nextStatus) => (
                              <DropdownMenuItem key={nextStatus} onClick={() => updateTicketStatus(ticket, nextStatus)}>
                                Chuyển sang {nextStatus}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-slate-500 dark:text-slate-400">
                    Không tìm thấy phiếu bảo hành nào khớp với &quot;{searchTerm}&quot;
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
