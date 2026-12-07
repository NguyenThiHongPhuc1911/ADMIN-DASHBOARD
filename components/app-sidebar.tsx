"use client";

import { 
  LayoutDashboard, Box, ShoppingCart, MessageSquare, 
  Calendar, ShieldCheck, BarChart3, Wrench, Users, Megaphone, Smartphone
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader
} from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import Link from "next/link";

// Danh sách Menu dựa trên 8 tính năng bạn yêu cầu
const menuItems = [
  { title: "Tổng quan", url: "/", icon: LayoutDashboard },
  { title: "Quản lý Kho", url: "/dashboard/inventory", icon: Box },
  { title: "Đơn hàng", url: "/dashboard/orders", icon: ShoppingCart },
  { title: "Banner khuyến mãi", url: "/dashboard/banners", icon: Megaphone },
  { title: "Màn hình welcome", url: "/dashboard/welcome", icon: Smartphone },
  { title: "Tin nhắn", url: "/dashboard/messages", icon: MessageSquare },
  { title: "Lịch làm việc", url: "/dashboard/schedule", icon: Calendar },
  { title: "Phân quyền", url: "/dashboard/roles", icon: ShieldCheck },
  { title: "Bảo hành", url: "/dashboard/warranty", icon: Wrench },
  { title: "Báo cáo", url: "/dashboard/reports", icon: BarChart3 },
  { title: "Danh sách", url: "/dashboard/lists", icon: Users },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2 font-bold text-xl text-blue-600">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
            Q
          </div>
          <span className="group-data-[collapsible=icon]:hidden">SmartManager</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu chính</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton 
                    asChild 
                    isActive={pathname === item.url}
                    tooltip={item.title}
                  >
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
