"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export type DashboardCacheKey = "banners" | "welcomeScreens" | "products" | "categories" | "orders";

type CacheRecord = {
  data: unknown[];
  updatedAt: number;
};

type DashboardCacheContextValue = {
  getCachedData: <T,>(key: DashboardCacheKey) => T[] | null;
  isCacheFresh: (key: DashboardCacheKey) => boolean;
  setCachedData: <T,>(key: DashboardCacheKey, data: T[]) => void;
  refreshCacheKey: <T,>(key: DashboardCacheKey) => Promise<T[]>;
  isHydrated: boolean;
};

export const DASHBOARD_CACHE_STORAGE_KEY = "smart-manager-dashboard-cache-v1";
const CACHE_TTL_MS = 5 * 60 * 1000;
const DashboardCacheContext = createContext<DashboardCacheContextValue | null>(null);

export const clearDashboardCacheStorage = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(DASHBOARD_CACHE_STORAGE_KEY);
};

const fetchCacheData = async (key: DashboardCacheKey): Promise<unknown[]> => {
  if (key === "banners") {
    const { data, error } = await supabase
      .from("banner")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  if (key === "welcomeScreens") {
    const { data, error } = await supabase
      .from("welcome_screen")
      .select("*")
      .order("screen_type", { ascending: false })
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  if (key === "products") {
    const { data, error } = await supabase
      .from("san_pham")
      .select("id, ten_sp, danhmuc_id, gia_ban, ton_kho, hinh_anh, danh_muc(ten_danhmuc)")
      .order("id", { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  if (key === "orders") {
    const { data, error } = await supabase
      .from("don_hang")
      .select("id, ma_don_hang, user_id, tong_tien, kenh_ban, trang_thai_don, trang_thai_tt, created_at, khach_hang(id, ten_hien_thi, email, so_dien_thoai, avatar_url, tong_chi_tieu, hang_thanhvien, updated_at)")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  const { data, error } = await supabase
    .from("danh_muc")
    .select("*")
    .order("id", { ascending: true });

  if (error) throw error;
  return data ?? [];
};

const shouldUseDashboardCache = (pathname: string) => {
  return !["/dashboard/login", "/dashboard/register", "/dashboard/update-password"].includes(pathname);
};

export function DashboardCacheProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [cache, setCache] = useState<Partial<Record<DashboardCacheKey, CacheRecord>>>({});
  const [isHydrated, setIsHydrated] = useState(false);
  const inFlightRef = useRef<Partial<Record<DashboardCacheKey, Promise<unknown[]>>>>({});
  const realtimeRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const storedCache = localStorage.getItem(DASHBOARD_CACHE_STORAGE_KEY);
        if (storedCache) {
          setCache(JSON.parse(storedCache) as Partial<Record<DashboardCacheKey, CacheRecord>>);
        }
      } catch {
        localStorage.removeItem(DASHBOARD_CACHE_STORAGE_KEY);
      } finally {
        setIsHydrated(true);
      }
    });
  }, []);

  const setCachedData = useCallback(
    <T,>(key: DashboardCacheKey, data: T[]) => {
      setCache((currentCache) => {
        const nextCache = {
          ...currentCache,
          [key]: {
            data,
            updatedAt: Date.now(),
          },
        };
        localStorage.setItem(DASHBOARD_CACHE_STORAGE_KEY, JSON.stringify(nextCache));
        return nextCache;
      });
    },
    []
  );

  const getCachedData = useCallback(
    <T,>(key: DashboardCacheKey) => {
      const record = cache[key];
      if (!record) return null;
      return record.data as T[];
    },
    [cache]
  );

  const isCacheFresh = useCallback(
    (key: DashboardCacheKey) => {
      const record = cache[key];
      return Boolean(record && Date.now() - record.updatedAt <= CACHE_TTL_MS);
    },
    [cache]
  );

  const refreshCacheKey = useCallback(
    async <T,>(key: DashboardCacheKey) => {
      if (!inFlightRef.current[key]) {
        inFlightRef.current[key] = fetchCacheData(key).finally(() => {
          delete inFlightRef.current[key];
        });
      }

      const data = await inFlightRef.current[key];
      setCache((currentCache) => {
        const nextCache = {
          ...currentCache,
          [key]: {
            data,
            updatedAt: Date.now(),
          },
        };
        localStorage.setItem(DASHBOARD_CACHE_STORAGE_KEY, JSON.stringify(nextCache));
        return nextCache;
      });
      return data as T[];
    },
    []
  );

  useEffect(() => {
    if (!isHydrated || !shouldUseDashboardCache(pathname)) return;
    if (!localStorage.getItem("currentUser")) return;

    const keys: DashboardCacheKey[] = ["banners", "welcomeScreens", "products", "categories", "orders"];
    const staleKeys = keys.filter((key) => {
      const record = cache[key];
      return !record || Date.now() - record.updatedAt > CACHE_TTL_MS;
    });

    if (!staleKeys.length) return;

    void Promise.allSettled(staleKeys.map((key) => refreshCacheKey(key)));
  }, [cache, isHydrated, pathname, refreshCacheKey]);

  useEffect(() => {
    if (!isHydrated || !shouldUseDashboardCache(pathname)) return;
    if (!localStorage.getItem("currentUser")) return;

    const refreshOrdersSoon = () => {
      if (realtimeRefreshTimeoutRef.current) {
        clearTimeout(realtimeRefreshTimeoutRef.current);
      }

      realtimeRefreshTimeoutRef.current = setTimeout(() => {
        void refreshCacheKey("orders");
      }, 300);
    };

    const channel = supabase
      .channel("dashboard-orders-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "don_hang" },
        refreshOrdersSoon
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR") {
          console.warn("Không thể kết nối realtime cho bảng don_hang. Kiểm tra publication supabase_realtime trong Supabase.");
        }
      });

    const fallbackInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshCacheKey("orders");
      }
    }, 20000);

    return () => {
      if (realtimeRefreshTimeoutRef.current) {
        clearTimeout(realtimeRefreshTimeoutRef.current);
        realtimeRefreshTimeoutRef.current = null;
      }
      window.clearInterval(fallbackInterval);
      void supabase.removeChannel(channel);
    };
  }, [isHydrated, pathname, refreshCacheKey]);

  const value = useMemo(
    () => ({
      getCachedData,
      isCacheFresh,
      setCachedData,
      refreshCacheKey,
      isHydrated,
    }),
    [getCachedData, isCacheFresh, isHydrated, refreshCacheKey, setCachedData]
  );

  return <DashboardCacheContext.Provider value={value}>{children}</DashboardCacheContext.Provider>;
}

export function useDashboardCache() {
  const context = useContext(DashboardCacheContext);
  if (!context) {
    throw new Error("useDashboardCache must be used within DashboardCacheProvider");
  }
  return context;
}
