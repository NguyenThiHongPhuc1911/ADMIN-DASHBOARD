"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from '@/lib/supabaseClient';
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { UserPlus, Mail, Lock, User, BadgeCheck, Building2, Store, Phone, Eye, EyeOff, Home } from "lucide-react";


export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenNv, setTenNv] = useState("");
  const [phone, setPhone] = useState("");
  const [maNv, setMaNv] = useState("");
  const [address, setAddress] = useState("");
  const [phongBan, setPhongBan] = useState("nvbh");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const emailRedirectTo = `${window.location.origin}/dashboard/login`;

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        data: {
          ma_nv: maNv,
          ten_nv: tenNv,
          so_dien_thoai: phone,
          phong_ban: phongBan,
          dia_chi: address,
        },
      },
    });

    // 2. Kiểm tra nếu Supabase trả về lỗi trực tiếp
    if (authError) {
      if (authError.status === 422 || authError.message.includes("already registered")) {
        toast.error("Email này đã được đăng ký sử dụng trong hệ thống!");
      } else {
        toast.error("Đăng ký thất bại: " + authError.message);
      }
      setIsLoading(false);
      return;
    }

    // 3. Kiểm tra gián tiếp (Cơ chế bảo mật ẩn của Supabase bảo vệ User)
    // Nếu email đã tồn tại, Supabase có thể không trả về authError mà trả về mảng identities rỗng
    if (authData?.user && authData.user.identities?.length === 0) {
      toast.error("Email này đã tồn tại. Vui lòng sử dụng email khác hoặc Đăng nhập!");
      setIsLoading(false);
      return;
    }


    toast.success("Tạo tài khoản thành công, mời bạn đăng nhập!");
    setIsLoading(false);

    // Chờ 1.5 giây cho người dùng đọc thông báo rồi mới chuyển trang
    setTimeout(() => {
      router.push('/dashboard/login');
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-800 p-4">
      <div className="absolute inset-0 bg-blue-600/5 backdrop-blur-sm z-0"></div>

      <Card className="w-full max-w-[460px] z-10 shadow-xl border-slate-200 dark:border-slate-700">
        <CardHeader className="space-y-3 text-center pt-8 pb-6">
          <div className="mx-auto bg-blue-600 w-12 h-12 rounded-xl flex items-center justify-center shadow-lg mb-2">
            <Store className="w-6 h-6 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">SmartManager</CardTitle>
          <CardDescription className="text-slate-500 dark:text-slate-400">
            Tạo tài khoản nhân viên để sử dụng hệ thống
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleRegister}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ma-nv" className="font-medium text-slate-700 dark:text-slate-200">Mã nhân viên</Label>
              <div className="relative">
                <BadgeCheck className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="ma-nv"
                  type="text"
                  placeholder="NV001"
                  className="pl-9"
                  value={maNv}
                  onChange={(e) => setMaNv(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ten-nv" className="font-medium text-slate-700 dark:text-slate-200">Họ và tên</Label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="ten-nv"
                  type="text"
                  placeholder="Nguyen Van A"
                  className="pl-9"
                  value={tenNv}
                  onChange={(e) => setTenNv(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="font-medium text-slate-700 dark:text-slate-200">Email đăng nhập</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="nv@store.com"
                  className="pl-9"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="font-medium text-slate-700 dark:text-slate-200">Số điện thoại</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="phone"
                  type="tel"
                  placeholder="0123456789"
                  className="pl-9"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address" className="font-medium text-slate-700 dark:text-slate-200">Địa chỉ</Label>
              <div className="relative">
                <Home className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="address"
                  type="text"
                  placeholder="123 Đường ABC, Quận XYZ"
                  className="pl-9"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />
              </div>
            </div>


            <div className="space-y-2">
              <Label htmlFor="password" className="font-medium text-slate-700 dark:text-slate-200">Mật khẩu</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="password"
                  // Thay đổi type động dựa theo state showPassword
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="pl-9 pr-10" // Thêm pr-10 để chữ không bị đè lên icon con mắt
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {/* Nút con mắt nằm ở góc phải */}
                <button
                  type="button" // Bắt buộc phải là type="button" để tránh việc click vào bị submit form
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:text-slate-300 focus:outline-none"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>


            <div className="space-y-2">
              <Label htmlFor="phong-ban" className="font-medium text-slate-700 dark:text-slate-200">Bộ phận</Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                <select
                  id="phong-ban"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-9 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={phongBan}
                  onChange={(e) => setPhongBan(e.target.value)}
                >
                  <option value="thu_ngan">Thu ngân</option>
                  <option value="nvbh">NVBH</option>
                  <option value="kho">Kho</option>
                  <option value="quan_ly">Quản lý</option>
                </select>
              </div>
            </div>
          </CardContent>

          <CardFooter className="pb-8 pt-3 flex flex-col gap-4">
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium h-11"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="animate-spin h-4 w-4 border-2 border-white/20 border-t-white rounded-full"></span>
                  Đang tạo tài khoản...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5" /> Tạo tài khoản
                </span>
              )}
            </Button>

            <div className="text-center text-sm text-slate-600 dark:text-slate-300">
              Đã có tài khoản?{" "}
              <Link href="/dashboard/login" className="font-semibold text-blue-600 hover:underline">
                Đăng nhập ngay
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
