// Prints the current 2FA code for the local demo admin and staff accounts,
// so a person can sign in without adding the secret to an authenticator app.
import { DEMO_ADMIN, DEMO_STAFF, totp } from "./demo-accounts.mjs";

for (const a of [DEMO_ADMIN, DEMO_STAFF]) {
  console.log(a.totpSecret ? `${a.email}: ${totp(a.totpSecret)}` : `${a.email}: run npm run demo:seed first`);
}
