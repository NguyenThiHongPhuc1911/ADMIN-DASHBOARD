"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ShieldAlert, KeyRound, BellRing, MonitorSmartphone, Loader2, Sun, Moon } from "lucide-react";
import { supabase } from '@/lib/supabaseClient';

export default function SettingsPage() {
  // --- STATE BẢO MẬT (ĐỔI MẬT KHẨU) ---
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // --- STATE THÔNG BÁO ---
  const [notifyNewOrder, setNotifyNewOrder] = useState(true);
  const [notifyLowStock, setNotifyLowStock] = useState(true);
  const [notifySystemUpdate, setNotifySystemUpdate] = useState(false);

  // --- STATE GIAO DIỆN (THEME) ---
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Khởi tạo giao diện dựa vào cấu hình cũ lưu trong máy (localStorage)
  useEffect(() => {
    const savedTheme = localStorage.getItem("app-theme") as "light" | "dark" | null;
    if (savedTheme) {
      setTheme(savedTheme);
      if (savedTheme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, []);

  // --- LOGIC 1: XỬ LÝ ĐỔI MẬT KHẨU TRÊN SUPABASE ---
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    // Kiểm tra dữ liệu đầu vào cơ bản
    if (!newPassword || !confirmPassword) {
      toast.error("Vui lòng điền đầy đủ thông tin mật khẩu mới!");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Mật khẩu mới phải có độ dài tối thiểu từ 6 ký tự trở lên!");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp với mật khẩu mới!");
      return;
    }

    setIsUpdatingPassword(true);
    const toastId = toast.loading("Đang cập nhật mật khẩu mới lên hệ thống...");

    try {
      // Gọi API cập nhật thông tin User hiện tại của Supabase
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      toast.success("Thay đổi mật khẩu tài khoản thành công!");
      // Xóa sạch các ô nhập liệu sau khi thành công
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast.error("Lỗi cập nhật mật khẩu: " + error.message);
    } finally {
      toast.dismiss(toastId);
      setIsUpdatingPassword(false);
    }
  };

  // --- LOGIC 2: LƯU CẤU HÌNH THÔNG BÁO ---
  const handleSaveNotifications = () => {
    // Mô phỏng lưu cấu hình cài đặt thông báo (Có thể phát triển lưu vào localStorage hoặc DB nếu cần)
    toast.success("Cấu hình tùy chọn nhận thông báo thành công!");

    // Tạo thông báo thử nghiệm dựa trên các mục được bật để người dùng dễ hình dung
    setTimeout(() => {
      if (notifyNewOrder) {
        toast.info("Thông báo hệ thống: Có 1 đơn hàng mới đang chờ duyệt từ chi nhánh bán lẻ!", { duration: 5000 });
      }
    }, 1000);

    setTimeout(() => {
      if (notifyLowStock) {
        toast.warning("Cảnh báo kho: Sản phẩm 'Áo sơ mi lụa' số lượng tồn kho còn dưới 5!", { duration: 5000 });
      }
    }, 2500);
  };

  // --- LOGIC 3: CHUYỂN ĐỔI GIAO DIỆN SÁNG / TỐI ---
  const toggleTheme = (targetTheme: "light" | "dark") => {
    setTheme(targetTheme);
    localStorage.setItem("app-theme", targetTheme);

    if (targetTheme === "dark") {
      document.documentElement.classList.add("dark");
      toast.success("Đã chuyển sang chế độ nền tối!");
    } else {
      document.documentElement.classList.remove("dark");
      toast.success("Đã chuyển sang chế độ nền sáng!");
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 text-slate-900 dark:text-slate-100 dark:text-slate-100 transition-colors duration-200">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 dark:text-white">Cài đặt hệ thống</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-400 mt-1">Quản lý bảo mật, thông báo và tùy chỉnh giao diện cá nhân.</p>
      </div>

      <Tabs defaultValue="security" className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-6 h-fit items-stretch bg-slate-200/50 dark:bg-slate-800 rounded-lg p-1">
          <TabsTrigger value="security" className="flex items-center justify-center gap-2 data-[state=active]:bg-white dark:bg-slate-900 dark:data-[state=active]:bg-slate-700 dark:text-slate-300 py-2.5 rounded">
            <KeyRound className="w-4 h-4" /> Bảo mật
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center justify-center gap-2 data-[state=active]:bg-white dark:bg-slate-900 dark:data-[state=active]:bg-slate-700 dark:text-slate-300 py-2.5 rounded">
            <BellRing className="w-4 h-4" /> Thông báo
          </TabsTrigger>
          <TabsTrigger value="appearance" className="flex items-center justify-center gap-2 data-[state=active]:bg-white dark:bg-slate-900 dark:data-[state=active]:bg-slate-700 dark:text-slate-300 py-2.5 rounded">
            <MonitorSmartphone className="w-4 h-4" /> Giao diện
          </TabsTrigger>
        </TabsList>

        {/* ================= TAB 1: BẢO MẬT (ĐỔI MẬT KHẨU) ================= */}
        <TabsContent value="security">
          <Card className="border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm">
            <CardHeader>
              <CardTitle className="text-slate-900 dark:text-slate-100 dark:text-white">Đổi mật khẩu tài khoản</CardTitle>
              <CardDescription className="dark:text-slate-400">Đảm bảo mật khẩu của bạn có độ dài phù hợp để tránh rủi ro bảo mật.</CardDescription>
            </CardHeader>
            <form onSubmit={handleUpdatePassword}>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="current-password">Mật khẩu hiện tại</Label>
                  <Input
                    id="current-password"
                    type="password"
                    placeholder="••••••••"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="dark:bg-slate-800 dark:border-slate-700"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-password">Mật khẩu mới</Label>
                  <Input
                    id="new-password"
                    type="password"
                    placeholder="Tối thiểu 6 ký tự..."
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="dark:bg-slate-800 dark:border-slate-700"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Xác nhận mật khẩu mới</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    placeholder="Nhập lại mật khẩu mới..."
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="dark:bg-slate-800 dark:border-slate-700"
                  />
                </div>
              </CardContent>
              <CardFooter className="border-t border-slate-100 dark:border-slate-800 pt-4 flex justify-end">
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
                  disabled={isUpdatingPassword}
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang xử lý...
                    </>
                  ) : (
                    "Cập nhật mật khẩu"
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </TabsContent>

        {/* ================= TAB 2: THÔNG BÁO HỆ THỐNG ================= */}
        <TabsContent value="notifications">
          <Card className="border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm">
            <CardHeader>
              <CardTitle className="text-slate-900 dark:text-slate-100 dark:text-white">Cấu hình nhận thông báo nhanh</CardTitle>
              <CardDescription className="dark:text-slate-400">Chọn các loại hoạt động bạn muốn nhận thông báo đẩy tức thời trên màn hình điều khiển.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-3 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-800/40">
                <div className="space-y-0.5">
                  <Label className="text-base font-semibold text-slate-800 dark:text-slate-200 dark:text-slate-200">Thông báo Đơn hàng mới cần duyệt</Label>
                  <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-400">Đẩy thông báo ngay khi có đơn hàng mới từ các quầy bán lẻ hoặc kênh trực tuyến tạo thành công.</p>
                </div>
                <Switch
                  checked={notifyNewOrder}
                  onCheckedChange={setNotifyNewOrder}
                />
              </div>

              <div className="flex items-center justify-between p-3 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-800/40">
                <div className="space-y-0.5">
                  <Label className="text-base font-semibold text-amber-600 dark:text-amber-400">Cảnh báo sản phẩm sắp hết hàng</Label>
                  <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-400">Hệ thống tự quét và đưa ra cảnh báo khẩn cấp khi số lượng tồn kho của mặt hàng thấp dưới định mức an toàn.</p>
                </div>
                <Switch
                  checked={notifyLowStock}
                  onCheckedChange={setNotifyLowStock}
                />
              </div>

              <div className="flex items-center justify-between p-3 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-800/40">
                <div className="space-y-0.5">
                  <Label className="text-base font-semibold text-slate-800 dark:text-slate-200 dark:text-slate-200">Cập nhật hệ thống & Log nhân viên</Label>
                  <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-400">Nhận tin báo định kỳ về lịch bảo trì hoặc có biến động nhân sự lớn trong cửa hàng.</p>
                </div>
                <Switch
                  checked={notifySystemUpdate}
                  onCheckedChange={setNotifySystemUpdate}
                />
              </div>
            </CardContent>
            <CardFooter className="border-t border-slate-100 dark:border-slate-800 pt-4 flex justify-end">
              <Button onClick={handleSaveNotifications} className="bg-blue-600 hover:bg-blue-700 text-white">
                Lưu cài đặt thông báo
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* ================= TAB 3: GIAO DIỆN SÁNG / TỐI (DARK MODE) ================= */}
        <TabsContent value="appearance">
          <Card className="border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm">
            <CardHeader>
              <CardTitle className="text-slate-900 dark:text-slate-100 dark:text-white">Chủ đề giao diện</CardTitle>
              <CardDescription className="dark:text-slate-400">Tùy chỉnh màu sắc hệ thống theo sở thích cá nhân để tối ưu trải nghiệm làm việc.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-6">
                {/* Lựa chọn Chế độ sáng */}
                <div
                  onClick={() => toggleTheme("light")}
                  className={`border-2 rounded-xl p-3 cursor-pointer transition-all w-44 ${theme === "light"
                      ? "border-blue-600 bg-blue-50/40 dark:bg-slate-800 shadow-md"
                      : "border-slate-200 dark:border-slate-700 dark:border-slate-800 hover:border-slate-300 dark:border-slate-600 bg-slate-50/30"
                    }`}
                >
                  <div className="w-full h-24 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-inner flex flex-col gap-2 p-3">
                    <div className="w-full h-3 bg-slate-200 rounded"></div>
                    <div className="w-2/3 h-3 bg-blue-100 rounded"></div>
                    <div className="w-1/2 h-2 bg-slate-100 dark:bg-slate-800 rounded"></div>
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-3 font-semibold text-sm text-slate-700 dark:text-slate-200 dark:text-slate-300">
                    <Sun className="w-4 h-4 text-amber-500" /> Chế độ Sáng
                  </div>
                </div>

                {/* Lựa chọn Chế độ tối */}
                <div
                  onClick={() => toggleTheme("dark")}
                  className={`border-2 rounded-xl p-3 cursor-pointer transition-all w-44 ${theme === "dark"
                      ? "border-blue-500 bg-slate-800 shadow-md"
                      : "border-slate-200 dark:border-slate-700 dark:border-slate-800 hover:border-slate-300 dark:border-slate-600 bg-slate-50/30"
                    }`}
                >
                  <div className="w-full h-24 bg-slate-950 rounded-lg border border-slate-800 shadow-inner flex flex-col gap-2 p-3">
                    <div className="w-full h-3 bg-slate-800 rounded"></div>
                    <div className="w-2/3 h-3 bg-slate-700 rounded"></div>
                    <div className="w-1/2 h-2 bg-slate-800 rounded"></div>
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-3 font-semibold text-sm text-slate-700 dark:text-slate-200 dark:text-slate-300">
                    <Moon className="w-4 h-4 text-blue-400" /> Chế độ Tối
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}