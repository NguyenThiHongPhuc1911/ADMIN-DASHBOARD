import type { Metadata } from "next";
import "./globals.css";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip"; // <-- Thêm import này
import { Toaster } from "@/components/ui/sonner";
import TopHeader from "@/components/top-header";
import { DashboardCacheProvider } from "@/components/dashboard-cache-provider";

export const metadata: Metadata = {
  title: "Admin SmartManager",
  description: "Hệ thống quản lý bán hàng đa kênh",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="font-sans" suppressHydrationWarning>
        {/* Bọc TooltipProvider ở đây */}
        <TooltipProvider>
          <DashboardCacheProvider>
            <SidebarProvider>
              <div className="flex min-h-screen w-full">
                {/* Cột trái: Sidebar */}
                <AppSidebar />

                {/* Cột phải: Header + Content */}
                <main className="flex-1 flex flex-col bg-slate-50/50 dark:bg-background">

                  {/* Header cố định */}
                  <header className="flex h-16 shrink-0 items-center gap-2 border-b border-slate-200 dark:border-border bg-white dark:bg-card px-4 sticky top-0 z-10">
                    <SidebarTrigger className="-ml-1 text-slate-700 dark:text-foreground" />
                    <Separator orientation="vertical" className="mr-2 h-4 dark:bg-border" />
                    <div className="flex-1 font-medium text-slate-700 dark:text-foreground">Trang quản trị hệ thống</div>

                    <TopHeader />
                    {/* Thông tin User */}
                    {/* <div className="flex items-center gap-4">
                    <div className="text-right hidden sm:block">
                      <div className="text-sm font-semibold text-slate-900">Hoàng Phúc</div>
                      <div className="text-xs text-slate-500">Quản lý tổng</div>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold border border-blue-200">
                      P
                    </div>
                  </div> */}
                  </header>

                  {/* Vùng nội dung trang */}
                  <div className="flex-1 overflow-y-auto">
                    {children}
                  </div>
                </main>
              </div>
            </SidebarProvider>
          </DashboardCacheProvider>
        </TooltipProvider>

        {/* DÒNG NÀY ĐỂ KÍCH HOẠT THÔNG BÁO CHO TOÀN BỘ WEB */}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
