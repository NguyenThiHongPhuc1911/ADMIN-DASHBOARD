"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LogOut, User, Settings } from "lucide-react";
import { toast } from "sonner";
import { clearSupabaseAuthStorage, isInvalidRefreshTokenError, supabase } from "@/lib/supabaseClient";
import { clearDashboardCacheStorage } from "@/components/dashboard-cache-provider";

export default function TopHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<{ name: string, role: string, email: string, avatar_url?: string } | null>(null);
  const isAuthPage = pathname === "/dashboard/login" || pathname === "/dashboard/register";

  const syncCurrentUserFromStorage = useCallback(() => {
    const storedUser = localStorage.getItem("currentUser");
    if (!storedUser) return;

    const parsed = JSON.parse(storedUser) as { name: string, role: string, email: string, avatar_url?: string };
    setCurrentUser(parsed);
  }, []);

  useEffect(() => {
    if (isAuthPage) return;

    window.addEventListener("currentUserUpdated", syncCurrentUserFromStorage);
    window.addEventListener("storage", syncCurrentUserFromStorage);

    return () => {
      window.removeEventListener("currentUserUpdated", syncCurrentUserFromStorage);
      window.removeEventListener("storage", syncCurrentUserFromStorage);
    };
  }, [isAuthPage, syncCurrentUserFromStorage]);

  // Hook kiểm tra phiên đăng nhập
  useEffect(() => {
    if (isAuthPage) return;

    queueMicrotask(() => {
      async function validateSession() {
        const storedUser = localStorage.getItem("currentUser");

        if (!storedUser) {
          router.push("/dashboard/login");
          return;
        }

        const { data, error } = await supabase.auth.getSession();

        if (isInvalidRefreshTokenError(error) || !data.session) {
          clearSupabaseAuthStorage();
          localStorage.removeItem("currentUser");
          clearDashboardCacheStorage();
          setCurrentUser(null);
          toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
          router.push("/dashboard/login");
          return;
        }

        const parsed = JSON.parse(storedUser) as { name: string, role: string, email: string, avatar_url?: string };
        if (currentUser?.email !== parsed.email || currentUser?.avatar_url !== parsed.avatar_url) {
          setCurrentUser(parsed);
        }
      }

      void validateSession();
    });
  }, [isAuthPage, router, currentUser?.avatar_url, currentUser?.email]);

  // Ẩn thanh Header nếu đang ở trang auth
  if (isAuthPage) return null;
  // Tránh lỗi mẻ giao diện trong tíc tắc chờ load dữ liệu
  if (!currentUser) return null;

  // Lấy chữ cái đầu tiên của tên làm icon Avatar
  const initial = currentUser.name ? currentUser.name.charAt(0).toUpperCase() : "U";

  // Hàm xử lý Đăng xuất
  const handleLogout = async () => {
  // 1. Gọi lệnh xóa phiên đăng nhập trên hệ thống Supabase Cloud
  const { error } = await supabase.auth.signOut();
  if (error && !isInvalidRefreshTokenError(error)) {
    toast.error("Không thể đăng xuất trên Supabase: " + error.message);
    return;
  }
  
  // 2. Xóa sạch trí nhớ của Trình duyệt
  clearSupabaseAuthStorage();
  localStorage.removeItem("currentUser");
  clearDashboardCacheStorage();
  
  toast.info("Đã đăng xuất an toàn!");
  router.push("/dashboard/login");
};

  return (
    <div className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-card flex items-center justify-between px-6 sticky top-0 z-40 shrink-0">
      {/* Vùng bên trái: Có thể để trống hoặc sau này để thanh Breadcrumb (Trang chủ / Đơn hàng) */}
      <div className="flex-1"></div>

      {/* Vùng bên phải: Nút bấm hiển thị Hồ sơ */}
      <div className="flex items-center gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <div className="flex items-center gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 py-1.5 px-3 rounded-lg transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700">
              {/* Tên và Chức vụ (Giấu đi khi dùng điện thoại màn hình nhỏ) */}
              <div className="text-right hidden md:block">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{currentUser.name}</p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{currentUser.role}</p>
              </div>

              {/* Avatar tròn */}
              <Avatar className="h-10 w-10 border border-blue-100 dark:border-blue-900 bg-blue-50 dark:bg-blue-900/20 shadow-sm">
                {currentUser.avatar_url && <AvatarImage src={currentUser.avatar_url} alt={currentUser.name} />}
                <AvatarFallback className="text-blue-700 dark:text-blue-400 font-bold">{initial}</AvatarFallback>
              </Avatar>
            </div>
          </DropdownMenuTrigger>

          {/* Menu sổ xuống khi click vào tên */}
          <DropdownMenuContent align="end" className="w-56 mt-2">
            <DropdownMenuLabel className="font-normal bg-slate-50 dark:bg-slate-800/50 -mx-1 -mt-1 p-3 mb-1 rounded-t-sm">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-none">{currentUser.name}</p>
                <p className="text-xs leading-none text-slate-500 dark:text-slate-400 mt-1">{currentUser.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {/*  Thay thế đoạn Menu thả xuống cũ bằng đoạn này: */}
            <DropdownMenuItem asChild className="cursor-pointer py-2 focus:bg-slate-100 dark:focus:bg-slate-800">
              <Link href="/dashboard/profile" className="flex items-center w-full text-slate-700 dark:text-slate-200">
                <User className="mr-2 h-4 w-4 text-slate-500 dark:text-slate-400" />
                <span className="font-medium">Hồ sơ cá nhân</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild className="cursor-pointer py-2 focus:bg-slate-100 dark:focus:bg-slate-800">
              <Link href="/dashboard/settings" className="flex items-center w-full text-slate-700 dark:text-slate-200">
                <Settings className="mr-2 h-4 w-4 text-slate-500 dark:text-slate-400" />
                <span className="font-medium">Cài đặt tài khoản</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />

            {/* Nút Logout đỏ */}
            <DropdownMenuItem onClick={handleLogout} className="cursor-pointer py-2 text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:focus:text-rose-400 focus:bg-rose-50 dark:focus:bg-rose-950/50">
              <LogOut className="mr-2 h-4 w-4" />
              <span className="font-medium">Đăng xuất hệ thống</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
