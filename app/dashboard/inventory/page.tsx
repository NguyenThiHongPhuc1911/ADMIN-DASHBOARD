"use client";

import { useEffect, useState } from 'react';
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Search, Filter, MoreHorizontal, ArrowDownToLine, ArrowUpFromLine, History, FolderOpen, Edit } from "lucide-react";
import { useDashboardCache } from "@/components/dashboard-cache-provider";

type Product = {
  id: number;
  ten_sp: string | null;
  danhmuc_id: number | string | null;
  gia_ban: number | null;
  ton_kho: number | null;
  hinh_anh: string | string[] | null;
  danh_muc?: {
    ten_danhmuc: string | null;
  } | null;
};

// --- MOCK DATA: LỊCH SỬ NHẬP XUẤT ---
const historyData = [
  { id: "PN-1029", type: "Nhập kho", date: "18/05/2026 08:30", product: "iPhone 15 Pro Max 256GB", quantity: "+50", user: "Phạm Minh Khôi", note: "Nhập hàng đầu tuần" },
  { id: "PX-2041", type: "Xuất kho", date: "17/05/2026 14:15", product: "Tai nghe AirPods Pro 2", quantity: "-2", user: "Trần Thị Minh Tâm", note: "Xuất bán đơn DH-8491" },
  { id: "PN-1028", type: "Nhập kho", date: "15/05/2026 09:00", product: "Củ sạc Anker 20W Nano Pro", quantity: "+200", user: "Phạm Minh Khôi", note: "Nhập bổ sung kho phụ" },
  { id: "PX-2040", type: "Xuất kho", date: "15/05/2026 10:20", product: "Samsung Galaxy S24 Ultra 512GB", quantity: "-1", user: "Lê Hoàng Phúc", note: "Khách mua trực tiếp tại quầy" },
];

type Category = {
  id: number;
  ten_danhmuc: string;
  mo_ta: string | null;
  trang_thai: string | null;
};

export default function InventoryPage() {
  const { getCachedData, isCacheFresh, refreshCacheKey, isHydrated } = useDashboardCache();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [debugInfo, setDebugInfo] = useState("");

  // Các state hỗ trợ tìm kiếm và bộ lọc
  const [searchProduct, setSearchProduct] = useState("");
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [searchHistory, setSearchHistory] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  const exportProducts = () => {
    const rows = products.map((item) => ({
      id: item.id,
      ten_sp: item.ten_sp ?? "",
      danhmuc_id: item.danhmuc_id ?? "",
      gia_ban: item.gia_ban ?? 0,
      ton_kho: item.ton_kho ?? 0,
      hinh_anh: Array.isArray(item.hinh_anh) ? item.hinh_anh.join(" | ") : item.hinh_anh ?? "",
      ma_sku_hien_thi: `SP-${item.id}`,
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows, {
      header: ["id", "ten_sp", "danhmuc_id", "gia_ban", "ton_kho", "hinh_anh", "ma_sku_hien_thi"],
    });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "San pham");
    XLSX.writeFile(workbook, "danh-sach-san-pham.xlsx");
  };

  const importProducts = async (file: File) => {
    setIsImporting(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error("File Excel không có sheet dữ liệu.");
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      if (!rows.length) throw new Error("File không có dòng sản phẩm nào.");

      const payload = rows.map((row, index) => {
        const ten_sp = String(row.ten_sp ?? "").trim();
        const gia_ban = Number(row.gia_ban);
        const ton_kho = Number(row.ton_kho);
        const danhmucRaw = String(row.danhmuc_id ?? "").trim();
        const danhmuc_id = danhmucRaw ? Number(danhmucRaw) : null;
        if (!ten_sp) throw new Error(`Dòng ${index + 2}: thiếu ten_sp.`);
        if (!Number.isFinite(gia_ban) || gia_ban < 0) throw new Error(`Dòng ${index + 2}: gia_ban phải là số không âm.`);
        if (!Number.isInteger(ton_kho) || ton_kho < 0) throw new Error(`Dòng ${index + 2}: ton_kho phải là số nguyên không âm.`);
        if (danhmucRaw && (!Number.isInteger(danhmuc_id) || !categories.some((category) => category.id === danhmuc_id))) {
          throw new Error(`Dòng ${index + 2}: danhmuc_id không khớp danh mục hiện có.`);
        }
        const imageValue = String(row.hinh_anh ?? "").trim();
        return {
          ten_sp,
          danhmuc_id,
          gia_ban,
          ton_kho,
          hinh_anh: imageValue ? imageValue.split("|").map((url) => url.trim()).filter(Boolean) : null,
        };
      });

      const { data, error } = await (await import("@/lib/supabaseClient")).supabase
        .from("san_pham")
        .insert(payload as never)
        .select("id, ten_sp, danhmuc_id, gia_ban, ton_kho, hinh_anh, danh_muc(ten_danhmuc)");
      if (error) throw error;
      const refreshedProducts = await refreshCacheKey<Product>("products");
      setProducts(refreshedProducts);
      toast.success(`Đã nhập ${data?.length ?? payload.length} sản phẩm vào Supabase.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể đọc file Excel.");
    } finally {
      setIsImporting(false);
    }
  };

  useEffect(() => {
    if (!isHydrated) return;

    async function fetchData() {
      const cachedProducts = getCachedData<Product>("products");
      const cachedCategories = getCachedData<Category>("categories");

      if (cachedProducts) {
        setProducts(cachedProducts);
        setDebugInfo(`Cache: ${cachedProducts.length} sản phẩm`);
        setLoading(false);
      }
      if (cachedCategories) {
        setCategories(cachedCategories);
      }

      if (
        cachedProducts &&
        cachedCategories &&
        isCacheFresh("products") &&
        isCacheFresh("categories")
      ) {
        return;
      }

      setLoading(!cachedProducts);
      setErrorMessage("");
      if (!cachedProducts) setDebugInfo("");
      try {
        const [productsData, categoriesData] = await Promise.all([
          refreshCacheKey<Product>("products"),
          refreshCacheKey<Category>("categories"),
        ]);

        setProducts(productsData);
        setCategories(categoriesData);
        setDebugInfo(`Records: ${productsData.length} | URL: ${process.env.NEXT_PUBLIC_SUPABASE_URL?.substring(0, 15)}...`);
        if (productsData.length === 0) {
          setErrorMessage("Kết nối thành công nhưng KHÔNG CÓ DỮ LIỆU SẢN PHẨM. Khả năng cao là do RLS (Row Level Security) đang chặn quyền SELECT.");
        }

      } catch (err) {
        setErrorMessage("Lỗi kết nối nghiêm trọng. Kiểm tra lại Internet hoặc URL Supabase.");
        toast.error("Lỗi tải dữ liệu kho hàng.");
        console.error(err);
      }
      setLoading(false);
    }
    fetchData();
  }, [getCachedData, isCacheFresh, isHydrated, refreshCacheKey]);

  if (loading) return <div className="p-6 text-center text-gray-500">Đang tải dữ liệu kho hàng...</div>;

  // Xử lý bộ lọc checkbox
  const toggleStatus = (status: string) => {
    setStatusFilters(prev => prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]);
  };

  const toggleCategory = (category: string) => {
    setCategoryFilters(prev => prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]);
  };

  const filteredProducts = products.filter((item) => {
    const keyword = searchProduct.toLowerCase();
    const productName = (item.ten_sp ?? "").toLowerCase();
    const matchSearch = productName.includes(keyword) ||
      String(item.id).includes(searchProduct);

    let tinhTrang = "Còn hàng";
    if ((item.ton_kho ?? 0) <= 0) tinhTrang = "Hết hàng";
    else if ((item.ton_kho ?? 0) <= 5) tinhTrang = "Sắp hết";

    const matchStatus = statusFilters.length === 0 || statusFilters.includes(tinhTrang);
    const productCategory = item.danh_muc?.ten_danhmuc ? item.danh_muc.ten_danhmuc : (item.danhmuc_id ? `DM-${item.danhmuc_id}` : "Chưa phân loại");
    const matchCategory = categoryFilters.length === 0 || categoryFilters.includes(productCategory);

    return matchSearch && matchStatus && matchCategory;
  });

  const availableCategories = Array.from(
    new Set(products.map((item) => item.danh_muc?.ten_danhmuc ? item.danh_muc.ten_danhmuc : (item.danhmuc_id ? `DM-${item.danhmuc_id}` : "Chưa phân loại")))
  );

  const filteredHistory = historyData.filter((record) => {
    const query = searchHistory.toLowerCase();
    return record.id.toLowerCase().includes(query) || record.product.toLowerCase().includes(query);
  });

  return (
    <div className="p-6 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Quản lý Kho hàng</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Quản lý danh sách sản phẩm thực tế từ Supabase.</p>
          {!loading && (
            <p className="text-xs text-slate-400 mt-1">Đã tải {products.length} sản phẩm</p>
          )}
          {debugInfo && (
            <p className="text-xs text-blue-600 mt-1 break-all">{debugInfo}</p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2" onClick={exportProducts}>
            <ArrowDownToLine className="w-4 h-4" /> Xuất file
          </Button>

          <Dialog>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white">
                <Plus className="w-4 h-4" /> Thêm sản phẩm
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Thêm Sản phẩm Mới</DialogTitle>
                <DialogDescription>Điền thông tin chi tiết để thêm sản phẩm vào kho.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right font-medium">Tên SP</Label>
                  <Input id="name" placeholder="VD: iPhone 15 Pro Max" className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="sku" className="text-right font-medium">Mã SKU</Label>
                  <Input id="sku" placeholder="VD: IP15-PRM-256" className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="category" className="text-right font-medium">Danh mục</Label>
                  <div className="col-span-3">
                    <Select>
                      <SelectTrigger><SelectValue placeholder="Chọn danh mục" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="phone">Điện thoại di động</SelectItem>
                        <SelectItem value="accessory">Phụ kiện công nghệ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild><Button variant="outline">Hủy bỏ</Button></DialogClose>
                <Button className="bg-blue-600 text-white" onClick={() => toast.success("Đã lưu sản phẩm mới!")}>Lưu sản phẩm</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="products" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="products">Danh sách Sản phẩm</TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-1"><History className="w-4 h-4" /> Lịch sử Nhập/Xuất</TabsTrigger>
          <TabsTrigger value="categories" className="flex items-center gap-1"><FolderOpen className="w-4 h-4" /> Danh mục</TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="space-y-4">
          {/* SEARCH & FILTER BAR */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Tìm theo tên sản phẩm hoặc mã SKU..."
                className="pl-9 bg-slate-50 dark:bg-slate-800/50"
                value={searchProduct}
                onChange={(e) => setSearchProduct(e.target.value)}
              />
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="flex items-center gap-2 text-slate-600 dark:text-slate-300 w-full sm:w-auto shrink-0 relative">
                    <Filter className="w-4 h-4" /> Bộ lọc
                    {(statusFilters.length > 0 || categoryFilters.length > 0) && (
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                      </span>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Trạng thái tồn kho</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem checked={statusFilters.includes("Còn hàng")} onCheckedChange={() => toggleStatus("Còn hàng")}>Còn hàng</DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={statusFilters.includes("Sắp hết")} onCheckedChange={() => toggleStatus("Sắp hết")}>Sắp hết</DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={statusFilters.includes("Hết hàng")} onCheckedChange={() => toggleStatus("Hết hàng")}>Hết hàng</DropdownMenuCheckboxItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Danh mục</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {availableCategories.length > 0 ? (
                    availableCategories.map((category) => (
                      <DropdownMenuCheckboxItem
                        key={category}
                        checked={categoryFilters.includes(category)}
                        onCheckedChange={() => toggleCategory(category)}
                      >
                        {category}
                      </DropdownMenuCheckboxItem>
                    ))
                  ) : (
                    <DropdownMenuItem disabled>Chưa có danh mục</DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button variant="secondary" className="relative flex items-center gap-2 text-emerald-700 bg-emerald-100 hover:bg-emerald-200" disabled={isImporting}>
                <ArrowDownToLine className="w-4 h-4" /> {isImporting ? "Đang nhập..." : "Nhập Excel"}
                <input type="file" accept=".xlsx,.xls" aria-label="Chọn file Excel sản phẩm" className="absolute inset-0 cursor-pointer opacity-0" disabled={isImporting} onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importProducts(file);
                  event.currentTarget.value = "";
                }} />
              </Button>
              <Button variant="secondary" className="flex items-center gap-2 text-rose-700 bg-rose-100 hover:bg-rose-200"><ArrowUpFromLine className="w-4 h-4" /> Xuất kho</Button>
            </div>
          </div>

          {/* TABLE PRODUCTS */}
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            {errorMessage && (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {errorMessage}
              </div>
            )}
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                <TableRow>
                  <TableHead className="w-[100px] font-semibold text-slate-700 dark:text-slate-200">Hình ảnh</TableHead>
                  <TableHead className="w-[150px] font-semibold text-slate-700 dark:text-slate-200">Mã SKU</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Tên sản phẩm</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Danh mục</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-right">Giá bán</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-right">Tồn kho</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-center">Trạng thái</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((item) => {
                    let currentStatus = "Còn hàng";
                    let variant = "success";
                    if ((item.ton_kho ?? 0) <= 0) { currentStatus = "Hết hàng"; variant = "destructive"; }
                    else if ((item.ton_kho ?? 0) <= 5) { currentStatus = "Sắp hết"; variant = "warning"; }

                    const productImages = Array.isArray(item.hinh_anh)
                      ? item.hinh_anh
                      : item.hinh_anh
                        ? [item.hinh_anh]
                        : [];

                    const skuCode = `SP-${item.id}`;
                    const categoryName = item.danh_muc?.ten_danhmuc ? item.danh_muc.ten_danhmuc : (item.danhmuc_id ? `DM-${item.danhmuc_id}` : "Chưa phân loại");

                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/80">
                        <TableCell>
                          <div className="w-10 h-10 rounded border overflow-hidden bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center">
                            {productImages.length > 0 ? (
                              <img src={productImages[0]} alt={item.ten_sp ?? "Product image"} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] text-slate-400">No Image</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400" title={skuCode}>
                          {skuCode.length > 12 ? `${skuCode.substring(0, 12)}...` : skuCode}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900 dark:text-slate-100">{item.ten_sp || "Chưa có tên"}</TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-300" title={categoryName}>
                          {categoryName.length > 12 ? `${categoryName.substring(0, 12)}...` : categoryName}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-slate-700 dark:text-slate-200">
                          {Number(item.gia_ban || 0).toLocaleString('vi-VN')}đ
                        </TableCell>
                        <TableCell className="text-right font-bold text-slate-700 dark:text-slate-200">
                          {item.ton_kho ?? 0}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className={`${variant === 'success' && 'bg-emerald-100 text-emerald-700 border-emerald-200'} ${variant === 'warning' && 'bg-amber-100 text-amber-700 border-amber-200'} ${variant === 'destructive' && 'bg-rose-100 text-rose-700 border-rose-200'}`}>
                            {currentStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem>Chỉnh sửa sản phẩm</DropdownMenuItem>
                              <DropdownMenuItem className="text-rose-600">Xóa sản phẩm</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-slate-500 dark:text-slate-400">Không tìm thấy sản phẩm trong cơ sở dữ liệu.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 2: LỊCH SỬ NHẬP XUẤT (Giữ nguyên) */}
        <TabsContent value="history">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-semibold text-slate-800 dark:text-slate-200">Biến động kho gần đây</h3>
              <div className="relative w-72">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input type="text" placeholder="Tìm mã phiếu..." className="pl-9 bg-white dark:bg-slate-900 h-8 text-sm" value={searchHistory} onChange={(e) => setSearchHistory(e.target.value)} />
              </div>
            </div>
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                <TableRow>
                  <TableHead className="w-[100px] font-semibold text-slate-700 dark:text-slate-200">Mã Phiếu</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Thời gian</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Loại</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Sản phẩm</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-center">Số lượng</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Người thao tác</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHistory.map((record, index) => (
                  <TableRow key={index} className="hover:bg-slate-50/80">
                    <TableCell className="font-mono text-sm font-semibold text-slate-700 dark:text-slate-200">{record.id}</TableCell>
                    <TableCell className="text-sm text-slate-500 dark:text-slate-400">{record.date}</TableCell>
                    <TableCell><span className={`text-xs font-medium px-2 py-1 rounded-md ${record.type === 'Nhập kho' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{record.type}</span></TableCell>
                    <TableCell className="font-medium text-slate-900 dark:text-slate-100">{record.product}</TableCell>
                    <TableCell className="text-center font-bold text-lg"><span className={record.quantity.includes('+') ? 'text-emerald-600' : 'text-rose-600'}>{record.quantity}</span></TableCell>
                    <TableCell className="text-sm text-slate-600 dark:text-slate-300">{record.user}</TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400">{record.note}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 3: DANH MỤC (Giữ nguyên) */}
        <TabsContent value="categories">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-semibold text-slate-800 dark:text-slate-200">Phân loại hàng hóa</h3>
              <Dialog>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white"><Plus className="w-4 h-4 mr-1" /> Thêm danh mục</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Tạo Danh mục Mới</DialogTitle></DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="space-y-2"><Label htmlFor="cat-name">Tên danh mục</Label><Input id="cat-name" placeholder="VD: Laptop Gaming" /></div>
                    <div className="space-y-2"><Label htmlFor="cat-desc">Mô tả ngắn</Label><Input id="cat-desc" placeholder="Ghi chú..." /></div>
                  </div>
                  <DialogFooter><DialogClose asChild><Button variant="outline">Hủy</Button></DialogClose><Button onClick={() => toast.success("Đã thêm danh mục mới!")}>Lưu danh mục</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                <TableRow>
                  <TableHead className="w-[100px] font-semibold text-slate-700 dark:text-slate-200">Mã DM</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Tên danh mục</TableHead>
                  {/* <TableHead className="font-semibold text-slate-700 dark:text-slate-200">Mô tả</TableHead> */}
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-center">Số lượng SP</TableHead>
                  {/* <TableHead className="font-semibold text-slate-700 dark:text-slate-200 text-center">Trạng thái</TableHead> */}
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.length > 0 ? (
                  categories.map((cat) => {
                    const count = products.filter(p => p.danhmuc_id === cat.id).length;
                    const status = cat.trang_thai || 'Hoạt động';
                    const categoryCode = `DM-${cat.id}`.substring(0, 7);
                    return (
                      <TableRow key={cat.id} className="hover:bg-slate-50/80">
                        <TableCell className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400" title={`DM-${cat.id}`}>{categoryCode}</TableCell>
                        <TableCell className="font-bold text-slate-900 dark:text-slate-100">{cat.ten_danhmuc || "Chưa có tên"}</TableCell>
                        {/* <TableCell className="text-sm text-slate-500 dark:text-slate-400">{cat.mo_ta || "Không có mô tả"}</TableCell> */}
                        <TableCell className="text-center font-semibold text-slate-700 dark:text-slate-200">{count}</TableCell>
                        {/* <TableCell className="text-center">
                          <Badge variant="outline" className={status === 'Hoạt động' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}>
                            {status}
                          </Badge>
                        </TableCell> */}
                        <TableCell className="text-right"><Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-50"><Edit className="w-4 h-4" /></Button></TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500 dark:text-slate-400">Không tìm thấy danh mục trong cơ sở dữ liệu.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
