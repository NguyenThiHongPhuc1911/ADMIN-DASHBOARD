"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabaseClient";
import { Bell, CalendarDays, CheckCircle2, Download, Loader2, Mail, MoreHorizontal, Phone, Plus, RefreshCw, Search, Star, XCircle } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

type Customer = {
  id: string;
  ten_hien_thi: string | null;
  so_dien_thoai: string | null;
  avatar_url: string | null;
  tong_chi_tieu: number | null;
  hang_thanhvien: string | null;
  email: string | null;
  updated_at: string | null;
};

type Employee = {
  id: string;
  ma_nv: string | null;
  ten_nv: string | null;
  so_dien_thoai: string | null;
  phong_ban: string | null;
  trang_thai_lam_viec: string | null;
  updated_at: string | null;
  dia_chi: string | null;
  avatar_url: string | null;
  email: string | null;
};

type Order = {
  id: number;
  user_id: string | null;
  tong_tien: number | null;
};

type CustomerStats = {
  totalOrders: number;
  totalSpent: number;
};

type CustomerUpdatePayload = {
  ten_hien_thi: string;
  email: string | null;
  so_dien_thoai: string | null;
  hang_thanhvien: string;
  updated_at: string;
};

type PendingCustomerUpdate = {
  id: string;
  customer_id: string;
  requested_by: string | null;
  requested_by_name: string | null;
  status: "pending" | "approved" | "expired" | "rejected";
  original_data: Partial<Customer> | null;
  requested_data: CustomerUpdatePayload;
  expires_at: string;
  created_at: string | null;
  khach_hang?: Customer | Customer[] | null;
};

type CurrentUser = {
  id: string;
  name: string;
  role: string;
  email: string;
};

const departmentLabels: Record<string, string> = {
  thu_ngan: "Thu ngân",
  nvbh: "NVBH",
  kho: "Kho",
  quan_ly: "Quản lý",
  ban_le: "NVBH",
  ky_thuat: "Kho",
  kho_bai: "Kho",
  cham_soc_khach_hang: "NVBH",
};

const statusLabels: Record<string, string> = {
  dang_lam_viec: "Đang làm việc",
  nghi_phep: "Nghỉ phép",
  da_nghi_viec: "Đã nghỉ việc",
};

const rankOptions = ["Đồng", "Bạc", "Vàng", "Kim cương", "Thành viên mới", "Thành viên", "VIP Bạc", "VIP Vàng"];
const departmentOptions = [
  ["thu_ngan", "Thu ngân"],
  ["nvbh", "NVBH"],
  ["kho", "Kho"],
  ["quan_ly", "Quản lý"],
];
const statusOptions = Object.entries(statusLabels);

const getInitials = (name: string | null | undefined) => {
  const normalized = (name || "?").trim();
  if (!normalized) return "?";
  const words = normalized.split(/\s+/);
  return (words.at(-1)?.[0] || normalized[0]).toUpperCase();
};

const formatCurrency = (value: number | null | undefined) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
};

const normalizeText = (value: string | null | undefined) => (value ?? "").toLowerCase();

const getDepartmentLabel = (value: string | null) => {
  if (!value) return "Chưa phân phòng ban";
  return departmentLabels[value] ?? value;
};

const getStatusLabel = (value: string | null) => {
  if (!value) return "Chưa cập nhật";
  return statusLabels[value] ?? value;
};

const getPendingUpdateCustomer = (request: PendingCustomerUpdate) => {
  if (Array.isArray(request.khach_hang)) return request.khach_hang[0] ?? null;
  return request.khach_hang ?? null;
};

const isPendingUpdateActive = (request: PendingCustomerUpdate) => {
  return request.status === "pending" && new Date(request.expires_at).getTime() > Date.now();
};

const downloadCsv = (filename: string, rows: string[][]) => {
  const csv = rows
    .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const getStoredCurrentUser = (): CurrentUser | null => {
  if (typeof window === "undefined") return null;

  try {
    const storedUser = localStorage.getItem("currentUser");
    return storedUser ? (JSON.parse(storedUser) as CurrentUser) : null;
  } catch {
    return null;
  }
};

function AddEmployeeDialog({ onCreated }: { onCreated: (employee: Employee) => void }) {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState({
    ma_nv: "",
    ten_nv: "",
    email: "",
    so_dien_thoai: "",
    phong_ban: "nvbh",
    trang_thai_lam_viec: "dang_lam_viec",
    dia_chi: "",
  });

  const handleCreate = async () => {
    if (!draft.ma_nv.trim() || !draft.ten_nv.trim()) {
      toast.error("Vui lòng nhập mã nhân viên và họ tên.");
      return;
    }

    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from("nhan_vien")
        .insert({
          ma_nv: draft.ma_nv.trim(),
          ten_nv: draft.ten_nv.trim(),
          email: draft.email.trim() || null,
          so_dien_thoai: draft.so_dien_thoai.trim() || null,
          phong_ban: draft.phong_ban,
          trang_thai_lam_viec: draft.trang_thai_lam_viec,
          dia_chi: draft.dia_chi.trim() || null,
        } as never)
        .select("*")
        .single();

      if (error) throw error;

      onCreated(data as Employee);
      toast.success("Đã tạo hồ sơ nhân viên mới.");
      setOpen(false);
      setDraft({
        ma_nv: "",
        ten_nv: "",
        email: "",
        so_dien_thoai: "",
        phong_ban: "nvbh",
        trang_thai_lam_viec: "dang_lam_viec",
        dia_chi: "",
      });
    } catch (error) {
      console.error(error);
      toast.error("Không thể tạo hồ sơ nhân viên trên Supabase.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700">
          <Plus className="h-4 w-4" /> Thêm hồ sơ
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Thêm nhân viên mới</DialogTitle>
          <DialogDescription>Tạo hồ sơ nhân sự mới trong bảng nhan_vien.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Mã nhân viên</Label>
              <Input value={draft.ma_nv} onChange={(event) => setDraft((current) => ({ ...current, ma_nv: event.target.value }))} placeholder="NV005" />
            </div>
            <div className="space-y-2">
              <Label>Họ và tên</Label>
              <Input value={draft.ten_nv} onChange={(event) => setDraft((current) => ({ ...current, ten_nv: event.target.value }))} placeholder="Nguyễn Văn A" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Email đăng nhập</Label>
            <Input value={draft.email} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} placeholder="nhanvien@gmail.com" type="email" />
          </div>
          <div className="space-y-2">
            <Label>Số điện thoại</Label>
            <Input value={draft.so_dien_thoai} onChange={(event) => setDraft((current) => ({ ...current, so_dien_thoai: event.target.value }))} placeholder="09..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Phòng ban</Label>
              <Select value={draft.phong_ban} onValueChange={(value) => setDraft((current) => ({ ...current, phong_ban: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {departmentOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Trạng thái</Label>
              <Select value={draft.trang_thai_lam_viec} onValueChange={(value) => setDraft((current) => ({ ...current, trang_thai_lam_viec: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {statusOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Địa chỉ</Label>
            <Input value={draft.dia_chi} onChange={(event) => setDraft((current) => ({ ...current, dia_chi: event.target.value }))} placeholder="Địa chỉ liên hệ" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isSaving}>Hủy bỏ</Button>
          <Button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={handleCreate} disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />} Tạo hồ sơ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CustomerActions({
  customer,
  stats,
  currentUser,
  onPendingCreated,
  onUpdated,
}: {
  customer: Customer;
  stats: CustomerStats;
  currentUser: CurrentUser | null;
  onPendingCreated: (request: PendingCustomerUpdate) => void;
  onUpdated: (customer: Customer) => void;
}) {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState({
    ten_hien_thi: customer.ten_hien_thi ?? "",
    email: customer.email ?? "",
    so_dien_thoai: customer.so_dien_thoai ?? "",
    hang_thanhvien: customer.hang_thanhvien ?? "Đồng",
  });

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      setDraft({
        ten_hien_thi: customer.ten_hien_thi ?? "",
        email: customer.email ?? "",
        so_dien_thoai: customer.so_dien_thoai ?? "",
        hang_thanhvien: customer.hang_thanhvien ?? "Đồng",
      });
    });
  }, [customer, open]);

  const handleSave = async () => {
    if (!draft.ten_hien_thi.trim()) {
      toast.error("Vui lòng nhập tên khách hàng.");
      return;
    }

    const requestedData: CustomerUpdatePayload = {
      ten_hien_thi: draft.ten_hien_thi.trim(),
      email: draft.email.trim() || null,
      so_dien_thoai: draft.so_dien_thoai.trim() || null,
      hang_thanhvien: draft.hang_thanhvien,
      updated_at: new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      if (currentUser?.role !== "quan_ly") {
        if (!currentUser?.id) {
          toast.error("Không tìm thấy tài khoản nhân viên hiện tại.");
          return;
        }

        const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase
          .from("yeu_cau_sua_khach_hang")
          .insert({
            customer_id: customer.id,
            requested_by: currentUser.id,
            requested_by_name: currentUser.name,
            status: "pending",
            original_data: {
              ten_hien_thi: customer.ten_hien_thi,
              email: customer.email,
              so_dien_thoai: customer.so_dien_thoai,
              hang_thanhvien: customer.hang_thanhvien,
            },
            requested_data: requestedData,
            expires_at: expiresAt,
          } as never)
          .select("*, khach_hang(*)")
          .single();

        if (error) throw error;

        onPendingCreated(data as PendingCustomerUpdate);
        toast.success("Đã gửi yêu cầu sửa khách hàng cho quản lý xác nhận.", {
          description: "Yêu cầu có hiệu lực trong 12 giờ và chưa ghi vào Supabase khách hàng.",
        });
        setOpen(false);
        return;
      }

      const { data, error } = await supabase
        .from("khach_hang")
        .update(requestedData as never)
        .eq("id", customer.id)
        .select("*")
        .single();

      if (error) throw error;

      onUpdated(data as Customer);
      toast.success("Đã cập nhật thông tin khách hàng.");
      setOpen(false);
    } catch (error) {
      console.error(error);
      toast.error("Không thể cập nhật khách hàng trên Supabase.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/dashboard/orders?customer=${customer.id}`} className="w-full cursor-pointer text-blue-600">Xem lịch sử mua hàng</Link>
          </DropdownMenuItem>
          <DialogTrigger asChild>
            <DropdownMenuItem className="cursor-pointer">Chỉnh sửa thông tin</DropdownMenuItem>
          </DialogTrigger>
        </DropdownMenuContent>
      </DropdownMenu>

      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa khách hàng</DialogTitle>
          <DialogDescription>
            {currentUser?.role === "quan_ly"
              ? "Quản lý lưu thay đổi trực tiếp vào Supabase."
              : "Nhân viên gửi yêu cầu cho quản lý xác nhận trong 12 giờ trước khi lưu vào Supabase."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label>Họ và tên</Label>
            <Input value={draft.ten_hien_thi} onChange={(event) => setDraft((current) => ({ ...current, ten_hien_thi: event.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={draft.email} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} type="email" />
          </div>
          <div className="space-y-2">
            <Label>Số điện thoại</Label>
            <Input value={draft.so_dien_thoai} onChange={(event) => setDraft((current) => ({ ...current, so_dien_thoai: event.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Hạng thành viên</Label>
            <Select value={draft.hang_thanhvien} onValueChange={(value) => setDraft((current) => ({ ...current, hang_thanhvien: value }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {rankOptions.map((rank) => <SelectItem key={rank} value={rank}>{rank}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/50">
            <div className="flex justify-between"><span className="text-slate-500">Số đơn</span><span className="font-medium">{stats.totalOrders}</span></div>
            <div className="mt-2 flex justify-between"><span className="text-slate-500">Tổng chi tiêu</span><span className="font-bold text-blue-700">{formatCurrency(stats.totalSpent)}</span></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isSaving}>Hủy</Button>
          <Button className="bg-blue-600 text-white hover:bg-blue-700" onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu thay đổi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EmployeeActions({
  employee,
  currentUser,
  canManageEmployees,
  onUpdated,
}: {
  employee: Employee;
  currentUser: CurrentUser | null;
  canManageEmployees: boolean;
  onUpdated: (employee: Employee) => void;
}) {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [managerPassword, setManagerPassword] = useState("");
  const [draft, setDraft] = useState({
    ma_nv: employee.ma_nv ?? "",
    ten_nv: employee.ten_nv ?? "",
    email: employee.email ?? "",
    so_dien_thoai: employee.so_dien_thoai ?? "",
    phong_ban: employee.phong_ban ?? "nvbh",
    trang_thai_lam_viec: employee.trang_thai_lam_viec ?? "dang_lam_viec",
    dia_chi: employee.dia_chi ?? "",
  });

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      setManagerPassword("");
      setDraft({
        ma_nv: employee.ma_nv ?? "",
        ten_nv: employee.ten_nv ?? "",
        email: employee.email ?? "",
        so_dien_thoai: employee.so_dien_thoai ?? "",
        phong_ban: employee.phong_ban ?? "nvbh",
        trang_thai_lam_viec: employee.trang_thai_lam_viec ?? "dang_lam_viec",
        dia_chi: employee.dia_chi ?? "",
      });
    });
  }, [employee, open]);

  const handleSave = async () => {
    if (!canManageEmployees) {
      toast.error("Chỉ tài khoản quản lý mới được sửa hồ sơ nhân viên.");
      return;
    }
    if (!currentUser?.email) {
      toast.error("Không tìm thấy email tài khoản quản lý hiện tại.");
      return;
    }
    if (!managerPassword.trim()) {
      toast.error("Vui lòng nhập mật khẩu tài khoản quản lý để xác nhận.");
      return;
    }
    if (!draft.ma_nv.trim() || !draft.ten_nv.trim()) {
      toast.error("Vui lòng nhập mã nhân viên và họ tên.");
      return;
    }

    setIsSaving(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: managerPassword,
      });

      if (authError) {
        toast.error("Mật khẩu quản lý không đúng, chưa lưu thay đổi.");
        return;
      }

      const { data, error } = await supabase
        .from("nhan_vien")
        .update({
          ma_nv: draft.ma_nv.trim(),
          ten_nv: draft.ten_nv.trim(),
          email: draft.email.trim() || null,
          so_dien_thoai: draft.so_dien_thoai.trim() || null,
          phong_ban: draft.phong_ban,
          trang_thai_lam_viec: draft.trang_thai_lam_viec,
          dia_chi: draft.dia_chi.trim() || null,
          updated_at: new Date().toISOString(),
        } as never)
        .eq("id", employee.id)
        .select("*")
        .single();

      if (error) throw error;

      onUpdated(data as Employee);
      toast.success("Đã lưu cập nhật hồ sơ nhân viên.");
      setManagerPassword("");
      setOpen(false);
    } catch (error) {
      console.error(error);
      toast.error("Không thể cập nhật hồ sơ nhân viên trên Supabase.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DialogTrigger asChild>
            <DropdownMenuItem className="cursor-pointer">{canManageEmployees ? "Xem / Sửa hồ sơ" : "Xem hồ sơ"}</DropdownMenuItem>
            </DialogTrigger>
          {(canManageEmployees || currentUser?.id === employee.id) && (
            <DropdownMenuItem asChild>
              <Link href={canManageEmployees ? "/dashboard/schedule" : `/dashboard/schedule?employee=${employee.id}`} className="w-full cursor-pointer text-blue-600">Xem lịch làm việc</Link>
            </DropdownMenuItem>
          )}
          </DropdownMenuContent>
      </DropdownMenu>

      <DialogContent className="overflow-hidden p-0 sm:max-w-[680px]">
        <Tabs defaultValue="view" className="w-full">
          <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/50 px-6 pb-4 pt-6 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <DialogTitle className="text-xl">Hồ sơ nhân sự</DialogTitle>
              <DialogDescription className="mt-1">Xem chi tiết hoặc cập nhật thông tin nhân viên.</DialogDescription>
            </div>
            <TabsList className="bg-slate-200/50">
              <TabsTrigger value="view">Thông tin</TabsTrigger>
              {canManageEmployees && <TabsTrigger value="edit">Chỉnh sửa</TabsTrigger>}
            </TabsList>
          </div>

          <TabsContent value="view" className="m-0 p-6">
            <div className="flex flex-col gap-6 md:flex-row">
              <div className="flex flex-col items-center gap-3 border-b border-slate-100 pb-4 md:w-1/3 md:border-b-0 md:border-r md:pb-0 md:pr-6">
                <Avatar className="h-24 w-24 border-4 border-slate-50 text-3xl shadow-sm">
                  {employee.avatar_url && <AvatarImage src={employee.avatar_url} alt={employee.ten_nv ?? "Nhân viên"} />}
                  <AvatarFallback className="bg-blue-100 font-bold text-blue-700">{getInitials(employee.ten_nv)}</AvatarFallback>
                </Avatar>
                <div className="text-center">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{employee.ten_nv || "Chưa có tên"}</h3>
                  <p className="mt-1 font-mono text-sm text-slate-500 dark:text-slate-400">{employee.ma_nv || employee.id}</p>
                </div>
                <Badge variant="outline" className={employee.trang_thai_lam_viec === "dang_lam_viec" ? "border-emerald-200 bg-emerald-100 text-emerald-700" : "border-amber-200 bg-amber-100 text-amber-700"}>
                  {getStatusLabel(employee.trang_thai_lam_viec)}
                </Badge>
              </div>

              <div className="space-y-5 md:w-2/3">
                <div>
                  <h4 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                    <span className="h-2 w-2 rounded-full bg-blue-500"></span> Công việc
                  </h4>
                  <div className="grid grid-cols-3 gap-y-3 text-sm">
                    <div className="text-slate-500 dark:text-slate-400">Phòng ban:</div><div className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{getDepartmentLabel(employee.phong_ban)}</div>
                    <div className="text-slate-500 dark:text-slate-400">Trạng thái:</div><div className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{getStatusLabel(employee.trang_thai_lam_viec)}</div>
                    <div className="text-slate-500 dark:text-slate-400">Cập nhật:</div><div className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{employee.updated_at ? new Date(employee.updated_at).toLocaleDateString("vi-VN") : "Chưa có"}</div>
                  </div>
                </div>
                <div>
                  <h4 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span> Liên hệ
                  </h4>
	                  <div className="grid grid-cols-3 gap-y-3 text-sm">
	                    <div className="text-slate-500 dark:text-slate-400">Email:</div><div className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{employee.email || "Chưa có"}</div>
	                    <div className="text-slate-500 dark:text-slate-400">Điện thoại:</div><div className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{employee.so_dien_thoai || "Chưa có"}</div>
	                    <div className="text-slate-500 dark:text-slate-400">Địa chỉ:</div><div className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{employee.dia_chi || "Chưa có"}</div>
	                  </div>
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={() => setOpen(false)}>Đóng hồ sơ</Button>
            </div>
          </TabsContent>

          {canManageEmployees && (
          <TabsContent value="edit" className="m-0 bg-slate-50/30 p-6 dark:bg-slate-950/30">
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Họ và tên</Label>
                  <Input value={draft.ten_nv} onChange={(event) => setDraft((current) => ({ ...current, ten_nv: event.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Mã nhân viên</Label>
                  <Input value={draft.ma_nv} onChange={(event) => setDraft((current) => ({ ...current, ma_nv: event.target.value }))} />
                </div>
              </div>

	              <div className="space-y-2">
	                <Label>Email</Label>
	                <Input value={draft.email} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} type="email" />
	              </div>

	              <div className="space-y-2">
	                <Label>Số điện thoại</Label>
	                <Input value={draft.so_dien_thoai} onChange={(event) => setDraft((current) => ({ ...current, so_dien_thoai: event.target.value }))} />
	              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Phòng ban</Label>
                  <Select value={draft.phong_ban} onValueChange={(value) => setDraft((current) => ({ ...current, phong_ban: value }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {departmentOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Trạng thái</Label>
                  <Select value={draft.trang_thai_lam_viec} onValueChange={(value) => setDraft((current) => ({ ...current, trang_thai_lam_viec: value }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Địa chỉ thường trú</Label>
                <Input value={draft.dia_chi} onChange={(event) => setDraft((current) => ({ ...current, dia_chi: event.target.value }))} />
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="space-y-2">
                  <Label>Mật khẩu tài khoản quản lý</Label>
                  <Input
                    value={managerPassword}
                    onChange={(event) => setManagerPassword(event.target.value)}
                    placeholder="Nhập mật khẩu để xác nhận lưu"
                    type="password"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={isSaving}>Hủy</Button>
              <Button className="bg-blue-600 text-white hover:bg-blue-700" onClick={handleSave} disabled={isSaving}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu thay đổi
              </Button>
            </div>
          </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export default function ListsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [pendingUpdates, setPendingUpdates] = useState<PendingCustomerUpdate[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [approvingRequestId, setApprovingRequestId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  const canManageEmployees = currentUser?.role === "quan_ly";

  const fetchLists = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setIsRefreshing(true);
    setErrorMessage("");

    try {
      const [customersResult, employeesResult, ordersResult] = await Promise.all([
        supabase.from("khach_hang").select("*").order("updated_at", { ascending: false }),
        supabase.from("nhan_vien").select("*").order("updated_at", { ascending: false }),
        supabase.from("don_hang").select("id, user_id, tong_tien"),
      ]);

      if (customersResult.error) throw customersResult.error;
      if (employeesResult.error) throw employeesResult.error;
      if (ordersResult.error) throw ordersResult.error;

      setCustomers((customersResult.data ?? []) as Customer[]);
      setEmployees((employeesResult.data ?? []) as Employee[]);
      setOrders((ordersResult.data ?? []) as Order[]);

      const { data: pendingUpdatesData, error: pendingUpdatesError } = await supabase
        .from("yeu_cau_sua_khach_hang")
        .select("*, khach_hang(*)")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (pendingUpdatesError) {
        console.warn("Không thể tải yêu cầu sửa khách hàng. Kiểm tra bảng yeu_cau_sua_khach_hang trong Supabase.", pendingUpdatesError);
        setPendingUpdates([]);
      } else {
        setPendingUpdates((pendingUpdatesData ?? []) as PendingCustomerUpdate[]);
      }
    } catch (error) {
      console.error(error);
      setErrorMessage("Không thể tải danh sách từ Supabase.");
      toast.error("Không thể tải danh sách khách hàng và nhân viên.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setCurrentUser(getStoredCurrentUser());
      void fetchLists();
    });
  }, [fetchLists]);

  const customerStats = useMemo(() => {
    return orders.reduce<Record<string, CustomerStats>>((acc, order) => {
      if (!order.user_id) return acc;
      acc[order.user_id] ??= { totalOrders: 0, totalSpent: 0 };
      acc[order.user_id].totalOrders += 1;
      acc[order.user_id].totalSpent += order.tong_tien ?? 0;
      return acc;
    }, {});
  }, [orders]);

  const filteredCustomers = customers.filter((customer) => {
    const query = searchTerm.toLowerCase();
    return (
	      normalizeText(customer.ten_hien_thi).includes(query) ||
	      normalizeText(customer.email).includes(query) ||
	      normalizeText(customer.so_dien_thoai).includes(query) ||
      normalizeText(customer.hang_thanhvien).includes(query) ||
      customer.id.toLowerCase().includes(query)
    );
  });

  const filteredEmployees = employees.filter((employee) => {
    const query = searchTerm.toLowerCase();
    return (
	      normalizeText(employee.ten_nv).includes(query) ||
	      normalizeText(employee.email).includes(query) ||
	      normalizeText(employee.so_dien_thoai).includes(query) ||
      normalizeText(employee.ma_nv).includes(query) ||
      getDepartmentLabel(employee.phong_ban).toLowerCase().includes(query) ||
      getStatusLabel(employee.trang_thai_lam_viec).toLowerCase().includes(query)
    );
  });

  const updateCustomer = (nextCustomer: Customer) => {
    setCustomers((current) => current.map((customer) => customer.id === nextCustomer.id ? nextCustomer : customer));
  };

  const addPendingUpdate = (request: PendingCustomerUpdate) => {
    setPendingUpdates((current) => [request, ...current]);
  };

  const activePendingUpdates = pendingUpdates.filter(isPendingUpdateActive);

  const approvePendingUpdate = async (request: PendingCustomerUpdate) => {
    if (!canManageEmployees) {
      toast.error("Chỉ quản lý mới được xác nhận thay đổi khách hàng.");
      return;
    }

    if (!isPendingUpdateActive(request)) {
      toast.error("Yêu cầu này đã hết hiệu lực sau 12 giờ.");
      setPendingUpdates((current) => current.filter((item) => item.id !== request.id));
      await supabase.from("yeu_cau_sua_khach_hang").update({ status: "expired" } as never).eq("id", request.id);
      return;
    }

    setApprovingRequestId(request.id);
    try {
      const { data, error: customerError } = await supabase
        .from("khach_hang")
        .update(request.requested_data as never)
        .eq("id", request.customer_id)
        .select("*")
        .single();

      if (customerError) throw customerError;

      const { error: approvalError } = await supabase
        .from("yeu_cau_sua_khach_hang")
        .update({
          status: "approved",
          approved_by: currentUser?.id ?? null,
          approved_by_name: currentUser?.name ?? null,
          approved_at: new Date().toISOString(),
        } as never)
        .eq("id", request.id);

      if (approvalError) throw approvalError;

      updateCustomer(data as Customer);
      setPendingUpdates((current) => current.filter((item) => item.id !== request.id));
      toast.success("Đã xác nhận và lưu thay đổi khách hàng vào Supabase.");
    } catch (error) {
      console.error(error);
      toast.error("Không thể xác nhận thay đổi khách hàng.");
    } finally {
      setApprovingRequestId(null);
    }
  };

  const rejectPendingUpdate = async (request: PendingCustomerUpdate) => {
    if (!canManageEmployees) return;

    setApprovingRequestId(request.id);
    try {
      const { error } = await supabase
        .from("yeu_cau_sua_khach_hang")
        .update({
          status: "rejected",
          approved_by: currentUser?.id ?? null,
          approved_by_name: currentUser?.name ?? null,
          approved_at: new Date().toISOString(),
        } as never)
        .eq("id", request.id);

      if (error) throw error;

      setPendingUpdates((current) => current.filter((item) => item.id !== request.id));
      toast.success("Đã từ chối yêu cầu sửa khách hàng.");
    } catch (error) {
      console.error(error);
      toast.error("Không thể từ chối yêu cầu.");
    } finally {
      setApprovingRequestId(null);
    }
  };

  const updateEmployee = (nextEmployee: Employee) => {
    setEmployees((current) => current.map((employee) => employee.id === nextEmployee.id ? nextEmployee : employee));
  };

  const addEmployee = (employee: Employee) => {
    setEmployees((current) => [employee, ...current]);
  };

  const handleExport = () => {
    downloadCsv("danh-sach-khach-hang-nhan-vien.csv", [
	      ["Loại", "Mã", "Tên", "Email", "Số điện thoại", "Nhóm/Hạng", "Trạng thái", "Tổng chi tiêu"],
      ...customers.map((customer) => {
        const stats = customerStats[customer.id];
        return [
          "Khách hàng",
	          customer.id,
	          customer.ten_hien_thi ?? "",
	          customer.email ?? "",
	          customer.so_dien_thoai ?? "",
          customer.hang_thanhvien ?? "",
          "",
          String(stats?.totalSpent ?? customer.tong_chi_tieu ?? 0),
        ];
      }),
      ...employees.map((employee) => [
        "Nhân viên",
	        employee.ma_nv ?? employee.id,
	        employee.ten_nv ?? "",
	        employee.email ?? "",
	        employee.so_dien_thoai ?? "",
        getDepartmentLabel(employee.phong_ban),
        getStatusLabel(employee.trang_thai_lam_viec),
        "",
      ]),
    ]);
    toast.success("Đã xuất danh sách CSV.");
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Danh bạ & Đối tác</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Quản lý thông tin khách hàng thân thiết và hồ sơ nhân viên từ Supabase.</p>
          {!isLoading && (
            <p className="mt-1 text-xs text-slate-400">Đã tải {customers.length} khách hàng và {employees.length} nhân viên</p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2" onClick={() => fetchLists({ silent: true })} disabled={isRefreshing}>
            {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Làm mới
          </Button>
          <Button variant="outline" className="flex items-center gap-2" onClick={handleExport} disabled={isLoading}>
            <Download className="h-4 w-4" /> Xuất danh sách
          </Button>
          {canManageEmployees && <AddEmployeeDialog onCreated={addEmployee} />}
        </div>
      </div>

      {canManageEmployees && activePendingUpdates.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 shadow-sm dark:border-amber-900 dark:bg-amber-950/30">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-100">
                <Bell className="h-4 w-4" /> Yêu cầu sửa khách hàng chờ xác nhận
              </h2>
              <p className="mt-1 text-sm text-amber-800/80 dark:text-amber-200/80">Nhân viên đã gửi thay đổi tạm. Quản lý xác nhận trong 12 giờ để lưu vào Supabase.</p>
            </div>
            <Badge variant="outline" className="border-amber-300 bg-white text-amber-700 dark:bg-amber-950">{activePendingUpdates.length} yêu cầu</Badge>
          </div>
          <div className="space-y-3">
            {activePendingUpdates.map((request) => {
              const customer = getPendingUpdateCustomer(request);
              const isApproving = approvingRequestId === request.id;
              return (
                <div key={request.id} className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-900 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {customer?.ten_hien_thi || request.original_data?.ten_hien_thi || `KH-${request.customer_id.slice(0, 8)}`}
                    </div>
                    <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {request.requested_by_name || "Nhân viên"} đề xuất đổi thành <span className="font-medium">{request.requested_data.ten_hien_thi}</span>
                      {request.requested_data.so_dien_thoai ? `, ${request.requested_data.so_dien_thoai}` : ""}
                      {request.requested_data.email ? `, ${request.requested_data.email}` : ""}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Hết hiệu lực: {new Date(request.expires_at).toLocaleString("vi-VN")}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm" onClick={() => rejectPendingUpdate(request)} disabled={isApproving}>
                      {isApproving ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Từ chối
                    </Button>
                    <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => approvePendingUpdate(request)} disabled={isApproving}>
                      {isApproving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Xác nhận
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Tabs defaultValue="customers" className="w-full">
        <div className="mb-4 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <TabsList>
            <TabsTrigger value="customers" className="data-[state=active]:text-blue-600">Khách hàng ({customers.length})</TabsTrigger>
            <TabsTrigger value="employees" className="data-[state=active]:text-emerald-600">Nhân viên nội bộ ({employees.length})</TabsTrigger>
          </TabsList>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              type="text"
	              placeholder="Tìm tên, email, số điện thoại..."
              className="bg-white pl-9 dark:bg-slate-900"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
        </div>

        <TabsContent value="customers">
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                <TableRow>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Khách hàng</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Liên hệ</TableHead>
                  <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-200">Hạng thành viên</TableHead>
                  <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-200">Số đơn</TableHead>
                  <TableHead className="text-right font-semibold text-slate-700 dark:text-slate-200">Tổng chi tiêu</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                      <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải khách hàng từ Supabase...</span>
                    </TableCell>
                  </TableRow>
                ) : filteredCustomers.length > 0 ? (
                  filteredCustomers.map((customer) => {
                    const stats = customerStats[customer.id] ?? { totalOrders: 0, totalSpent: customer.tong_chi_tieu ?? 0 };
                    const rank = customer.hang_thanhvien || "Đồng";
                    return (
                      <TableRow key={customer.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10 border bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {customer.avatar_url && <AvatarImage src={customer.avatar_url} alt={customer.ten_hien_thi ?? "Khách hàng"} />}
                              <AvatarFallback className="font-bold">{getInitials(customer.ten_hien_thi)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-slate-100">{customer.ten_hien_thi || "Khách hàng chưa đặt tên"}</div>
                              <div className="font-mono text-xs text-slate-500 dark:text-slate-400">KH-{customer.id.slice(0, 8)}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="mb-1 flex items-center gap-1 text-sm text-slate-700 dark:text-slate-200">
                            <Phone className="h-3 w-3 text-slate-400" /> {customer.so_dien_thoai || "Chưa có SĐT"}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
	                            <Mail className="h-3 w-3 text-slate-400" /> {customer.email || "Chưa có email"}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className={rank.includes("VIP") || rank.includes("Vàng") || rank.includes("Kim") ? "border-amber-200 bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}>
                            {(rank.includes("VIP") || rank.includes("Vàng") || rank.includes("Kim")) && <Star className="mr-1 h-3 w-3 fill-amber-500 text-amber-500" />}
                            {rank}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center font-medium text-slate-700 dark:text-slate-200">{stats.totalOrders}</TableCell>
                        <TableCell className="text-right font-bold text-blue-700">{formatCurrency(stats.totalSpent)}</TableCell>
                        <TableCell>
                          <CustomerActions customer={customer} stats={stats} currentUser={currentUser} onPendingCreated={addPendingUpdate} onUpdated={updateCustomer} />
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500 dark:text-slate-400">
                      {errorMessage || `Không tìm thấy khách hàng nào khớp với ${searchTerm}`}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="employees">
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                <TableRow>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Mã NV</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Tên nhân viên</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Bộ phận</TableHead>
	                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Liên hệ</TableHead>
                  <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-200">Trạng thái</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                      <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải nhân viên từ Supabase...</span>
                    </TableCell>
                  </TableRow>
                ) : filteredEmployees.length > 0 ? (
                  filteredEmployees.map((employee) => (
                    <TableRow key={employee.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <TableCell className="font-mono text-sm font-medium text-slate-500 dark:text-slate-400">{employee.ma_nv || employee.id.slice(0, 8)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {employee.avatar_url && <AvatarImage src={employee.avatar_url} alt={employee.ten_nv ?? "Nhân viên"} />}
                            <AvatarFallback className="font-bold">{getInitials(employee.ten_nv)}</AvatarFallback>
                          </Avatar>
                          <span className="font-bold text-slate-900 dark:text-slate-100">{employee.ten_nv || "Chưa có tên"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-800 dark:text-slate-200">{getDepartmentLabel(employee.phong_ban)}</div>
                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <CalendarDays className="h-3 w-3" /> Cập nhật {employee.updated_at ? new Date(employee.updated_at).toLocaleDateString("vi-VN") : "chưa có"}
                        </div>
                      </TableCell>
	                      <TableCell>
	                        <div className="mb-1 flex items-center gap-1 text-sm text-slate-700 dark:text-slate-200">
	                          <Phone className="h-3 w-3 text-slate-400" /> {employee.so_dien_thoai || "Chưa có SĐT"}
	                        </div>
	                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
	                          <Mail className="h-3 w-3 text-slate-400" /> {employee.email || "Chưa có email"}
	                        </div>
	                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={employee.trang_thai_lam_viec === "dang_lam_viec" ? "border-emerald-200 bg-emerald-100 text-emerald-700" : "border-amber-200 bg-amber-100 text-amber-700"}>
                          {getStatusLabel(employee.trang_thai_lam_viec)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {(canManageEmployees || currentUser?.id === employee.id) ? (
                          <EmployeeActions employee={employee} currentUser={currentUser} canManageEmployees={canManageEmployees} onUpdated={updateEmployee} />
                        ) : (
                          null
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500 dark:text-slate-400">
                      {errorMessage || `Không tìm thấy hồ sơ nhân viên nào khớp với ${searchTerm}`}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
