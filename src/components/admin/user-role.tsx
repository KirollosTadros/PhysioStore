"use client";
import { useState } from "react";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { inputClasses } from "@/components/ui/field";
import { api } from "@/components/account/api";
import { cn } from "@/lib/utils";

type Role = "customer" | "staff" | "admin";

/** Pick a role, confirm, then save. The database refuses demoting the last admin. */
export function UserRoleControl({ userId, name, role, isSelf }: { userId: string; name: string; role: Role; isSelf: boolean }) {
  const t = useTranslations("admin.users");
  const tr = useTranslations("admin.roles");
  const tc = useTranslations("common");
  const router = useRouter();
  const [next, setNext] = useState<Role>(role);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    const r = await api(`/api/v1/admin/users/${userId}/role`, "POST", { role: next });
    if (!r.ok) {
      setError(r.code === "LAST_ADMIN" ? t("lastAdmin") : tc("errorBody"));
      setNext(role);
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <ConfirmDialog
        title={t("confirmTitle", { role: tr(next) })}
        body={t("confirmBody", { name, role: tr(next) })}
        confirmLabel={t("confirm")}
        cancelLabel={tc("cancel")}
        onCancel={() => setNext(role)}
        danger={next === "admin" || isSelf}
        onConfirm={save}
        trigger={(open) => (
          <label className="flex items-center gap-2">
            <span className="sr-only">{`${t("changeRole")} — ${name}`}</span>
            <select
              className={cn(inputClasses, "h-10 w-36 text-[14px]")}
              value={next}
              onChange={(e) => {
                const v = e.target.value as Role;
                if (v === role) return;
                setNext(v);
                // Open after state settles so the dialog shows the new role.
                setTimeout(open, 0);
              }}
            >
              {(["customer", "staff", "admin"] as const).map((r) => (
                <option key={r} value={r}>
                  {tr(r)}
                </option>
              ))}
            </select>
          </label>
        )}
      />
      {error && (
        <p role="alert" className="text-[13px] font-medium text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
