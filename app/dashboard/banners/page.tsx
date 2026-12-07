"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/lib/supabaseClient";
import { cn } from "@/lib/utils";
import { useDashboardCache } from "@/components/dashboard-cache-provider";
import {
  ExternalLink,
  ImagePlus,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

const MAX_BANNERS = 4;
const BANNER_BUCKET = "banner";

type Banner = {
  id: number;
  image_url: string;
  target_link: string | null;
  display_order: number | null;
  is_active: boolean | null;
  created_at: string;
};

type BannerDraft = {
  target_link: string;
  display_order: string;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;

  if (typeof error === "object" && error !== null) {
    const maybeError = error as {
      message?: unknown;
      error?: unknown;
      error_description?: unknown;
      details?: unknown;
      hint?: unknown;
      statusCode?: unknown;
    };
    const mainMessage =
      typeof maybeError.message === "string"
        ? maybeError.message
        : typeof maybeError.error_description === "string"
          ? maybeError.error_description
          : typeof maybeError.error === "string"
            ? maybeError.error
            : "";
    const details = typeof maybeError.details === "string" ? maybeError.details : "";
    const hint = typeof maybeError.hint === "string" ? maybeError.hint : "";
    const statusCode = typeof maybeError.statusCode === "string" ? `Mã lỗi ${maybeError.statusCode}` : "";

    return [mainMessage, details, hint, statusCode].filter(Boolean).join(" - ") || JSON.stringify(error);
  }

  return typeof error === "string" ? error : "Đã có lỗi không xác định";
};

export default function BannersPage() {
  const { getCachedData, isCacheFresh, refreshCacheKey, setCachedData, isHydrated } = useDashboardCache();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [drafts, setDrafts] = useState<Record<number, BannerDraft>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetLink, setTargetLink] = useState("");
  const [displayOrder, setDisplayOrder] = useState("0");

  const sortedBanners = useMemo(
    () => [...banners].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [banners]
  );
  const activeCount = banners.filter((banner) => banner.is_active).length;
  const canAddMore = banners.length < MAX_BANNERS;

  const applyBanners = useCallback((nextBanners: Banner[]) => {
    setBanners(nextBanners);
    setDrafts(
      nextBanners.reduce<Record<number, BannerDraft>>((acc, banner) => {
        acc[banner.id] = {
          target_link: banner.target_link ?? "",
          display_order: String(banner.display_order ?? 0),
        };
        return acc;
      }, {})
    );
  }, []);

  const fetchBanners = useCallback(async () => {
    setIsLoading(true);

    try {
      const nextBanners = await refreshCacheKey<Banner>("banners");
      applyBanners(nextBanners);
    } catch (error) {
      toast.error("Không thể tải danh sách banner: " + getErrorMessage(error));
    }

    setIsLoading(false);
  }, [applyBanners, refreshCacheKey]);

  useEffect(() => {
    if (!isHydrated) return;

    queueMicrotask(() => {
      const cachedBanners = getCachedData<Banner>("banners");
      if (cachedBanners) {
        applyBanners(cachedBanners);
        setIsLoading(false);
      }
      if (cachedBanners && isCacheFresh("banners")) return;
      void fetchBanners();
    });
  }, [applyBanners, fetchBanners, getCachedData, isCacheFresh, isHydrated]);

  const resetUploadForm = () => {
    setSelectedFile(null);
    setTargetLink("");
    setDisplayOrder(String(banners.length + 1));
  };

  const handleOpenDialog = (open: boolean) => {
    setIsDialogOpen(open);
    if (open) {
      setDisplayOrder(String(banners.length + 1));
      return;
    }
    resetUploadForm();
  };

  const handleUploadBanner = async () => {
    if (!canAddMore) {
      toast.error("Carousel chỉ cho phép tối đa 4 ảnh banner.");
      return;
    }
    if (!selectedFile) {
      toast.error("Vui lòng chọn ảnh banner trước khi tải lên.");
      return;
    }
    if (!selectedFile.type.startsWith("image/")) {
      toast.error("File banner phải là định dạng ảnh.");
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      toast.error("Ảnh banner nên nhỏ hơn 5MB để tải nhanh trên trang bán hàng.");
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading("Đang tải ảnh banner lên Supabase Storage...");

    try {
      const fileExtension = selectedFile.name.split(".").pop() ?? "jpg";
      const safeName = selectedFile.name
        .replace(/\.[^/.]+$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const filePath = `carousel/${Date.now()}-${safeName || "banner"}.${fileExtension}`;

      const { error: uploadError } = await supabase.storage
        .from(BANNER_BUCKET)
        .upload(filePath, selectedFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from(BANNER_BUCKET).getPublicUrl(filePath);
      const normalizedLink = targetLink.trim() || null;
      const parsedOrder = Number.parseInt(displayOrder, 10);

      const { error: insertError } = await supabase.from("banner").insert({
        image_url: publicUrlData.publicUrl,
        target_link: normalizedLink,
        display_order: Number.isFinite(parsedOrder) ? parsedOrder : banners.length + 1,
        is_active: true,
      } as never);

      if (insertError) {
        await supabase.storage.from(BANNER_BUCKET).remove([filePath]);
        throw insertError;
      }

      toast.success("Đã thêm banner khuyến mãi vào carousel.");
      setIsDialogOpen(false);
      resetUploadForm();
      await fetchBanners();
    } catch (error) {
      toast.error("Lỗi tải banner: " + getErrorMessage(error));
    } finally {
      toast.dismiss(toastId);
      setIsUploading(false);
    }
  };

  const handleToggleActive = async (banner: Banner, checked: boolean) => {
    const { error } = await supabase
      .from("banner")
      .update({ is_active: checked } as never)
      .eq("id", banner.id);

    if (error) {
      toast.error("Không thể cập nhật trạng thái: " + error.message);
      return;
    }

    const nextBanners = banners.map((item) => (item.id === banner.id ? { ...item, is_active: checked } : item));
    setBanners(nextBanners);
    setCachedData("banners", nextBanners);
    toast.success(checked ? "Banner đã được bật hiển thị." : "Banner đã được ẩn khỏi carousel.");
  };

  const handleDraftChange = (bannerId: number, field: keyof BannerDraft, value: string) => {
    setDrafts((current) => ({
      ...current,
      [bannerId]: {
        ...current[bannerId],
        [field]: value,
      },
    }));
  };

  const handleSaveBanner = async (banner: Banner) => {
    const draft = drafts[banner.id];
    if (!draft) return;

    const parsedOrder = Number.parseInt(draft.display_order, 10);
    const { error } = await supabase
      .from("banner")
      .update({
        target_link: draft.target_link.trim() || null,
        display_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      } as never)
      .eq("id", banner.id);

    if (error) {
      toast.error("Không thể lưu banner: " + error.message);
      return;
    }

    toast.success("Đã cập nhật thông tin banner.");
    await fetchBanners();
  };

  const getStoragePathFromUrl = (imageUrl: string) => {
    const marker = `/storage/v1/object/public/${BANNER_BUCKET}/`;
    const markerIndex = imageUrl.indexOf(marker);
    if (markerIndex === -1) return null;
    return decodeURIComponent(imageUrl.slice(markerIndex + marker.length));
  };

  const handleDeleteBanner = async (banner: Banner) => {
    const { error } = await supabase.from("banner").delete().eq("id", banner.id);

    if (error) {
      toast.error("Không thể xóa banner: " + error.message);
      return;
    }

    const storagePath = getStoragePathFromUrl(banner.image_url);
    if (storagePath) {
      await supabase.storage.from(BANNER_BUCKET).remove([storagePath]);
    }

    toast.success("Đã xóa banner khỏi carousel.");
    await fetchBanners();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
              <Megaphone className="h-4 w-4" />
              Carousel trang bán hàng
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Quản lý banner khuyến mãi</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Tải lên tối đa 4 ảnh banner, sắp xếp thứ tự và gắn link điều hướng cho từng chương trình.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={fetchBanners} disabled={isLoading} className="gap-2">
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
              Làm mới
            </Button>

            <Dialog open={isDialogOpen} onOpenChange={handleOpenDialog}>
              <DialogTrigger asChild>
                <Button className="gap-2 bg-blue-600 text-white hover:bg-blue-700" disabled={!canAddMore}>
                  <Plus className="h-4 w-4" />
                  Thêm banner
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[560px]">
                <DialogHeader>
                  <DialogTitle>Thêm ảnh banner</DialogTitle>
                  <DialogDescription>
                    Ảnh sẽ được upload lên Supabase Storage bucket {BANNER_BUCKET} rồi lưu vào bảng banner.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="banner-image">Ảnh banner</Label>
                    <label
                      htmlFor="banner-image"
                      className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-500 dark:hover:bg-blue-950/30"
                    >
                      <Upload className="h-8 w-8 text-blue-500" />
                      <div>
                        <p className="font-medium text-slate-800 dark:text-slate-100">
                          {selectedFile ? selectedFile.name : "Chọn ảnh từ máy"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Khuyến nghị ảnh ngang, dưới 5MB để carousel tải nhanh.
                        </p>
                      </div>
                    </label>
                    <Input
                      id="banner-image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                    <div className="space-y-2">
                      <Label htmlFor="target-link">Link điều hướng</Label>
                      <Input
                        id="target-link"
                        placeholder="https://... hoặc /san-pham-sale"
                        value={targetLink}
                        onChange={(event) => setTargetLink(event.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="display-order">Thứ tự</Label>
                      <Input
                        id="display-order"
                        type="number"
                        min="0"
                        value={displayOrder}
                        onChange={(event) => setDisplayOrder(event.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    onClick={handleUploadBanner}
                    disabled={isUploading || !canAddMore}
                    className="gap-2 bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                    Tải lên
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <CardTitle>Đang sử dụng</CardTitle>
              <CardDescription>Số ảnh banner đã lưu trong carousel.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{banners.length} / {MAX_BANNERS}</div>
            </CardContent>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <CardTitle>Đang hiển thị</CardTitle>
              <CardDescription>Chỉ các banner đang bật mới xuất hiện ngoài trang bán hàng.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-600">{activeCount}</div>
            </CardContent>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <CardTitle>Storage bucket</CardTitle>
              <CardDescription>Nơi lưu file ảnh sau khi upload.</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="outline" className="h-7 rounded-md border-blue-200 bg-blue-50 px-3 text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300">
                {BANNER_BUCKET}
              </Badge>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: MAX_BANNERS }).map((_, index) => {
            const banner = sortedBanners[index];
            return (
              <Card key={banner?.id ?? index} className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                {banner ? (
                  <>
                    <div className="aspect-[16/7] overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img src={banner.image_url} alt={`Banner khuyến mãi ${index + 1}`} className="h-full w-full object-cover" />
                    </div>
                    <CardContent className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline">Vị trí {index + 1}</Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            banner.is_active
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-500"
                          )}
                        >
                          {banner.is_active ? "Đang hiện" : "Đang ẩn"}
                        </Badge>
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {banner.target_link || "Chưa gắn link điều hướng"}
                      </p>
                    </CardContent>
                  </>
                ) : (
                  <div className="flex aspect-[16/9] flex-col items-center justify-center gap-2 bg-slate-100 text-slate-400 dark:bg-slate-900">
                    <ImagePlus className="h-7 w-7" />
                    <span className="text-sm font-medium">Slot trống</span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <CardHeader>
            <CardTitle>Danh sách banner</CardTitle>
            <CardDescription>Chỉnh link điều hướng, thứ tự hiển thị và trạng thái carousel.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/60">
                <TableRow>
                  <TableHead>Ảnh</TableHead>
                  <TableHead>Link điều hướng</TableHead>
                  <TableHead className="w-32 min-w-32 text-center">Thứ tự</TableHead>
                  <TableHead className="text-center">Hiển thị</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-500" />
                      Đang tải danh sách banner...
                    </TableCell>
                  </TableRow>
                ) : sortedBanners.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                      Chưa có banner nào. Hãy thêm ảnh đầu tiên cho chương trình khuyến mãi.
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedBanners.map((banner) => (
                    <TableRow key={banner.id}>
                      <TableCell>
                        <div className="h-16 w-28 overflow-hidden rounded-md border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                          <img src={banner.image_url} alt={`Banner ${banner.id}`} className="h-full w-full object-cover" />
                        </div>
                      </TableCell>
                      <TableCell className="min-w-72">
                        <div className="flex items-center gap-2">
                          <Input
                            value={drafts[banner.id]?.target_link ?? ""}
                            onChange={(event) => handleDraftChange(banner.id, "target_link", event.target.value)}
                            placeholder="https://... hoặc /duong-dan"
                            className="min-w-64"
                          />
                          {banner.target_link && (
                            <Button variant="ghost" size="icon" asChild>
                              <a href={banner.target_link} target="_blank" rel="noreferrer" aria-label="Mở link banner">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="w-32 min-w-32">
                        <Input
                          type="number"
                          value={drafts[banner.id]?.display_order ?? "0"}
                          onChange={(event) => handleDraftChange(banner.id, "display_order", event.target.value)}
                          className="mx-auto w-20 text-center"
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={Boolean(banner.is_active)}
                          onCheckedChange={(checked) => handleToggleActive(banner, checked)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" className="gap-2" onClick={() => handleSaveBanner(banner)}>
                            <Save className="h-4 w-4" />
                            Lưu
                          </Button>
                          <Button variant="outline" size="sm" className="gap-2 text-rose-600 hover:text-rose-700" onClick={() => handleDeleteBanner(banner)}>
                            <Trash2 className="h-4 w-4" />
                            Xóa
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
