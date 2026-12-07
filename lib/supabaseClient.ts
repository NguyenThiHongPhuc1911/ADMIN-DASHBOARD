import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

const globalForSupabase = globalThis as typeof globalThis & {
  supabaseClient?: ReturnType<typeof createClient>;
};

export const supabase =
  globalForSupabase.supabaseClient ??
  createClient(supabaseUrl, supabaseAnonKey);

if (process.env.NODE_ENV !== 'production') {
  globalForSupabase.supabaseClient = supabase;
}

export const isInvalidRefreshTokenError = (error: unknown) => {
  if (!error) return false;
  const message = error instanceof Error
    ? error.message
    : typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: unknown }).message)
      : String(error);

  return message.toLowerCase().includes("invalid refresh token") ||
    message.toLowerCase().includes("refresh token not found");
};

export const clearSupabaseAuthStorage = () => {
  if (typeof window === "undefined") return;

  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith("sb-") && key.includes("-auth-token")) {
      localStorage.removeItem(key);
    }
  });
};
