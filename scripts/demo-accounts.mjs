// Local demo accounts (test addresses only; the .test TLD never delivers).
import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const DEMO_CUSTOMER = { email: "customer@physio-store.test", password: "Demo-customer-2026!", fullName: "Mariam Hassan", phone: "+201001112233" };
export const DEMO_CUSTOMER_B = { email: "customer.b@physio-store.test", password: "Demo-customer-b-2026!", fullName: "Omar Khaled", phone: "+201223334455" };
// TOTP secrets are created by `npm run demo:seed` through Supabase's MFA API and
// saved in .demo/secrets.json (git-ignored) so scripts can complete 2FA sign-in.
export const DEMO_ADMIN = { email: "admin@physio-store.test", password: "Demo-admin-2026!", fullName: "Sara Admin", phone: "+201114445566", role: "admin" };
export const DEMO_STAFF = { email: "staff@physio-store.test", password: "Demo-staff-2026!", fullName: "Youssef Staff", phone: "+201115556677", role: "staff" };

const DEMO_DIR = join(process.cwd(), ".demo");
export function readDemoFile(name) {
  const p = join(DEMO_DIR, name);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {};
}
export function writeDemoFile(name, data) {
  mkdirSync(DEMO_DIR, { recursive: true });
  writeFileSync(join(DEMO_DIR, name), JSON.stringify(data, null, 2));
}
DEMO_ADMIN.totpSecret = readDemoFile("secrets.json")[DEMO_ADMIN.email];
DEMO_STAFF.totpSecret = readDemoFile("secrets.json")[DEMO_STAFF.email];

function base32Decode(input) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of input.replace(/=+$/, "").toUpperCase()) {
    const v = alphabet.indexOf(c);
    if (v < 0) throw new Error("bad base32");
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** RFC 6238 TOTP, 6 digits, 30 s step, SHA-1 (what Supabase Auth uses). */
export function totp(secret, at = Date.now()) {
  const counter = Math.floor(at / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
  return code;
}
