"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Download, TrendingUp, TrendingDown, DollarSign, PackageOpen, CreditCard } from "lucide-react";

// --- MOCK DATA: BIỂU ĐỒ DOANH THU & LỢI NHUẬN THÁNG ---
const performanceData = [
  { date: "01/05", revenue: 15000000, profit: 4500000 },
  { date: "05/05", revenue: 22000000, profit: 7200000 },
  { date: "10/05", revenue: 18000000, profit: 5100000 },
  { date: "15/05", revenue: 35000000, profit: 11000000 }, // Bùng nổ doanh số
  { date: "18/05", revenue: 28000000, profit: 8500000 },
];

// --- MOCK DATA: TOP SẢN PHẨM BÁN CHẠY ---
const topProducts = [
  { id: 1, name: "iPhone 15 Pro Max 256GB", sold: 142, revenue: "4,189,000,000đ", status: "Tăng mạnh", trend: "up" },
  { id: 2, name: "Samsung Galaxy S24 Ultra", sold: 98, revenue: "3,135,000,000đ", status: "Ổn định", trend: "up" },
  { id: 3, name: "Củ sạc Anker 20W Nano Pro", sold: 450, revenue: "157,500,000đ", status: "Bán chạy nhất", trend: "up" },
  { id: 4, name: "Tai nghe AirPods Pro 2", sold: 65, revenue: "354,250,000đ", status: "Giảm nhẹ", trend: "down" },
];

export default function ReportsPage() {
  const formatCurrencyTooltip = (value: number | string | readonly (number | string)[] | undefined) => {
    const rawValue = Array.isArray(value) ? value[0] : value;
    const numericValue = typeof rawValue === "number" ? rawValue : Number(rawValue ?? 0);
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
      Number.isFinite(numericValue) ? numericValue : 0
    );
  };

  return (
    <div className="p-6 space-y-6 bg-slate-50 dark:bg-slate-800/50 min-h-screen">
      {/* HEADER TÙY CHỈNH THỜI GIAN */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Báo cáo & Phân tích</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Đánh giá hiệu quả kinh doanh, doanh thu và lợi nhuận ước tính.</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Select defaultValue="month">
            <SelectTrigger className="w-[160px] bg-white dark:bg-slate-900">
              <SelectValue placeholder="Chọn thời gian" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Hôm nay</SelectItem>
              <SelectItem value="week">Tuần này</SelectItem>
              <SelectItem value="month">Tháng này</SelectItem>
              <SelectItem value="year">Năm nay</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="flex items-center gap-2 bg-white dark:bg-slate-900">
            <Download className="w-4 h-4" /> Xuất báo cáo
          </Button>
        </div>
      </div>

      {/* 4 THẺ CHỈ SỐ KPI CHÍNH */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm border-slate-200 dark:border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Tổng Doanh thu</CardTitle>
            <DollarSign className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">1.25B ₫</div>
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center">
              <TrendingUp className="w-3 h-3 mr-1" /> +15% <span className="text-slate-400 ml-1 font-normal">so với tháng trước</span>
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 dark:border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Lợi nhuận gộp</CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">420M ₫</div>
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center">
              <TrendingUp className="w-3 h-3 mr-1" /> +8% <span className="text-slate-400 ml-1 font-normal">so với tháng trước</span>
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 dark:border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Tỷ suất lợi nhuận (Margin)</CardTitle>
            <TrendingUp className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">33.6%</div>
            <p className="text-xs text-rose-600 font-medium mt-1 flex items-center">
              <TrendingDown className="w-3 h-3 mr-1" /> -1.2% <span className="text-slate-400 ml-1 font-normal">so với tháng trước</span>
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 dark:border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Sản phẩm đã bán</CardTitle>
            <PackageOpen className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">845</div>
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center">
              <TrendingUp className="w-3 h-3 mr-1" /> +22% <span className="text-slate-400 ml-1 font-normal">so với tháng trước</span>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-7">
        {/* BIỂU ĐỒ VÙNG: DOANH THU KÉP LỢI NHUẬN */}
        <Card className="col-span-4 shadow-sm border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle>Biểu đồ Tăng trưởng</CardTitle>
            <CardDescription>So sánh Doanh thu và Lợi nhuận (Tháng 05/2026)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={performanceData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value / 1000000}M`} />
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <Tooltip 
                    formatter={formatCurrencyTooltip}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Area type="monotone" dataKey="revenue" name="Doanh thu" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                  <Area type="monotone" dataKey="profit" name="Lợi nhuận" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorProfit)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* BẢNG TOP SẢN PHẨM */}
        <Card className="col-span-3 shadow-sm border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle>Top Sản phẩm Bán chạy</CardTitle>
            <CardDescription>Sản phẩm mang lại doanh thu cao nhất kỳ này.</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                <TableRow>
                  <TableHead className="pl-6 font-semibold">Tên sản phẩm</TableHead>
                  <TableHead className="text-center font-semibold">Đã bán</TableHead>
                  <TableHead className="pr-6 text-right font-semibold">Doanh thu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.map((item) => (
                  <TableRow key={item.id} className="hover:bg-slate-50/80 border-b-slate-100">
                    <TableCell className="pl-6">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{item.name}</div>
                      <div className="flex items-center gap-1 mt-1">
                        {item.trend === 'up' ? <TrendingUp className="w-3 h-3 text-emerald-500"/> : <TrendingDown className="w-3 h-3 text-rose-500"/>}
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">{item.status}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center font-bold text-slate-700 dark:text-slate-200">{item.sold}</TableCell>
                    <TableCell className="pr-6 text-right font-medium text-blue-700">{item.revenue}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
