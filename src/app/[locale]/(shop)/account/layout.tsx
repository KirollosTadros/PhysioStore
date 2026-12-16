import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/server/auth";
import { AccountNav } from "@/components/account/account-nav";

// The proxy already redirects signed-out visitors with the right "next"; this
// is the server-side guard for expired sessions.
export default async function AccountLayout({ children, params }: LayoutProps<"/[locale]/account">) {
  const { locale } = await params;
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in?next=${encodeURIComponent(`/${locale}/account/orders`)}`);
  return (
    <>
      <AccountNav />
      {children}
    </>
  );
}
