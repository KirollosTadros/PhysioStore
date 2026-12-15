import "server-only";
import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";
import { ApiError } from "./errors";

export function ok<T>(data: T, init?: number | ResponseInit) {
  const responseInit = typeof init === "number" ? { status: init } : init;
  return NextResponse.json({ data }, responseInit);
}

export function errorResponse(err: unknown) {
  const e = err instanceof ApiError ? err : null;
  if (!e) console.error(err);
  const apiErr = e ?? new ApiError("INTERNAL");
  return NextResponse.json(
    { error: { code: apiErr.code, message: apiErr.message, fields: apiErr.fields } },
    { status: apiErr.status, headers: { "Cache-Control": "no-store" } },
  );
}

type Handler<P> = (request: Request, ctx: { params: Promise<P> }) => Promise<Response>;

/** Wraps a route handler so thrown ApiErrors become the standard error body. */
export function route<P = Record<string, string>>(fn: Handler<P>): Handler<P> {
  return async (request, ctx) => {
    try {
      return await fn(request, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

function zodFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return fields;
}

export function parse<T>(schema: ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new ApiError("VALIDATION_ERROR", zodFields(r.error));
  return r.data;
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError("VALIDATION_ERROR", { _: "Body must be JSON" });
  }
  return parse(schema, body);
}

export const uuid = z.string().uuid();
