"use client";

export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  code?: string;
  fields?: Record<string, string>;
}

/** Small JSON client for our own /api/v1 routes (cookies carry the session). */
export async function api<T = unknown>(url: string, method: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data: json?.data as T, code: json?.error?.code, fields: json?.error?.fields };
  } catch {
    return { ok: false, status: 0, code: "NETWORK" };
  }
}
