"use client";

import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Camera, Save, Loader2 } from "lucide-react";
import { supabase } from '@/lib/supabaseClient';

// Thêm trường avatar_url vào kiểu dữ liệu User
interface UserType {
  id?: string;
  name: string;
  role: string;
  email: string;
  phone?: string;
  address?: string;
  avatar_url?: string; // Thêm dòng này
}

type EmployeeProfileRow = {
  ten_nv: string | null;
  phong_ban: string | null;
  so_dien_thoai: string | null;
  dia_chi: string | null;
  avatar_url: string | null;
};

export default function ProfilePage() {
  const [user, setUser] = useState<UserType | null>(null);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false); // State loading cho tải ảnh
  const fileInputRef = useRef<HTMLInputElement>(null); // Ref để kích hoạt ô chọn tệp ẩn

  useEffect(() => {
    const fetchRealtimeData = async () => {
      const storedUser = localStorage.getItem("currentUser");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);

        if (parsed.id) {
	          const { data: dbData, error } = await supabase.from("nhan_vien")
            .select("*")
            .eq("id", parsed.id)
            .single();

	          if (!error && dbData) {
	            const employee = dbData as unknown as EmployeeProfileRow;
	            setUser({
	              id: parsed.id,
	              email: parsed.email,
	              name: employee.ten_nv || parsed.name,
	              role: employee.phong_ban || parsed.role,
	              phone: employee.so_dien_thoai || "",
	              address: employee.dia_chi || "",
	              avatar_url: employee.avatar_url || "" // Lấy avatar_url từ DB
	            });
	            setPhone(employee.so_dien_thoai || "");
	            setAddress(employee.dia_chi || "");
            return;
          }
        }
        setUser(parsed);
        setPhone(parsed.phone || "");
        setAddress(parsed.address || "");
      }
    };
    fetchRealtimeData();
  }, []);

  // --- LOGIC XỬ LÝ TẢI ẢNH ĐẠI DIỆN ---
  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user?.id) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chỉ tải lên tệp ảnh!');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Kích thước ảnh tối đa là 2MB!');
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading('Đang tải ảnh lên...');

    try {
      const fileExt = file.name.split('.').pop();
      // Đặt tên file gọn gàng trong storage
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;

      // 1. Tải tệp lên Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: true // Nếu trùng thì ghi đè lên luôn
        });

      if (uploadError) throw uploadError;

      // 2. Lấy URL công khai chính xác
      const { data } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      const publicUrl = data.publicUrl;
      console.log("Link ảnh công khai tạo ra là: ", publicUrl);

      // 3. Cập nhật URL ảnh vào bảng dữ liệu nhan_vien
	      const { error: updateError } = await supabase.from("nhan_vien")
        .update({ avatar_url: publicUrl } as never) // Kiểm tra đúng tên cột trên Supabase của bạn nhé
        .eq("id", user.id);

      if (updateError) {
        console.error("Lỗi cập nhật bảng nhan_vien:", updateError);
        throw new Error("Không thể cập nhật URL vào bảng Nhân viên: " + updateError.message);
      }

      // 4. Đồng bộ giao diện và bộ nhớ tạm localStorage
	      const updatedUser = { ...user, avatar_url: publicUrl };
	      localStorage.setItem("currentUser", JSON.stringify(updatedUser));
	      window.dispatchEvent(new Event("currentUserUpdated"));
	      setUser(updatedUser);

      toast.dismiss(toastId);
      toast.success('Cập nhật ảnh đại diện thành công!');

	    } catch (error) {
	      toast.dismiss(toastId);
	      toast.error(error instanceof Error ? error.message : 'Lỗi tải ảnh thất bại');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // --- LOGIC CŨ: LƯU THÔNG TIN CÁ NHÂN ---
  const handleSaveProfile = async () => {
    if (!user?.id) {
      toast.error("Không tìm thấy ID người dùng!");
      return;
    }
    setIsLoading(true);
	    const { error } = await supabase.from("nhan_vien")
	      .update({ so_dien_thoai: phone, dia_chi: address } as never)
      .eq("id", user.id);

    if (error) {
      toast.error("Lỗi cập nhật: " + error.message);
    } else {
      const updatedUser = { ...user, phone, address };
      localStorage.setItem("currentUser", JSON.stringify(updatedUser));
      setUser(updatedUser);
      toast.success("Đã cập nhật hồ sơ cá nhân thành công!");
    }
    setIsLoading(false);
  };

  if (!user) return null;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Hồ sơ của tôi</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Quản lý thông tin cá nhân và định danh trên hệ thống.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Cột trái: Ảnh đại diện - NÂNG CẤP TẠI ĐÂY */}
        <Card className="md:col-span-1 border-slate-200 dark:border-slate-700 shadow-sm h-fit">
          <CardContent className="p-6 flex flex-col items-center text-center">
            {/* Vùng ảnh đại diện có thể bấm vào */}
            <div className="relative group mb-4">
              <Avatar className="h-32 w-32 border-4 border-white shadow-md bg-blue-50">
                {/* 1. HIỂN THỊ ẢNH TỪ URL DỘNG */}
                <AvatarImage src={user.avatar_url} alt={user.name} />
                <AvatarFallback className="text-5xl font-bold text-blue-600">
                  {user.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>

              {/* 2. NÚT BẤM ẨN ĐỂ KÍCH HOẠT CHỌN TỆP */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                disabled={isUploading}
              >
                {isUploading ? (
                  <Loader2 className="text-white w-8 h-8 animate-spin" />
                ) : (
                  <Camera className="text-white w-8 h-8" />
                )}
              </button>

              {/* 3. Ô INPUT FILE ẨN */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleAvatarUpload}
                accept="image/*" // Chỉ chấp nhận tệp ảnh
                className="hidden"
              />
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{user.name}</h2>
            <p className="text-sm font-medium text-blue-600 mt-1">{user.role}</p>
            <div className="w-full h-px bg-slate-100 dark:bg-slate-800 my-4"></div>

            {/* Nút bấm tải ảnh rõ ràng hơn bên dưới ảnh đại diện */}
            <Button
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
              {isUploading ? 'Đang tải...' : 'Thay đổi ảnh đại diện'}
            </Button>
          </CardContent>
        </Card>

        {/* Cột phải: Form chỉnh sửa (Giữ nguyên) */}
        <Card className="md:col-span-2 border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader>
            <CardTitle>Thông tin cơ bản</CardTitle>
            <CardDescription>Cập nhật số điện thoại và địa chỉ để tiện liên lạc nội bộ.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Họ và tên</Label>
                <Input defaultValue={user.name} disabled className="bg-slate-50 dark:bg-slate-800/50" />
              </div>
              <div className="space-y-2">
                <Label>Email đăng nhập (Không thể sửa)</Label>
                <Input defaultValue={user.email} disabled className="bg-slate-50 dark:bg-slate-800/50" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Số điện thoại di động</Label>
                <Input type="tel" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Chức vụ / Phòng ban</Label>
                <Input defaultValue={user.role} disabled className="bg-slate-50 dark:bg-slate-800/50" />
              </div>

            </div>
            <div className="space-y-2">
              <Label>Địa chỉ liên hệ</Label>
              <Input placeholder="Nhập địa chỉ..." value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="pt-4 flex justify-end">
              <Button className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2" onClick={handleSaveProfile} disabled={isLoading}>
                <Save className="w-4 h-4" /> {isLoading ? "Đang lưu..." : "Lưu thông tin"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
