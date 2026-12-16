"use client";
import { useState } from "react";
import { Archive, Copy, ExternalLink, MoreVertical, RotateCcw } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { Link, useRouter } from "@/i18n/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

type Status = "draft" | "published" | "archived";

async function post(path: string) {
  const res = await fetch(`/api/v1/admin/products/${path}`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.code ?? "INTERNAL");
  return body.data;
}

/** Row menu: duplicate, archive (with confirmation), restore, view in store. */
export function ProductRowActions({ id, name, slug, status }: { id: string; name: string; slug: string; status: Status }) {
  const t = useTranslations("admin.products");
  const tc = useTranslations("common");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>, onDone: (data: { id: string }) => void) {
    setBusy(true);
    setError(null);
    try {
      onDone((await fn()) as { id: string });
    } catch {
      setError(tc("errorTitle"));
    } finally {
      setBusy(false);
    }
  }

  const item = "flex min-h-11 w-full items-center gap-2.5 rounded-[8px] px-3 text-start text-[15px] hover:bg-primary-tint disabled:opacity-50";
  return (
    <details className="group relative">
      <summary
        aria-label={t("moreActions", { name })}
        className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full text-muted hover:bg-primary-tint hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        <MoreVertical className="h-5 w-5" aria-hidden="true" />
      </summary>
      <div className="absolute end-0 top-12 z-20 w-56 rounded-[12px] border border-border bg-surface p-1.5 shadow-menu">
        {status === "published" && (
          <Link href={`/products/${slug}`} className={item} target="_blank">
            <ExternalLink className="h-4 w-4 text-muted" aria-hidden="true" />
            {t("view")}
          </Link>
        )}
        <button type="button" className={item} disabled={busy} onClick={() => run(() => post(`${id}/duplicate`), (d) => router.push(`/admin/products/${d.id}?notice=duplicated`))}>
          <Copy className="h-4 w-4 text-muted" aria-hidden="true" />
          {t("duplicate")}
        </button>
        {status === "archived" ? (
          <button type="button" className={item} disabled={busy} onClick={() => run(() => post(`${id}/restore`), () => { router.push(`/admin/products?notice=restored`); router.refresh(); })}>
            <RotateCcw className="h-4 w-4 text-muted" aria-hidden="true" />
            {t("restore")}
          </button>
        ) : (
          <ConfirmDialog
            danger
            title={t("confirmArchiveTitle", { name })}
            body={t("confirmArchiveBody")}
            confirmLabel={t("archive")}
            cancelLabel={tc("cancel")}
            onConfirm={() => run(() => post(`${id}/archive`), () => { router.push(`/admin/products?notice=archived`); router.refresh(); })}
            trigger={(open) => (
              <button type="button" className={cn(item, "text-danger-fg")} disabled={busy} onClick={open}>
                <Archive className="h-4 w-4" aria-hidden="true" />
                {t("archive")}
              </button>
            )}
          />
        )}
        {error && <p role="alert" className="px-3 py-2 text-[14px] text-danger-fg">{error}</p>}
      </div>
    </details>
  );
}
