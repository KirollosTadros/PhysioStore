import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { createSupabaseServerClient, createSupabaseTokenClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { ApiError } from "./errors";

export type Role = "customer" | "staff" | "admin";

export interface Profile {
  id: string;
  fullName: string | null;
  phone: string | null;
  language: "ar" | "en";
  role: Role;
}

export interface AuthContext {
  supabase: SupabaseClient;
  user: User;
  profile: Profile;
  /** aal2 = completed two-factor login. */
  aal: "aal1" | "aal2";
}

async function loadProfile(supabase: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("id, full_name, phone, language, role").eq("id", userId).maybeSingle();
  if (!data) return null;
  return { id: data.id, fullName: data.full_name, phone: data.phone, language: data.language, role: data.role };
}

function aalFromToken(token: string | undefined): "aal1" | "aal2" {
  if (!token) return "aal1";
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return payload.aal === "aal2" ? "aal2" : "aal1";
  } catch {
    return "aal1";
  }
}

async function contextFor(supabase: SupabaseClient, token?: string): Promise<AuthContext | null> {
  // getUser() validates the token with the auth server.
  const { data, error } = token ? await supabase.auth.getUser(token) : await supabase.auth.getUser();
  if (error || !data.user) return null;
  const profile = await loadProfile(supabase, data.user.id);
  if (!profile) return null;
  let accessToken = token;
  if (!accessToken) {
    const { data: s } = await supabase.auth.getSession();
    accessToken = s.session?.access_token;
  }
  return { supabase, user: data.user, profile, aal: aalFromToken(accessToken) };
}

/** Current user in Server Components and Server Actions (cookie session). */
export async function getSessionContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  return contextFor(supabase);
}

/**
 * Current user for /api/v1: `Authorization: Bearer <token>` (mobile apps) or
 * the website's session cookie.
 */
export async function getRequestContext(request: Request): Promise<AuthContext | null> {
  const header = request.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) {
    const token = header.slice(7).trim();
    if (!token) return null;
    return contextFor(createSupabaseTokenClient(token), token);
  }
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookies = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const i = c.indexOf("=");
      return { name: decodeURIComponent(c.slice(0, i)), value: decodeURIComponent(c.slice(i + 1)) };
    });
  if (!cookies.some((c) => c.name.startsWith("sb-"))) return null;
  // Cookie sessions: refuse cross-site writes (defence in depth on top of SameSite=Lax).
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== new URL(request.url).host) return null;
  }
  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    cookies: { getAll: () => cookies, setAll: () => {} },
  });
  return contextFor(supabase);
}

export async function requireUser(request: Request): Promise<AuthContext> {
  const ctx = await getRequestContext(request);
  if (!ctx) throw new ApiError("UNAUTHENTICATED");
  return ctx;
}

export function assertStaff(ctx: AuthContext, level: "staff" | "admin" = "staff") {
  const ok = level === "admin" ? ctx.profile.role === "admin" : ctx.profile.role === "staff" || ctx.profile.role === "admin";
  if (!ok) throw new ApiError("FORBIDDEN");
  if (ctx.aal !== "aal2" && process.env.STAFF_MFA_REQUIRED !== "false") throw new ApiError("MFA_REQUIRED");
}

export async function requireStaff(request: Request, level: "staff" | "admin" = "staff"): Promise<AuthContext> {
  const ctx = await requireUser(request);
  assertStaff(ctx, level);
  return ctx;
}
