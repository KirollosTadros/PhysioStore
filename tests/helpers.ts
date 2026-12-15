import { createHmac, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRET = process.env.SUPABASE_SECRET_KEY!;
if (!/127\.0\.0\.1|localhost/.test(URL_)) throw new Error("Tests only run against local Supabase");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = createClient(URL_, SECRET, opts);
export const anon = () => createClient(URL_, PUB, opts);

export function totp(secret: string, at = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = createHmac("sha1", key).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  client: SupabaseClient;
  token: string;
}

const run = randomUUID().slice(0, 8);
let n = 0;

export async function makeUser(opts: { role?: "customer" | "staff" | "admin"; confirmed?: boolean; complete?: boolean; mfa?: boolean } = {}): Promise<TestUser & { addressId?: string }> {
  const { role = "customer", confirmed = true, complete = true, mfa = role !== "customer" } = opts;
  const email = `t${run}-${++n}-${role}@physio-store.test`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Test User", language: "en" } });
  if (error) throw error;
  const id = data.user.id;
  const phone = `+2010${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  await service.from("profiles").update({ role, phone: complete ? phone : null, full_name: complete ? `Test ${role} ${n}` : null }).eq("id", id);
  const client = anon();
  const { data: s, error: sErr } = await client.auth.signInWithPassword({ email, password });
  if (sErr) throw sErr;
  let token = s.session!.access_token;
  if (mfa) {
    const { data: f, error: eErr } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: `t-${n}` });
    if (eErr) throw eErr;
    const { data: v, error: vErr } = await client.auth.mfa.challengeAndVerify({ factorId: f.id, code: totp(f.totp.secret) });
    if (vErr) throw vErr;
    token = v.access_token;
  }
  let addressId: string | undefined;
  if (complete) {
    const { data: a, error: aErr } = await client
      .from("addresses")
      .insert({ user_id: id, governorate_id: 1, city: "Nasr City", street: "Street 1", building: "1", is_default: true })
      .select("id")
      .single();
    if (aErr) throw aErr;
    addressId = a.id;
  }
  // Sessions stay valid; create_order then sees an unverified email.
  if (!confirmed) await setUnconfirmed(id);
  return { id, email, password, client, token, addressId };
}

async function setUnconfirmed(id: string) {
  // auth schema is not exposed over the API; use SQL through the local database.
  const { Client } = await import("pg");
  const pg = new Client({ connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres" });
  await pg.connect();
  await pg.query("update auth.users set email_confirmed_at = null where id = $1", [id]);
  await pg.end();
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const { Client } = await import("pg");
  const pg = new Client({ connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres" });
  await pg.connect();
  try {
    return (await pg.query(text, params)).rows as T[];
  } finally {
    await pg.end();
  }
}

export async function productId(slug: string) {
  const { data } = await service.from("products").select("id, price_min, price_max").eq("slug", slug).single();
  return data as { id: string; price_min: number; price_max: number };
}

export async function placeOrder(u: TestUser & { addressId?: string }, lines: [string, number][], key = randomUUID()) {
  const items = await Promise.all(lines.map(async ([slug, quantity]) => ({ productId: (await productId(slug)).id, quantity })));
  return u.client.rpc("create_order", { p_address_id: u.addressId, p_items: items, p_customer_note: null, p_idempotency_key: key });
}

export async function orderItems(orderId: string) {
  const { data } = await service.from("order_items").select("id, product_id, quantity, price_max").eq("order_id", orderId);
  return data!;
}
