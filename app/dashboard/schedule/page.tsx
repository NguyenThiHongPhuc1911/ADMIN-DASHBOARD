"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Calendar as CalendarIcon, Clock, FileSpreadsheet, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/lib/supabaseClient";


type CurrentUser = {
  id: string;
  name: string;
  role: string;
  email: string;
};

type Employee = {
  id: string;
  ma_nv: string | null;
  ten_nv: string | null;
  phong_ban: string | null;
  trang_thai_lam_viec: string | null;
};

type ScheduleRow = {
  id: string;
  employeeId: string;
  name: string;
  role: string;
  avatar: string;
  schedule: string[];
};

const daysOfWeek = ["T2 (18/05)", "T3 (19/05)", "T4 (20/05)", "T5 (21/05)", "T6 (22/05)", "T7 (23/05)", "CN (24/05)"];

const departmentLabels: Record<string, string> = {
  thu_ngan: "Thu ngân",
  nvbh: "NVBH",
  kho: "Kho",
  quan_ly: "Quản lý",
  ban_le: "NVBH",
  ky_thuat: "Kho",
  kho_bai: "Kho",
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

const getInitials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (words.at(-1)?.[0] || name[0] || "?").toUpperCase();
};

const getDepartmentLabel = (value: string | null) => {
  if (!value) return "Chưa phân phòng ban";
  return departmentLabels[value] ?? value;
};

const getDepartmentKey = (value: string | null) => {
  if (value === "ban_le") return "nvbh";
  if (value === "kho_bai" || value === "ky_thuat") return "kho";
  if (value === "thu_ngan" || value === "nvbh" || value === "kho" || value === "quan_ly") return value;
  return "nvbh";
};

const getGeneratedSchedule = (employeeId: string) => {
  const patterns = [
    ["Sáng", "Tối", "Tối", "Nghỉ", "Sáng", "Full", "Nghỉ"],
    ["Tối", "Sáng", "Nghỉ", "Sáng", "Tối", "Tối", "Sáng"],
    ["Sáng", "Sáng", "Sáng", "Sáng", "Nghỉ", "Sáng", "Sáng"],
    ["Nghỉ", "Tối", "Sáng", "Tối", "Sáng", "Tối", "Full"],
  ];
  const seed = employeeId.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return patterns[seed % patterns.length];
};

const pickRotating = (employees: Employee[], offset: number) => {
  if (!employees.length) return null;
  return employees[offset % employees.length];
};

const buildAutomaticSchedules = (employees: Employee[]) => {
  const activeEmployees = employees.filter((employee) => employee.trang_thai_lam_viec !== "da_nghi_viec");
  const schedules = activeEmployees.reduce<Record<string, string[]>>((acc, employee) => {
    acc[employee.id] = Array(7).fill("Nghỉ");
    return acc;
  }, {});

  const byDepartment = {
    thu_ngan: activeEmployees.filter((employee) => getDepartmentKey(employee.phong_ban) === "thu_ngan"),
    nvbh: activeEmployees.filter((employee) => getDepartmentKey(employee.phong_ban) === "nvbh"),
    kho: activeEmployees.filter((employee) => getDepartmentKey(employee.phong_ban) === "kho"),
    quan_ly: activeEmployees.filter((employee) => getDepartmentKey(employee.phong_ban) === "quan_ly"),
  };

  const chooseTeam = (slotIndex: number) => {
    const selected = new Map<string, Employee>();
    const requiredDepartments = [
      byDepartment.thu_ngan,
      byDepartment.nvbh,
      byDepartment.kho,
    ];

    requiredDepartments.forEach((departmentEmployees, index) => {
      const employee = pickRotating(departmentEmployees, slotIndex + index);
      if (employee) selected.set(employee.id, employee);
    });

    const manager = pickRotating(byDepartment.quan_ly, slotIndex);
    if (manager) selected.set(manager.id, manager);

    activeEmployees.forEach((employee) => {
      if (selected.size >= Math.min(3, activeEmployees.length)) return;
      selected.set(employee.id, employee);
    });

    return Array.from(selected.values());
  };

  for (let dayIndex = 0; dayIndex < 5; dayIndex += 1) {
    const morningTeam = chooseTeam(dayIndex * 2);
    const eveningTeam = chooseTeam(dayIndex * 2 + 1);

    morningTeam.forEach((employee) => {
      schedules[employee.id][dayIndex] = "Sáng";
    });

    eveningTeam.forEach((employee) => {
      schedules[employee.id][dayIndex] = schedules[employee.id][dayIndex] === "Sáng" ? "Full" : "Tối";
    });
  }

  const departmentOrder = ["nvbh", "thu_ngan", "kho", "quan_ly"];
  const weekendEmployees: Employee[] = [];
  let departmentCursor = 0;

  while (weekendEmployees.length < Math.min(6, activeEmployees.length) && departmentCursor < 24) {
    const department = departmentOrder[departmentCursor % departmentOrder.length] as keyof typeof byDepartment;
    const employee = byDepartment[department].find((candidate) => !weekendEmployees.some((item) => item.id === candidate.id));
    if (employee) weekendEmployees.push(employee);
    departmentCursor += 1;
  }

  activeEmployees.forEach((employee) => {
    if (weekendEmployees.length >= Math.min(6, activeEmployees.length)) return;
    if (!weekendEmployees.some((item) => item.id === employee.id)) weekendEmployees.push(employee);
  });

  weekendEmployees.forEach((employee) => {
    schedules[employee.id][5] = "Full";
    schedules[employee.id][6] = "Full";
  });

  return schedules;
};

export default function SchedulePage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [generatedSchedules, setGeneratedSchedules] = useState<Record<string, string[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const isManager = currentUser?.role === "quan_ly";

  useEffect(() => {
    queueMicrotask(() => {
      const storedUser = getStoredCurrentUser();
      setCurrentUser(storedUser);

      async function fetchEmployees() {
        setIsLoading(true);
        const { data, error } = await supabase
          .from("nhan_vien")
          .select("id, ma_nv, ten_nv, phong_ban, trang_thai_lam_viec")
          .order("ma_nv", { ascending: true });

        if (error) {
          toast.error("Không thể tải danh sách nhân viên từ Supabase.");
          setIsLoading(false);
          return;
        }

        setEmployees((data ?? []) as Employee[]);
        setIsLoading(false);
      }

      void fetchEmployees();
    });
  }, []);

  const visibleEmployees = useMemo(() => {
    if (isManager) return employees;
    return employees.filter((employee) => employee.id === currentUser?.id);
  }, [currentUser?.id, employees, isManager]);

  const weeklySchedule = useMemo<ScheduleRow[]>(() => {
    return visibleEmployees.map((employee) => {
      const name = employee.ten_nv || currentUser?.name || "Nhân viên";
      return {
        id: employee.ma_nv || employee.id,
        employeeId: employee.id,
        name,
        role: getDepartmentLabel(employee.phong_ban),
        avatar: getInitials(name),
        schedule: generatedSchedules[employee.id] ?? getGeneratedSchedule(employee.id),
      };
    });
  }, [currentUser?.name, generatedSchedules, visibleEmployees]);

  const todayShifts = useMemo(() => {
    const morningEmployees = weeklySchedule
      .filter((employee) => ["Sáng", "Full"].includes(employee.schedule[0]))
      .map((employee, index) => ({
        name: employee.name,
        role: employee.role,
        avatar: employee.avatar,
        status: index % 2 === 0 ? "Đã check-in" : "Chưa đến",
        time: index % 2 === 0 ? "07:55" : "--:--",
      }));

    const eveningEmployees = weeklySchedule
      .filter((employee) => ["Tối", "Full"].includes(employee.schedule[0]))
      .map((employee, index) => ({
        name: employee.name,
        role: employee.role,
        avatar: employee.avatar,
        status: index % 2 === 0 ? "Chưa đến" : "Đã check-in",
        time: index % 2 === 0 ? "--:--" : "14:55",
      }));

    return [
      { shift: "Ca Sáng (08:00 - 15:00)", employees: morningEmployees },
      { shift: "Ca Tối (15:00 - 22:00)", employees: eveningEmployees },
    ];
  }, [weeklySchedule]);

  const payrollData = useMemo(() => {
    return weeklySchedule.map((employee) => {
      const hours = employee.schedule.reduce((sum, shift) => {
        if (shift === "Full") return sum + 14;
        if (shift === "Sáng" || shift === "Tối") return sum + 7;
        return sum;
      }, 0);
      const rate = employee.role === "Quản lý" ? 55000 : 40000;
      const bonus = employee.role === "Quản lý" ? 1500000 : 400000;
      const total = hours * rate + bonus;

      return {
        id: employee.id,
        name: employee.name,
        role: employee.role,
        hours,
        status: hours >= 35 ? "Đạt giờ" : "Thiếu giờ",
        rate: `${rate.toLocaleString("vi-VN")}đ`,
        bonus: `${bonus.toLocaleString("vi-VN")}đ`,
        total: `${total.toLocaleString("vi-VN")}đ`,
      };
    });
  }, [weeklySchedule]);

  // Hàm render giao diện cho từng ô ca làm việc
  const renderShiftBadge = (shift: string) => {
    switch (shift) {
      case "Sáng":
        return <div className="bg-sky-100 text-sky-700 py-1.5 rounded-md text-xs font-semibold text-center w-full border border-sky-200 shadow-sm cursor-pointer hover:bg-sky-200">Ca Sáng</div>;
      case "Tối":
        return <div className="bg-indigo-100 text-indigo-700 py-1.5 rounded-md text-xs font-semibold text-center w-full border border-indigo-200 shadow-sm cursor-pointer hover:bg-indigo-200">Ca Tối</div>;
      case "Full":
        return <div className="bg-amber-100 text-amber-700 py-1.5 rounded-md text-xs font-semibold text-center w-full border border-amber-200 shadow-sm cursor-pointer hover:bg-amber-200">Full Ca</div>;
      case "Nghỉ":
        return <div className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 py-1.5 rounded-md text-xs font-medium text-center w-full border border-slate-200 dark:border-slate-700 border-dashed cursor-pointer hover:bg-slate-100 dark:bg-slate-800">Nghỉ</div>;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
	          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Lịch làm việc & Nhân sự</h1>
	          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
	            {isManager ? "Quản lý có thể xem toàn bộ lịch làm việc của nhân viên." : "Bạn chỉ có thể xem lịch làm việc của chính mình."}
	          </p>
	        </div>
	        <div className="flex gap-2">
	          <Button variant="outline" className="flex items-center gap-2">
	            <FileSpreadsheet className="w-4 h-4" /> {isManager ? "Xuất dữ liệu" : "Xuất lịch của tôi"}
	          </Button>

	          {/* NÚT PHÂN CA TỰ ĐỘNG CÓ POPUP CẤU HÌNH */}
	          {isManager && (
	          <Dialog>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white">
                <CalendarIcon className="w-4 h-4" /> Phân ca tự động
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px]">
	              <DialogHeader>
	                <DialogTitle>Cấu hình Phân ca Tự động</DialogTitle>
	                <DialogDescription>
	                  Mỗi ca bắt buộc có Thu ngân, NVBH và Kho. Quản lý không bắt buộc trong ca. Chiều thứ bảy và nguyên ngày chủ nhật sẽ ưu tiên ca Full cho tối đa 6 nhân sự cân bằng bộ phận.
	                </DialogDescription>
	              </DialogHeader>

              <div className="grid gap-4 py-4">
                {/* Chọn tuần */}
                <div className="space-y-2">
                  <Label>Áp dụng cho thời gian</Label>
                  <Select defaultValue="next-week">
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn tuần" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="this-week">Tuần hiện tại (Tuần 20)</SelectItem>
                      <SelectItem value="next-week">Tuần tiếp theo (Tuần 21: 25/05 - 31/05)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Tiêu chí tối ưu */}
                <div className="space-y-2">
                  <Label>Tiêu chí tối ưu hóa thuật toán</Label>
	                  <Select defaultValue="balance">
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn tiêu chí" />
                    </SelectTrigger>
                    <SelectContent>
	                      <SelectItem value="balance">Cân bằng số giờ làm (Chia đều công)</SelectItem>
	                      <SelectItem value="department">Đảm bảo đủ Thu ngân / NVBH / Kho / Quản lý</SelectItem>
	                      <SelectItem value="weekend">Ưu tiên ca Full cuối tuần cho 6 nhân sự</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Ràng buộc số giờ */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="max-hours">Số giờ tối đa / tuần / người</Label>
                    <Input id="max-hours" type="number" defaultValue={44} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="min-staff">Số nhân sự tối thiểu / ca</Label>
                    <Input id="min-staff" type="number" defaultValue={2} />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Hủy bỏ</Button>
                </DialogClose>
                <Button
                  className="bg-blue-600 hover:bg-blue-700 text-white"
	                  onClick={() => {
	                    const activeEmployees = employees.filter((employee) => employee.trang_thai_lam_viec !== "da_nghi_viec");
	                    const missingDepartments = [
	                      ["thu_ngan", "Thu ngân"],
	                      ["nvbh", "NVBH"],
	                      ["kho", "Kho"],
	                    ].filter(([department]) => !activeEmployees.some((employee) => getDepartmentKey(employee.phong_ban) === department));

	                    if (missingDepartments.length > 0) {
	                      toast.error(`Không thể phân ca: thiếu ${missingDepartments.map(([, label]) => label).join(", ")}.`);
	                      return;
	                    }

	                    setGeneratedSchedules(buildAutomaticSchedules(employees));
	                    toast.success("Đã phân ca tự động: mỗi ca có Thu ngân, NVBH, Kho; cuối tuần ưu tiên Full cho 6 nhân sự.");
	                  }}
                >
                  Bắt đầu xếp ca
                </Button>
              </DialogFooter>
	            </DialogContent>
	          </Dialog>
	          )}
	        </div>
	      </div>

      <Tabs defaultValue="weekly" className="w-full">
        <TabsList className="mb-4 bg-slate-100 dark:bg-slate-800/80 p-1">
	          <TabsTrigger value="today">Trực Hôm nay</TabsTrigger>
	          <TabsTrigger value="weekly" className="data-[state=active]:bg-white dark:bg-slate-900 data-[state=active]:shadow-sm">Bảng Phân ca (Tuần)</TabsTrigger>
	          {isManager && <TabsTrigger value="timesheet">Chấm công & Lương</TabsTrigger>}
	        </TabsList>

        {/* TAB 1: THEO DÕI CA TRỰC HÔM NAY (Giữ nguyên như cũ) */}
        <TabsContent value="today" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-6">
	            {isLoading ? (
	              <Card className="border-slate-200 shadow-sm dark:border-slate-700 md:col-span-2">
	                <CardContent className="flex h-32 items-center justify-center text-slate-500">
	                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải lịch làm việc...
	                </CardContent>
	              </Card>
	            ) : todayShifts.map((shift, index) => (
	              <Card key={index} className="shadow-sm border-slate-200 dark:border-slate-700">
                <CardHeader className="bg-slate-50/50 border-b pb-4">
                  <CardTitle className="text-lg text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-blue-600" />
                    {shift.shift}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableBody>
	                      {shift.employees.length > 0 ? shift.employees.map((emp, i) => (
	                        <TableRow key={i}>
                          <TableCell className="flex items-center gap-3 py-4">
                            <Avatar className="h-10 w-10 border bg-blue-100 text-blue-700 font-bold">
                              <AvatarFallback>{emp.avatar}</AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium text-slate-900 dark:text-slate-100">{emp.name}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{emp.role}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex flex-col items-end gap-1">
                              <Badge variant="outline" className={`${emp.status === 'Đã check-in' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 dark:bg-slate-800'}`}>
                                {emp.status}
                              </Badge>
                              <span className="text-xs text-slate-400 font-mono">{emp.time}</span>
                            </div>
                          </TableCell>
                        </TableRow>
	                      )) : (
	                        <TableRow>
	                          <TableCell className="h-24 text-center text-slate-500" colSpan={2}>Không có nhân viên trong ca này.</TableCell>
	                        </TableRow>
	                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
	            ))}
          </div>
        </TabsContent>

        {/* TAB 2: BẢNG LƯỚI PHÂN CA THEO TUẦN (MỚI THÊM) */}
        <TabsContent value="weekly">
          <Card className="shadow-sm border-slate-200 dark:border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between border-b bg-slate-50/50 pb-4">
              <div>
                <CardTitle className="text-lg text-slate-800 dark:text-slate-200">Lịch làm việc tuần này</CardTitle>
                <CardDescription>Tuần 20 (18/05/2026 - 24/05/2026)</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="h-8 w-8"><ChevronLeft className="h-4 w-4" /></Button>
                <span className="text-sm font-medium px-2">Tuần hiện tại</span>
                <Button variant="outline" size="icon" className="h-8 w-8"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table className="min-w-[900px]">
                <TableHeader className="bg-slate-100 dark:bg-slate-800/50">
                  <TableRow>
                    <TableHead className="w-[200px] font-semibold text-slate-700 dark:text-slate-200 border-r">Nhân sự</TableHead>
                    {daysOfWeek.map((day, idx) => (
                      <TableHead key={idx} className="text-center font-semibold text-slate-700 dark:text-slate-200 min-w-[100px] border-r border-slate-100">{day}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
	                <TableBody>
	                  {isLoading ? (
	                    <TableRow>
	                      <TableCell colSpan={8} className="h-32 text-center text-slate-500">
	                        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải lịch làm việc...</span>
	                      </TableCell>
	                    </TableRow>
	                  ) : weeklySchedule.length > 0 ? (
	                    weeklySchedule.map((emp) => (
	                      <TableRow key={emp.id} className="hover:bg-slate-50/50 transition-colors">
	                        <TableCell className="border-r bg-white dark:bg-slate-900 sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
	                          <div className="font-semibold text-slate-900 dark:text-slate-100">{emp.name}</div>
	                          <div className="text-xs text-slate-500 dark:text-slate-400">{emp.role}</div>
	                        </TableCell>
	                        {emp.schedule.map((shift, idx) => (
	                          <TableCell key={idx} className="p-2 border-r border-slate-100 last:border-r-0 align-top">
	                            {renderShiftBadge(shift)}
	                          </TableCell>
	                        ))}
	                      </TableRow>
	                    ))
	                  ) : (
	                    <TableRow>
	                      <TableCell colSpan={8} className="h-32 text-center text-slate-500">
	                        Không tìm thấy lịch làm việc phù hợp với tài khoản hiện tại.
	                      </TableCell>
	                    </TableRow>
	                  )}
	                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CHẤM CÔNG & LƯƠNG (Bảng dữ liệu giữ nguyên) */}
	        {isManager && (
	        <TabsContent value="timesheet">
          <Card className="shadow-sm border-slate-200 dark:border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Bảng lương tháng này</CardTitle>
                <CardDescription>Đã cập nhật tự động đến ngày hôm nay.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                  <TableRow>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Mã NV</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Nhân sự</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-center">Giờ làm</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-right">Mức lương/giờ</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-right">Phụ cấp/Thưởng</TableHead>
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-right">Tổng thực lãnh</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payrollData.map((emp) => (
                    <TableRow key={emp.id} className="hover:bg-slate-50/80">
                      <TableCell className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">{emp.id}</TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900 dark:text-slate-100">{emp.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{emp.role}</div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="font-bold text-slate-700 dark:text-slate-200">{emp.hours}h</div>
                        <div className={`text-[10px] mt-0.5 ${emp.status === 'Thiếu giờ' ? 'text-rose-500' : 'text-emerald-600'}`}>
                          {emp.status}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-slate-600 dark:text-slate-300">{emp.rate}</TableCell>
                      <TableCell className="text-right text-slate-600 dark:text-slate-300">{emp.bonus}</TableCell>
                      <TableCell className="text-right font-bold text-blue-700 text-base">{emp.total}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
	        </TabsContent>
	        )}
      </Tabs>
    </div>
  );
}
