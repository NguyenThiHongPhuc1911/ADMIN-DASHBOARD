"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { ShieldCheck, Lock, Mail, Store } from "lucide-react";
import { clearSupabaseAuthStorage, isInvalidRefreshTokenError, supabase } from '@/lib/supabaseClient';
import { clearDashboardCacheStorage } from "@/components/dashboard-cache-provider";

type EmployeeRow = {
  id: string;
  ma_nv: string | null;
  ten_nv: string;
  phong_ban: string;
  avatar_url: string | null;
  email?: string | null;
};

type EmployeeQuery = {
  select: (columns: string) => {
    eq: (column: string, value: string) => {
      single: () => Promise<{ data: EmployeeRow | null; error: { message: string } | null }>;
    };
  };
};

const nhanVienQuery = () => supabase.from("nhan_vien") as unknown as EmployeeQuery;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Lắng nghe sự kiện đăng nhập tự động khi người dùng click link từ Email
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        const { data, error: dbError } = await nhanVienQuery()
          .select("*")
          .eq("id", session.user.id)
          .single();

        if (!dbError && data) {
          clearDashboardCacheStorage();
          localStorage.setItem("currentUser", JSON.stringify({
            id: data.id,
            name: data.ten_nv,
            role: data.phong_ban,
            email: session.user.email,
            avatar_url: data.avatar_url ?? ""
          }));

          if (["ban_le", "nvbh", "thu_ngan"].includes(data.phong_ban)) {
            router.push("/dashboard/orders");
          } else if (["kho_bai", "kho"].includes(data.phong_ban)) {
            router.push("/dashboard/inventory");
          } else {
            router.push("/");
          }
        }
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [router]);

  // Thay thế hàm handleLogin cũ bằng logic Supabase này:
  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    clearSupabaseAuthStorage();
    const normalizedEmail = email.trim().toLowerCase();

    const { data: employeeByEmail } = await supabase
      .from("nhan_vien")
      .select("id, ma_nv, ten_nv, email, phong_ban")
      .ilike("email", normalizedEmail)
      .maybeSingle() as unknown as { data: EmployeeRow | null };

    // 1. Đăng nhập vào hệ thống Auth Supabase
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (authError) {
      if (isInvalidRefreshTokenError(authError)) {
        clearSupabaseAuthStorage();
        toast.error("Phiên đăng nhập cũ đã hỏng. Mình đã xóa token cũ, vui lòng bấm đăng nhập lại.");
      } else if (authError.message.toLowerCase().includes("invalid login credentials")) {
        if (employeeByEmail) {
          const employeeName = employeeByEmail.ten_nv ?? normalizedEmail;
          toast.error("Hồ sơ nhân viên có tồn tại, nhưng Supabase Auth từ chối đăng nhập.", {
            description: `${employeeName}: mật khẩu có thể không đúng, tài khoản Auth bị xóa/khóa, hoặc mật khẩu đã được đổi. Hãy thử Quên mật khẩu để đặt lại.`,
          });
        } else {
          toast.error("Email hoặc mật khẩu không đúng, hoặc tài khoản này chưa được tạo trong Supabase Auth.", {
            description: "Không tìm thấy email này trong bảng nhân viên. Hãy kiểm tra lại email hoặc tạo tài khoản ở trang Đăng ký.",
          });
        }
      } else {
        toast.error("Đăng nhập thất bại: " + authError.message);
      }
      setIsLoading(false);
      return;
    }

    const user = authData.user;
    if (user) {
      // 2. Chạy sang bảng nhan_vien để check xem tài khoản này có quyền gì
      const { data: employee, error: dbError } = await nhanVienQuery()
        .select("*")
        .eq("id", user.id)
        .single(); // Lấy ra đúng 1 hàng duy nhất khớp ID

      if (dbError || !employee) {
        toast.error("Tài khoản này không thuộc hệ thống nhân sự nội bộ!");
        await supabase.auth.signOut(); // Đăng xuất ngay lập tức vì không có quyền truy cập
        setIsLoading(false);
        return;
      }

      // 3. Lưu thông tin quyền hạn vào localStorage để các trang khác sử dụng nhanh
      clearDashboardCacheStorage();
      localStorage.setItem("currentUser", JSON.stringify({
        id: employee.id,
        name: employee.ten_nv,
        role: employee.phong_ban, // Lấy phòng ban làm Role phân quyền
        email: user.email,
        avatar_url: employee.avatar_url ?? ""
      }));

      toast.success(`Xin chào ${employee.ten_nv}!`);

      // 4. KIỂM TRA PHÂN QUYỀN ĐỂ ĐIỀU HƯỚNG TRANG ĐÍCH (RBAC)
      if (["ban_le", "nvbh", "thu_ngan"].includes(employee.phong_ban)) {
        router.push("/dashboard/orders"); // Nhân viên bán hàng chỉ cho vào trang Đơn hàng
      } else if (["kho_bai", "kho"].includes(employee.phong_ban)) {
        router.push("/dashboard/inventory"); // Nhân viên kho đẩy thẳng vào trang Quản lý kho
      } else {
        router.push("/"); // Quản lý chung thì vào thẳng Dashboard tổng quan
      }
    }
    setIsLoading(false);
  };

  // KHOANH VÙNG LOGIC MỚI: XỬ LÝ GỬI EMAIL QUÊN MẬT KHẨU
  const handleForgotPassword = async () => {
    if (!email) {
      toast.error("Vui lòng nhập Email đăng nhập ở ô phía dưới trước khi bấm quên mật khẩu!");
      return;
    }

    const toastId = toast.loading("Đang gửi yêu cầu đặt lại mật khẩu đến Gmail...");

    // Gọi hàm reset mật khẩu từ Supabase Auth
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // Đường dẫn trang web điều hướng người dùng đến để gõ mật khẩu mới sau khi họ click link trong mail
      redirectTo: `${window.location.origin}/dashboard/update-password`,
    });

    toast.dismiss(toastId);

    if (error) {
      toast.error("Lỗi gửi mail: " + error.message);
    } else {
      toast.success("Một liên kết đặt lại mật khẩu đã được gửi thành công vào Gmail của bạn!");
    }
  };

  return (
    // Bọc toàn màn hình để che đi Sidebar (giả sử layout chưa tách Route Groups)
    <div className="fixed inset-0 z-50 min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-800 p-4">
      <div className="absolute inset-0 bg-blue-600/5 backdrop-blur-sm z-0"></div>

      <Card className="w-full max-w-[420px] z-10 shadow-xl border-slate-200 dark:border-slate-700">
        <CardHeader className="space-y-3 text-center pt-8 pb-6">
          <div className="mx-auto bg-blue-600 w-12 h-12 rounded-xl flex items-center justify-center shadow-lg mb-2">
            <Store className="w-6 h-6 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">SmartManager</CardTitle>
          <CardDescription className="text-slate-500 dark:text-slate-400">
            Hệ thống quản trị bán lẻ đa kênh
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleLogin}>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="font-medium text-slate-700 dark:text-slate-200">Email đăng nhập</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@store.com"
                  className="pl-9"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="font-medium text-slate-700 dark:text-slate-200">Mật khẩu</Label>
                {/* ĐÃ SỬA: Chuyển thẻ 'a' cũ thành một nút Button kích hoạt hàm quên mật khẩu */}
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-blue-600 hover:underline focus:outline-none"
                >
                  Quên mật khẩu?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  className="pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Bảng gợi ý tài khoản test (Có thể xóa khi làm xong) */}
            {/* <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Tài khoản thử nghiệm:</p>
              <p>Quản lý: <b>admin@store.com</b> / Pass: <b>123</b></p>
              <p>Thu ngân: <b>staff@store.com</b> / Pass: <b>123</b></p>
            </div> */}
          </CardContent>

          <CardFooter className="pb-8 pt-2 flex flex-col gap-4">
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium h-11"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="animate-spin h-4 w-4 border-2 border-white/20 border-t-white rounded-full"></span>
                  Đang xác thực...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" /> Đăng nhập hệ thống
                </span>
              )}
            </Button>

            <div className="text-center text-sm text-slate-600 dark:text-slate-300">
              Chưa có tài khoản?{" "}
              <Link href="/dashboard/register" className="font-semibold text-blue-600 hover:underline">
                Đăng ký ngay
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
