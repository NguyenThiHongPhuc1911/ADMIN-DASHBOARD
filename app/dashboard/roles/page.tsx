"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabaseClient";
import { Key, Loader2, Plus, RefreshCw, Save, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";

type Role = {
  id: string;
  ma_vai_tro: string;
  ten_vai_tro: string;
  mo_ta: string | null;
  is_system: boolean | null;
  created_at: string | null;
};

type RoleSeed = Omit<Role, "id" | "created_at">;

type Employee = {
  id: string;
  ma_nv: string | null;
  ten_nv: string | null;
  email: string | null;
  phong_ban: string | null;
  trang_thai_lam_viec: string | null;
};

type RolePermission = {
  role_id: string;
  permission_key: string;
  enabled: boolean;
};

type PermissionDefinition = {
  key: string;
  label: string;
  description?: string;
  managerOnly?: boolean;
  sensitive?: boolean;
  defaultEnabled?: boolean;
};

type PermissionModule = {
  id: string;
  title: string;
  permissions: PermissionDefinition[];
};

const roleFallbacks: Role[] = [
  { id: "fallback-quan-ly", ma_vai_tro: "quan_ly", ten_vai_tro: "Quản lý", mo_ta: "Toàn quyền truy cập hệ thống và cấu hình.", is_system: true, created_at: null },
  { id: "fallback-truong-ca", ma_vai_tro: "truong_ca", ten_vai_tro: "Trưởng ca", mo_ta: "Quản lý nhân sự trong ca, duyệt đơn hàng và xử lý khiếu nại.", is_system: false, created_at: null },
  { id: "fallback-kho", ma_vai_tro: "kho", ten_vai_tro: "Kho", mo_ta: "Truy cập phân hệ nhập/xuất kho và kiểm kê.", is_system: false, created_at: null },
  { id: "fallback-thu-ngan", ma_vai_tro: "thu_ngan", ten_vai_tro: "Thu ngân", mo_ta: "Thanh toán, tạo hóa đơn và kiểm tra trạng thái đơn hàng.", is_system: false, created_at: null },
  { id: "fallback-nvbh", ma_vai_tro: "nvbh", ten_vai_tro: "Nhân viên Bán hàng", mo_ta: "Tạo đơn hàng mới, chat với khách hàng đa kênh.", is_system: false, created_at: null },
];

const defaultRoleSeeds: RoleSeed[] = roleFallbacks.map(({ ma_vai_tro, ten_vai_tro, mo_ta, is_system }) => ({
  ma_vai_tro,
  ten_vai_tro,
  mo_ta,
  is_system,
}));

const permissionModules: PermissionModule[] = [
  {
    id: "module-orders",
    title: "1. Quản lý Đơn hàng",
    permissions: [
      { key: "orders.view", label: "Xem danh sách & Chi tiết đơn", defaultEnabled: true },
      { key: "orders.create", label: "Tạo đơn hàng mới", defaultEnabled: true },
      { key: "orders.update_status", label: "Duyệt / Cập nhật trạng thái giao hàng", defaultEnabled: true },
      { key: "orders.delete", label: "Xóa vĩnh viễn đơn hàng", description: "Chỉ Quản lý mới được xóa", managerOnly: true },
    ],
  },
  {
    id: "module-inventory",
    title: "2. Quản lý Kho",
    permissions: [
      { key: "inventory.view", label: "Xem tồn kho", defaultEnabled: true },
      { key: "inventory.transfer", label: "Tạo phiếu Nhập / Xuất", defaultEnabled: true },
      { key: "inventory.edit_product", label: "Chỉnh sửa thông tin Sản phẩm & Danh mục", defaultEnabled: true },
      { key: "inventory.edit_cost", label: "Xem & Chỉnh sửa giá vốn", description: "Ẩn giá vốn đối với nhân viên", sensitive: true },
    ],
  },
  {
    id: "module-chat",
    title: "3. Tin nhắn Đa kênh",
    permissions: [
      { key: "messages.reply", label: "Đọc và Trả lời tin nhắn", defaultEnabled: true },
      { key: "messages.tag", label: "Gán nhãn phân loại khách hàng", defaultEnabled: true },
    ],
  },
  {
    id: "module-hr",
    title: "4. Nhân sự & Lịch trực",
    permissions: [
      { key: "schedule.view", label: "Xem lịch làm việc tuần", defaultEnabled: true },
      { key: "schedule.assign", label: "Phân ca tự động / Đổi ca", defaultEnabled: true },
      { key: "payroll.view", label: "Xem Bảng chấm công & Lương", managerOnly: true },
    ],
  },
  {
    id: "module-crm",
    title: "5. Danh bạ Khách hàng",
    permissions: [
      { key: "customers.view", label: "Xem danh sách Khách hàng", defaultEnabled: true },
      { key: "customers.edit", label: "Chỉnh sửa thông tin Khách hàng", defaultEnabled: true },
      { key: "customers.export", label: "Xuất dữ liệu Khách hàng ra Excel", description: "Quyền nhạy cảm, dễ rò rỉ dữ liệu", sensitive: true },
    ],
  },
  {
    id: "module-reports",
    title: "6. Báo cáo Doanh thu",
    permissions: [
      { key: "reports.dashboard", label: "Xem Dashboard Tổng quan", defaultEnabled: true },
      { key: "reports.profit", label: "Xem Báo cáo Lợi nhuận chi tiết", sensitive: true },
    ],
  },
  {
    id: "module-warranty",
    title: "7. Bảo hành & Sửa chữa",
    permissions: [
      { key: "warranty.view", label: "Xem phiếu bảo hành", defaultEnabled: true },
      { key: "warranty.create", label: "Tạo phiếu tiếp nhận", defaultEnabled: true },
      { key: "warranty.update_status", label: "Cập nhật trạng thái bảo hành", defaultEnabled: true },
    ],
  },
];

const allPermissionDefinitions = permissionModules.flatMap((module) => module.permissions);

const makePermissionMap = (role: Role, rows: RolePermission[]) => {
  const permissionMap: Record<string, boolean> = {};
  const isManager = role.ma_vai_tro === "quan_ly";

  allPermissionDefinitions.forEach((permission) => {
    permissionMap[permission.key] = isManager || Boolean(permission.defaultEnabled);
  });

  rows.filter((row) => row.role_id === role.id).forEach((row) => {
    permissionMap[row.permission_key] = row.enabled;
  });

  if (isManager) {
    allPermissionDefinitions.forEach((permission) => {
      permissionMap[permission.key] = true;
    });
  }

  return permissionMap;
};

const normalizeRoleCode = (value: string) => {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
};

const getStatusLabel = (status: string | null) => {
  if (status === "dang_lam_viec") return "Hoạt động";
  if (status === "nghi_phep") return "Nghỉ phép";
  if (status === "da_nghi_viec") return "Đã nghỉ việc";
  return "Chưa cập nhật";
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) return String((error as { message?: unknown }).message);
  return String(error);
};

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [permissionDraft, setPermissionDraft] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [newRole, setNewRole] = useState({ name: "", description: "", template: "none" });
  const [changingEmployeeId, setChangingEmployeeId] = useState<string | null>(null);
  const [schemaReady, setSchemaReady] = useState(true);

  const selectedRole = roles.find((role) => role.id === selectedRoleId) ?? roles[0] ?? null;

  const roleCounts = useMemo(() => {
    return employees.reduce<Record<string, number>>((acc, employee) => {
      if (!employee.phong_ban) return acc;
      acc[employee.phong_ban] = (acc[employee.phong_ban] ?? 0) + 1;
      return acc;
    }, {});
  }, [employees]);

  const fetchRolesData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setIsRefreshing(true);

    try {
      const employeesResult = await supabase
        .from("nhan_vien")
        .select("id, ma_nv, ten_nv, email, phong_ban, trang_thai_lam_viec")
        .order("ma_nv", { ascending: true });

      if (employeesResult.error) throw employeesResult.error;
      setEmployees((employeesResult.data ?? []) as Employee[]);

      const rolesResult = await supabase
        .from("vai_tro")
        .select("*")
        .order("is_system", { ascending: false })
        .order("ten_vai_tro", { ascending: true });

      if (rolesResult.error) {
        setSchemaReady(false);
        setRoles(roleFallbacks);
        setPermissions([]);
        setSelectedRoleId((current) => current || roleFallbacks[1]?.id || roleFallbacks[0].id);
        toast.warning("Chưa có bảng vai_tro/phan_quyen. Hãy chạy file SQL phân quyền để lưu cấu hình thật.");
        return;
      }

      let nextRoles = ((rolesResult.data ?? []) as Role[]);
      if (nextRoles.length === 0) {
        const { data: seededRoles, error: seedError } = await supabase
          .from("vai_tro")
          .upsert(defaultRoleSeeds as never, { onConflict: "ma_vai_tro" })
          .select("*")
          .order("is_system", { ascending: false })
          .order("ten_vai_tro", { ascending: true });

        if (seedError) {
          console.warn("Không thể tự tạo vai trò mặc định. Cần chạy supabase-roles-setup.sql trong SQL Editor.", seedError);
          setSchemaReady(false);
          setRoles(roleFallbacks);
          setPermissions([]);
          setSelectedRoleId((current) => current || roleFallbacks[1]?.id || roleFallbacks[0].id);
          toast.warning("Bảng phân quyền đang rỗng hoặc bị RLS chặn ghi. Hãy chạy lại supabase-roles-setup.sql.");
          return;
        }

        nextRoles = (seededRoles ?? []) as Role[];
      }

      setSchemaReady(true);
      setRoles(nextRoles.length > 0 ? nextRoles : roleFallbacks);

      const permissionsResult = await supabase.from("phan_quyen").select("*");
      if (permissionsResult.error) throw permissionsResult.error;
      setPermissions((permissionsResult.data ?? []) as RolePermission[]);

      setSelectedRoleId((current) => {
        if (current && nextRoles.some((role) => role.id === current)) return current;
        return nextRoles.find((role) => role.ma_vai_tro === "truong_ca")?.id || nextRoles[0]?.id || roleFallbacks[0].id;
      });
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải dữ liệu phân quyền.", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchRolesData();
    });
  }, [fetchRolesData]);

  useEffect(() => {
    if (!selectedRole) return;
    queueMicrotask(() => {
      setPermissionDraft(makePermissionMap(selectedRole, permissions));
    });
  }, [permissions, selectedRole]);

  const handleCreateRole = async () => {
    const trimmedName = newRole.name.trim();
    if (!trimmedName) {
      toast.error("Vui lòng nhập tên vai trò.");
      return;
    }

    if (!schemaReady) {
      toast.error("Chưa thể tạo vai trò. Hãy chạy file supabase-roles-setup.sql trước.");
      return;
    }

    const roleCode = normalizeRoleCode(trimmedName);
    const templateRole = roles.find((role) => role.ma_vai_tro === newRole.template);

    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from("vai_tro")
        .insert({
          ma_vai_tro: roleCode,
          ten_vai_tro: trimmedName,
          mo_ta: newRole.description.trim() || null,
          is_system: false,
        } as never)
        .select("*")
        .single();

      if (error) throw error;

      const createdRole = data as Role;
      if (templateRole) {
        const sourceMap = makePermissionMap(templateRole, permissions);
        const rows = Object.entries(sourceMap).map(([permission_key, enabled]) => ({
          role_id: createdRole.id,
          permission_key,
          enabled,
        }));
        const { error: permissionError } = await supabase.from("phan_quyen").insert(rows as never);
        if (permissionError) throw permissionError;
      }

      toast.success("Đã khởi tạo nhóm vai trò mới.");
      setNewRole({ name: "", description: "", template: "none" });
      setOpenCreateDialog(false);
      setSelectedRoleId(createdRole.id);
      await fetchRolesData({ silent: true });
    } catch (error) {
      console.error(error);
      toast.error("Không thể tạo vai trò mới trên Supabase.", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const togglePermission = (permission: PermissionDefinition, checked: boolean) => {
    if (!selectedRole) return;
    if (selectedRole.ma_vai_tro === "quan_ly" || permission.managerOnly) return;
    setPermissionDraft((current) => ({ ...current, [permission.key]: checked }));
  };

  const resetPermissionDraft = () => {
    if (!selectedRole) return;
    setPermissionDraft(makePermissionMap(selectedRole, permissions));
    toast.info("Đã hoàn tác thay đổi quyền chưa lưu.");
  };

  const savePermissionDraft = async () => {
    if (!selectedRole) return;
    if (!schemaReady) {
      toast.error("Chưa thể lưu cấu hình. Hãy chạy file supabase-roles-setup.sql trước.");
      return;
    }

    setIsSaving(true);
    try {
      const rows = Object.entries(permissionDraft).map(([permission_key, enabled]) => ({
        role_id: selectedRole.id,
        permission_key,
        enabled,
      }));

      const { error } = await supabase
        .from("phan_quyen")
        .upsert(rows as never, { onConflict: "role_id,permission_key" });

      if (error) throw error;

      setPermissions((current) => {
        const others = current.filter((permission) => permission.role_id !== selectedRole.id);
        return [...others, ...(rows as RolePermission[])];
      });
      toast.success("Đã cập nhật quyền thành công.", {
        description: "Quyền mới sẽ áp dụng vào lần đăng nhập tiếp theo của nhân viên.",
      });
    } catch (error) {
      console.error(error);
      toast.error("Không thể lưu cấu hình quyền.", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const updateEmployeeRole = async (employee: Employee, roleCode: string) => {
    setChangingEmployeeId(employee.id);
    try {
      const { error } = await supabase
        .from("nhan_vien")
        .update({ phong_ban: roleCode, updated_at: new Date().toISOString() } as never)
        .eq("id", employee.id);

      if (error) throw error;

      setEmployees((current) => current.map((item) => item.id === employee.id ? { ...item, phong_ban: roleCode } : item));
      const roleName = roles.find((role) => role.ma_vai_tro === roleCode)?.ten_vai_tro || roleCode;
      toast.success(`Đã gán vai trò ${roleName} cho ${employee.ten_nv || "nhân viên"}.`);
    } catch (error) {
      console.error(error);
      toast.error("Không thể cập nhật vai trò nhân viên.", {
        description: getErrorMessage(error),
      });
    } finally {
      setChangingEmployeeId(null);
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Phân quyền & Bảo mật</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Thiết lập vai trò, cấp quyền truy cập và quản lý tài khoản nhân viên.</p>
          {!isLoading && <p className="mt-1 text-xs text-slate-400">Đã tải {roles.length} vai trò và {employees.length} tài khoản nhân viên</p>}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2 bg-white dark:bg-slate-900" onClick={() => fetchRolesData({ silent: true })} disabled={isRefreshing}>
            {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Làm mới
          </Button>
          <Dialog open={openCreateDialog} onOpenChange={setOpenCreateDialog}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700">
                <Plus className="h-4 w-4" /> Thêm vai trò mới
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px]">
              <DialogHeader>
                <DialogTitle>Tạo Vai trò & Nhóm quyền Mới</DialogTitle>
                <DialogDescription>Khởi tạo chức danh mới và có thể sao chép cấu hình quyền từ vai trò sẵn có.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="space-y-2">
                  <Label>Tên chức danh / Vai trò</Label>
                  <Input value={newRole.name} onChange={(event) => setNewRole((current) => ({ ...current, name: event.target.value }))} placeholder="Ví dụ: Kỹ thuật viên sửa chữa" />
                </div>
                <div className="space-y-2">
                  <Label>Mô tả nhiệm vụ công việc</Label>
                  <Input value={newRole.description} onChange={(event) => setNewRole((current) => ({ ...current, description: event.target.value }))} placeholder="Ví dụ: Chịu trách nhiệm sửa chữa..." />
                </div>
                <div className="space-y-2">
                  <Label>Sao chép cấu hình quyền từ mẫu có sẵn</Label>
                  <Select value={newRole.template} onValueChange={(value) => setNewRole((current) => ({ ...current, template: value }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Trống (Tự cấu hình từ đầu)</SelectItem>
                      {roles.map((role) => <SelectItem key={role.id} value={role.ma_vai_tro}>{role.ten_vai_tro}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild><Button variant="outline" disabled={isSaving}>Hủy</Button></DialogClose>
                <Button className="bg-blue-600 text-white hover:bg-blue-700" onClick={handleCreateRole} disabled={isSaving}>
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />} Tạo vai trò
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {!schemaReady && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          Supabase chưa có bảng phân quyền. Trang đang hiển thị dữ liệu mẫu và chỉ có thể gán vai trò nhân viên. Hãy chạy file <span className="font-mono">supabase-roles-setup.sql</span> để bật lưu vai trò/quyền.
        </div>
      )}

      <Tabs defaultValue="roles" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="roles" className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Cấu hình Vai trò</TabsTrigger>
          <TabsTrigger value="accounts" className="flex items-center gap-2"><Users className="h-4 w-4" /> Tài khoản Nhân viên</TabsTrigger>
        </TabsList>

        <TabsContent value="roles" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-12">
            <div className="space-y-4 md:col-span-4">
              {isLoading ? (
                <Card className="border-slate-200 shadow-sm dark:border-slate-700">
                  <CardContent className="flex h-32 items-center justify-center text-sm text-slate-500">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải vai trò...
                  </CardContent>
                </Card>
              ) : roles.map((role) => (
                <Card
                  key={role.id}
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`cursor-pointer transition-all hover:border-blue-300 ${selectedRole?.id === role.id ? "border-blue-500 shadow-md ring-1 ring-blue-500" : "border-slate-200 shadow-sm dark:border-slate-700"}`}
                >
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {role.is_system ? <ShieldAlert className="h-4 w-4 text-rose-500" /> : <Key className="h-4 w-4 text-blue-500" />}
                        {role.ten_vai_tro}
                      </CardTitle>
                      <Badge variant="secondary" className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{roleCounts[role.ma_vai_tro] ?? 0} user</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{role.mo_ta || "Chưa có mô tả nhiệm vụ."}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="md:col-span-8">
              <Card className="flex h-[calc(100vh-14rem)] flex-col border-slate-200 shadow-sm dark:border-slate-700">
                <CardHeader className="shrink-0 border-b bg-slate-50/50">
                  <CardTitle className="text-lg">Chi tiết quyền: <span className="text-blue-600">{selectedRole?.ten_vai_tro || "Chưa chọn"}</span></CardTitle>
                  <CardDescription>Bật/tắt các module mà chức danh này được phép thao tác.</CardDescription>
                </CardHeader>

                <CardContent className="flex-1 overflow-y-auto p-0">
                  <Accordion type="multiple" defaultValue={permissionModules.map((module) => module.id)} className="w-full p-6">
                    {permissionModules.map((module) => (
                      <AccordionItem key={module.id} value={module.id} className="mb-4 rounded-lg border border-slate-200 bg-white px-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                        <AccordionTrigger className="font-semibold text-slate-800 hover:no-underline dark:text-slate-200">{module.title}</AccordionTrigger>
                        <AccordionContent className="mt-2 space-y-4 border-t border-slate-100 pb-4 pt-2">
                          {module.permissions.map((permission) => {
                            const disabled = selectedRole?.ma_vai_tro === "quan_ly" || Boolean(permission.managerOnly) || isSaving;
                            return (
                              <div key={permission.key} className={`flex items-center justify-between ${disabled && permission.managerOnly ? "opacity-60" : ""}`}>
                                <div className="space-y-0.5">
                                  <p className="text-sm font-medium">{permission.label}</p>
                                  {permission.description && <p className={`text-xs ${permission.sensitive ? "text-rose-500" : "text-slate-500 dark:text-slate-400"}`}>{permission.description}</p>}
                                </div>
                                <Switch
                                  checked={Boolean(permissionDraft[permission.key])}
                                  disabled={disabled}
                                  onCheckedChange={(checked) => togglePermission(permission, checked)}
                                />
                              </div>
                            );
                          })}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </CardContent>
                <CardFooter className="flex shrink-0 justify-end gap-2 border-t bg-slate-50 p-4 dark:bg-slate-800/50">
                  <Button variant="outline" onClick={resetPermissionDraft} disabled={isSaving}>Hủy thay đổi</Button>
                  <Button className="flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700" onClick={savePermissionDraft} disabled={isSaving || !selectedRole}>
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Lưu cấu hình
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="accounts">
          <Card className="border-slate-200 shadow-sm dark:border-slate-700">
            <CardHeader>
              <CardTitle>Danh sách Tài khoản</CardTitle>
              <CardDescription>Gán vai trò cho từng nhân viên đang làm việc tại cửa hàng.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                  <TableRow>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Mã NV</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Nhân sự</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Vai trò hiện tại</TableHead>
                    <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-200">Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center text-slate-500">
                        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải nhân viên...</span>
                      </TableCell>
                    </TableRow>
                  ) : employees.length > 0 ? employees.map((employee) => {
                    const isChanging = changingEmployeeId === employee.id;
                    return (
                      <TableRow key={employee.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                        <TableCell className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">{employee.ma_nv || employee.id.slice(0, 8)}</TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-900 dark:text-slate-100">{employee.ten_nv || "Chưa có tên"}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{employee.email || "Chưa có email"}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Select value={employee.phong_ban || ""} onValueChange={(value) => updateEmployeeRole(employee, value)} disabled={isChanging}>
                              <SelectTrigger className="h-8 w-[200px] text-sm"><SelectValue placeholder="Chọn vai trò" /></SelectTrigger>
                              <SelectContent>
                                {roles.map((role) => <SelectItem key={role.id} value={role.ma_vai_tro}>{role.ten_vai_tro}</SelectItem>)}
                              </SelectContent>
                            </Select>
                            {isChanging && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className={employee.trang_thai_lam_viec === "dang_lam_viec" ? "border-emerald-200 bg-emerald-100 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"}>
                            {getStatusLabel(employee.trang_thai_lam_viec)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  }) : (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center text-slate-500 dark:text-slate-400">Chưa có nhân viên trong Supabase.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
