"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from '@/lib/supabaseClient';

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    // Cập nhật mật khẩu mới trực tiếp vào hệ thống Auth
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      toast.error("Không thể đổi mật khẩu: " + error.message);
    } else {
      toast.success("Mật khẩu của bạn đã được cập nhật thành công!");
      router.push("/dashboard/login"); // Đổi xong đẩy về trang login
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-800 p-4">
      <Card className="w-full max-w-[400px] shadow-md">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Đặt lại mật khẩu mới</CardTitle>
          <CardDescription>Vui lòng nhập mật khẩu bảo mật mới cho tài khoản của bạn.</CardDescription>
        </CardHeader>
        <form onSubmit={handleUpdatePassword}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">Mật khẩu mới</Label>
              <Input
                id="new-password"
                type="password"
                placeholder="Nhập tối thiểu 6 ký tự..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full bg-blue-600 text-white" disabled={isLoading}>
              {isLoading ? "Đang cập nhật..." : "Xác nhận đổi mật khẩu"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}