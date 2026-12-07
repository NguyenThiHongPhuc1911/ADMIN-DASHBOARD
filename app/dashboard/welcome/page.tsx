"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/lib/supabaseClient";
import { cn } from "@/lib/utils";
import { useDashboardCache } from "@/components/dashboard-cache-provider";
import { ImagePlus, Loader2, RefreshCw, Save, Smartphone, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

const WELCOME_BUCKET = "welcome";
const INTRO_SLOTS = 3;

type ScreenType = "welcome" | "intro";

type WelcomeScreen = {
  id: number;
  image_url: string;
  title: string | null;
  subtitle: string | null;
  button_text: string | null;
  screen_type: ScreenType | string | null;
  display_order: number | null;
  is_active: boolean | null;
  created_at: string;
  updated_at: string | null;
};

type IntroDraft = {
  title: string;
  subtitle: string;
  is_active: boolean;
  file: File | null;
};

const defaultTitle = "Welcome to So Vintage!";
const defaultSubtitle = "Nơi dành cho tín đồ thời trang";
const defaultButtonText = "Bắt đầu";

const defaultIntroDraft = (slot: number): IntroDraft => ({
  title: `Intro ${slot}`,
  subtitle: "",
  is_active: true,
  file: null,
});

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

const buildIntroDrafts = (introScreens: WelcomeScreen[]) => {
  return Array.from({ length: INTRO_SLOTS }).reduce<Record<number, IntroDraft>>((acc, _, index) => {
    const slot = index + 1;
    const intro = introScreens.find((item) => (item.display_order ?? 0) === slot);

    acc[slot] = {
      title: intro?.title ?? `Intro ${slot}`,
      subtitle: intro?.subtitle ?? "",
      is_active: intro?.is_active ?? true,
      file: null,
    };

    return acc;
  }, {});
};

export default function WelcomePage() {
  const { getCachedData, isCacheFresh, refreshCacheKey, isHydrated } = useDashboardCache();
  const [screens, setScreens] = useState<WelcomeScreen[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savingIntroSlot, setSavingIntroSlot] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState(defaultTitle);
  const [subtitle, setSubtitle] = useState(defaultSubtitle);
  const [buttonText, setButtonText] = useState(defaultButtonText);
  const [isActive, setIsActive] = useState(true);
  const [introDrafts, setIntroDrafts] = useState<Record<number, IntroDraft>>(
    buildIntroDrafts([])
  );

  const welcome = useMemo(
    () => screens.find((screen) => (screen.screen_type ?? "welcome") === "welcome") ?? null,
    [screens]
  );

  const introScreens = useMemo(
    () =>
      screens
        .filter((screen) => screen.screen_type === "intro")
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [screens]
  );

  const previewImage = useMemo(() => {
    if (selectedFile) return URL.createObjectURL(selectedFile);
    return welcome?.image_url ?? "";
  }, [selectedFile, welcome?.image_url]);

  const getIntroBySlot = (slot: number) => {
    return introScreens.find((intro) => (intro.display_order ?? 0) === slot) ?? null;
  };

  const getIntroPreview = (slot: number) => {
    const draftFile = introDrafts[slot]?.file;
    if (draftFile) return URL.createObjectURL(draftFile);
    return getIntroBySlot(slot)?.image_url ?? "";
  };

  const applyWelcomeScreens = useCallback((nextScreens: WelcomeScreen[]) => {
    const nextWelcome =
      nextScreens.find((screen) => (screen.screen_type ?? "welcome") === "welcome") ?? null;
    const nextIntroScreens = nextScreens.filter((screen) => screen.screen_type === "intro");

    setScreens(nextScreens);
    setTitle(nextWelcome?.title ?? defaultTitle);
    setSubtitle(nextWelcome?.subtitle ?? defaultSubtitle);
    setButtonText(nextWelcome?.button_text ?? defaultButtonText);
    setIsActive(nextWelcome?.is_active ?? true);
    setSelectedFile(null);
    setIntroDrafts(buildIntroDrafts(nextIntroScreens));
  }, []);

  const fetchWelcomeScreens = useCallback(async () => {
    setIsLoading(true);

    try {
      const nextScreens = await refreshCacheKey<WelcomeScreen>("welcomeScreens");
      applyWelcomeScreens(nextScreens);
    } catch (error) {
      toast.error("Không thể tải màn hình welcome: " + getErrorMessage(error));
    }

    setIsLoading(false);
  }, [applyWelcomeScreens, refreshCacheKey]);

  useEffect(() => {
    if (!isHydrated) return;

    queueMicrotask(() => {
      const cachedScreens = getCachedData<WelcomeScreen>("welcomeScreens");
      if (cachedScreens) {
        applyWelcomeScreens(cachedScreens);
        setIsLoading(false);
      }
      if (cachedScreens && isCacheFresh("welcomeScreens")) return;
      void fetchWelcomeScreens();
    });
  }, [applyWelcomeScreens, fetchWelcomeScreens, getCachedData, isCacheFresh, isHydrated]);

  useEffect(() => {
    if (!selectedFile || !previewImage) return;

    return () => {
      URL.revokeObjectURL(previewImage);
    };
  }, [previewImage, selectedFile]);

  const getStoragePathFromUrl = (imageUrl: string) => {
    const marker = `/storage/v1/object/public/${WELCOME_BUCKET}/`;
    const markerIndex = imageUrl.indexOf(marker);
    if (markerIndex === -1) return null;
    return decodeURIComponent(imageUrl.slice(markerIndex + marker.length));
  };

  const uploadImage = async (file: File, folder: string) => {
    if (!file.type.startsWith("image/")) {
      throw new Error("File phải là định dạng ảnh.");
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new Error("Ảnh nên nhỏ hơn 8MB để ứng dụng tải nhanh hơn.");
    }

    const fileExtension = file.name.split(".").pop() ?? "jpg";
    const safeName = file.name
      .replace(/\.[^/.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const filePath = `${folder}/${Date.now()}-${safeName || folder}.${fileExtension}`;

    const { error: uploadError } = await supabase.storage
      .from(WELCOME_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data: publicUrlData } = supabase.storage.from(WELCOME_BUCKET).getPublicUrl(filePath);
    return {
      publicUrl: publicUrlData.publicUrl,
      filePath,
    };
  };

  const handleSaveWelcome = async () => {
    setIsSaving(true);
    const toastId = toast.loading(selectedFile ? "Đang upload ảnh welcome..." : "Đang lưu cấu hình welcome...");
    let uploadedPath: string | null = null;
    let nextImageUrl = welcome?.image_url ?? null;

    try {
      if (selectedFile) {
        const uploaded = await uploadImage(selectedFile, "welcome");
        uploadedPath = uploaded.filePath;
        nextImageUrl = uploaded.publicUrl;
      }

      if (!nextImageUrl) {
        toast.error("Vui lòng chọn ảnh welcome trước khi lưu.");
        return;
      }

      const payload = {
        image_url: nextImageUrl,
        title: title.trim() || defaultTitle,
        subtitle: subtitle.trim() || null,
        button_text: buttonText.trim() || defaultButtonText,
        screen_type: "welcome",
        display_order: 0,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };

      const query = welcome
        ? supabase.from("welcome_screen").update(payload as never).eq("id", welcome.id)
        : supabase.from("welcome_screen").insert(payload as never);
      const { error } = await query;

      if (error) {
        if (uploadedPath) {
          await supabase.storage.from(WELCOME_BUCKET).remove([uploadedPath]);
        }
        throw error;
      }

      const oldStoragePath =
        selectedFile && welcome?.image_url ? getStoragePathFromUrl(welcome.image_url) : null;
      if (oldStoragePath) {
        await supabase.storage.from(WELCOME_BUCKET).remove([oldStoragePath]);
      }

      toast.success("Đã lưu ảnh welcome cho ứng dụng.");
      await fetchWelcomeScreens();
    } catch (error) {
      toast.error("Lỗi lưu welcome: " + getErrorMessage(error));
    } finally {
      toast.dismiss(toastId);
      setIsSaving(false);
    }
  };

  const updateIntroDraft = (slot: number, value: Partial<IntroDraft>) => {
    setIntroDrafts((current) => ({
      ...current,
      [slot]: {
        ...(current[slot] ?? defaultIntroDraft(slot)),
        ...value,
      },
    }));
  };

  const handleSelectIntroFiles = (files: FileList | null) => {
    if (!files?.length) return;

    const selectedFiles = Array.from(files).slice(0, INTRO_SLOTS);
    setIntroDrafts((current) => {
      const nextDrafts = { ...current };

      selectedFiles.forEach((file, index) => {
        const slot = index + 1;
        nextDrafts[slot] = {
          ...(nextDrafts[slot] ?? defaultIntroDraft(slot)),
          file,
        };
      });

      return nextDrafts;
    });

    if (files.length > INTRO_SLOTS) {
      toast.info("Chỉ lấy 3 ảnh đầu tiên cho Intro 1, 2, 3.");
    }
  };

  const handleSaveAllIntros = async () => {
    setSavingIntroSlot(0);
    const toastId = toast.loading("Đang lưu 3 ảnh intro...");
    const uploadedPaths: string[] = [];
    const oldPathsToRemove: string[] = [];

    try {
      for (const slot of Array.from({ length: INTRO_SLOTS }, (_, index) => index + 1)) {
        const draft = introDrafts[slot] ?? defaultIntroDraft(slot);
        const currentIntro = getIntroBySlot(slot);
        let nextImageUrl = currentIntro?.image_url ?? null;

        if (draft.file) {
          const uploaded = await uploadImage(draft.file, "intro");
          uploadedPaths.push(uploaded.filePath);
          nextImageUrl = uploaded.publicUrl;

          if (currentIntro?.image_url) {
            const oldPath = getStoragePathFromUrl(currentIntro.image_url);
            if (oldPath) oldPathsToRemove.push(oldPath);
          }
        }

        if (!nextImageUrl) {
          throw new Error(`Vui lòng chọn ảnh cho intro ${slot}.`);
        }

        const payload = {
          image_url: nextImageUrl,
          title: draft.title.trim() || `Intro ${slot}`,
          subtitle: draft.subtitle.trim() || null,
          button_text: null,
          screen_type: "intro",
          display_order: slot,
          is_active: draft.is_active,
          updated_at: new Date().toISOString(),
        };

        const { error: deleteExistingError } = await supabase
          .from("welcome_screen")
          .delete()
          .eq("screen_type", "intro")
          .eq("display_order", slot);

        if (deleteExistingError) throw deleteExistingError;

        const { error: insertError } = await supabase
          .from("welcome_screen")
          .insert(payload as never);

        if (insertError) throw insertError;
      }

      if (oldPathsToRemove.length) {
        await supabase.storage.from(WELCOME_BUCKET).remove(oldPathsToRemove);
      }

      toast.success("Đã lưu tất cả ảnh intro.");
      await fetchWelcomeScreens();
    } catch (error) {
      if (uploadedPaths.length) {
        await supabase.storage.from(WELCOME_BUCKET).remove(uploadedPaths);
      }
      toast.error("Lỗi lưu intro: " + getErrorMessage(error));
    } finally {
      toast.dismiss(toastId);
      setSavingIntroSlot(null);
    }
  };

  const handleDeleteScreen = async (screen: WelcomeScreen, successMessage: string) => {
    setIsSaving(true);
    const { error } = await supabase.from("welcome_screen").delete().eq("id", screen.id);

    if (error) {
      toast.error("Không thể xóa ảnh: " + error.message);
      setIsSaving(false);
      return;
    }

    const storagePath = getStoragePathFromUrl(screen.image_url);
    if (storagePath) {
      await supabase.storage.from(WELCOME_BUCKET).remove([storagePath]);
    }

    toast.success(successMessage);
    await fetchWelcomeScreens();
    setIsSaving(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
              <Smartphone className="h-4 w-4" />
              Ảnh mở đầu ứng dụng
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Quản lý màn hình welcome</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Phân loại ảnh welcome chính và 3 ảnh intro trong cùng bảng welcome_screen để app gọi độc lập.
            </p>
          </div>

          <Button variant="outline" onClick={fetchWelcomeScreens} disabled={isLoading} className="gap-2">
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
            Làm mới
          </Button>
        </div>

        <div className="space-y-6">
          <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>Ảnh welcome chính</CardTitle>
                  <CardDescription>Bên trái là mô phỏng trên app, bên phải là ảnh và nội dung hiển thị.</CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "h-7 rounded-md px-3",
                    isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-500"
                  )}
                >
                  {isActive ? "Đang bật" : "Đang tắt"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
                <div className="mx-auto aspect-[9/16] max-h-[560px] w-full max-w-[320px] overflow-hidden rounded-[28px] border border-slate-200 bg-slate-900 shadow-xl dark:border-slate-700">
                  <div className="relative h-full w-full">
                    {previewImage ? (
                      <img src={previewImage} alt="Preview màn hình welcome" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-slate-100 text-slate-400 dark:bg-slate-800">
                        <ImagePlus className="h-10 w-10" />
                        <span className="text-sm font-medium">Chưa có ảnh welcome</span>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 via-black/35 to-transparent" />
                    <div className="absolute inset-x-6 bottom-10 text-center text-white">
                      <h2 className="text-3xl font-bold leading-tight">{title || defaultTitle}</h2>
                      <p className="mt-4 text-lg font-medium text-white/85">{subtitle || defaultSubtitle}</p>
                      <div className="mt-14 rounded-full border-2 border-white/90 px-8 py-4 text-xl font-bold">
                        {buttonText || defaultButtonText}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="welcome-image">Ảnh welcome</Label>
                    <label
                      htmlFor="welcome-image"
                      className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-blue-500 dark:hover:bg-blue-950/30"
                    >
                      <Upload className="h-8 w-8 text-blue-500" />
                      <div>
                        <p className="font-medium text-slate-800 dark:text-slate-100">
                          {selectedFile ? selectedFile.name : "Chọn ảnh dọc cho màn hình welcome"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Khuyến nghị ảnh dọc 9:16, kích thước dưới 8MB.
                        </p>
                      </div>
                    </label>
                    <Input
                      id="welcome-image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="welcome-title">Title</Label>
                      <Input id="welcome-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder={defaultTitle} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="welcome-button">Nút hành động</Label>
                      <Input id="welcome-button" value={buttonText} onChange={(event) => setButtonText(event.target.value)} placeholder={defaultButtonText} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="welcome-subtitle">Subtitle</Label>
                    <Input id="welcome-subtitle" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder={defaultSubtitle} />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                    <div>
                      <Label className="text-base font-semibold">Hiển thị trên app</Label>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Tắt công tắc này nếu muốn app dùng màn hình mặc định.
                      </p>
                    </div>
                    <Switch checked={isActive} onCheckedChange={setIsActive} />
                  </div>

                  <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:justify-end">
                    <Button
                      variant="outline"
                      onClick={() => welcome && handleDeleteScreen(welcome, "Đã xóa ảnh welcome.")}
                      disabled={!welcome || isSaving}
                      className="gap-2 text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Xóa
                    </Button>
                    <Button onClick={handleSaveWelcome} disabled={isSaving} className="gap-2 bg-blue-600 text-white hover:bg-blue-700">
                      {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Lưu welcome
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <CardTitle>3 ảnh intro</CardTitle>
              <CardDescription>Preview 3 màn intro nằm cạnh nhau, bên dưới là chọn ảnh và nội dung từng slot.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="overflow-x-auto pb-2">
                  <div className="grid min-w-[720px] grid-cols-3 gap-6 md:min-w-0">
                  {Array.from({ length: INTRO_SLOTS }).map((_, index) => {
                    const slot = index + 1;
                    const draft = introDrafts[slot] ?? defaultIntroDraft(slot);
                    const preview = getIntroPreview(slot);

                    return (
                      <div key={slot} className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                        {preview ? (
                          <img src={preview} alt={`Intro ${slot}`} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
                            <ImagePlus className="h-8 w-8" />
                            <span className="text-xs font-medium">Intro {slot}</span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 text-white">
                          <Badge variant="outline" className="mb-2 border-white/40 bg-white/15 text-white">Intro {slot}</Badge>
                          <div className="truncate text-sm font-bold">{draft.title || `Intro ${slot}`}</div>
                          {draft.subtitle && <div className="truncate text-xs text-white/80">{draft.subtitle}</div>}
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="flex flex-col gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-100">Chọn 3 ảnh intro cùng lúc</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Ảnh được gán theo thứ tự file: Intro 1, Intro 2, Intro 3.</p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Label
                        htmlFor="intro-images"
                        className="inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Upload className="h-4 w-4" />
                        Chọn 3 ảnh
                      </Label>
                      <Input
                        id="intro-images"
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(event) => handleSelectIntroFiles(event.target.files)}
                      />
                      <Button
                        onClick={handleSaveAllIntros}
                        disabled={savingIntroSlot !== null}
                        className="gap-2 bg-blue-600 text-white hover:bg-blue-700"
                      >
                        {savingIntroSlot === 0 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Lưu tất cả intro
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {Array.from({ length: INTRO_SLOTS }).map((_, index) => {
                      const slot = index + 1;
                      const intro = getIntroBySlot(slot);
                      const draft = introDrafts[slot] ?? defaultIntroDraft(slot);
                      const isIntroSaving = savingIntroSlot !== null;

                      return (
                        <div key={slot} className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div>
                              <Badge variant="outline">Intro {slot}</Badge>
                              <p className="mt-2 max-w-full truncate text-xs text-slate-500 dark:text-slate-400">
                                {draft.file ? draft.file.name : intro ? "Đang dùng ảnh đã lưu" : "Chưa chọn ảnh"}
                              </p>
                            </div>
                            <Switch size="sm" checked={draft.is_active} onCheckedChange={(checked) => updateIntroDraft(slot, { is_active: checked })} />
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1.5">
                              <Label htmlFor={`intro-title-${slot}`}>Title</Label>
                              <Input id={`intro-title-${slot}`} value={draft.title} onChange={(event) => updateIntroDraft(slot, { title: event.target.value })} />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`intro-subtitle-${slot}`}>Subtitle</Label>
                              <Input
                                id={`intro-subtitle-${slot}`}
                                value={draft.subtitle}
                                onChange={(event) => updateIntroDraft(slot, { subtitle: event.target.value })}
                                placeholder="Mô tả ngắn cho intro"
                              />
                            </div>
                          </div>

                          <div className="mt-3 flex justify-end">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => intro && handleDeleteScreen(intro, `Đã xóa intro ${slot}.`)}
                              disabled={!intro || isIntroSaving}
                              className="gap-2 text-rose-600 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                              Xóa intro {slot}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <CardTitle>Thông tin kết nối</CardTitle>
              <CardDescription>App mobile có thể query riêng theo phân loại ảnh.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <span className="text-slate-500 dark:text-slate-400">Table</span>
                  <code className="font-semibold text-slate-900 dark:text-slate-100">welcome_screen</code>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <span className="text-slate-500 dark:text-slate-400">Storage bucket</span>
                  <code className="font-semibold text-slate-900 dark:text-slate-100">{WELCOME_BUCKET}</code>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="mb-2 text-slate-500 dark:text-slate-400">Welcome</div>
                  <code className="block whitespace-normal text-xs text-slate-900 dark:text-slate-100">
                    select * from welcome_screen where screen_type = welcome and is_active = true limit 1
                  </code>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="mb-2 text-slate-500 dark:text-slate-400">Intro</div>
                  <code className="block whitespace-normal text-xs text-slate-900 dark:text-slate-100">
                    select * from welcome_screen where screen_type = intro and is_active = true order by display_order asc
                  </code>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
    </div>
  );
}
