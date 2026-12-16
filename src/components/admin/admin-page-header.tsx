import type { ReactNode } from "react";

export function AdminPageHeader({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-5 md:px-8 md:py-6">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-tight text-ink md:text-[28px]">{title}</h1>
          {children}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function AdminBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[1240px] px-4 py-6 md:px-8 md:py-8 ${className}`}>{children}</div>;
}

export function Forbidden({ title, body }: { title: string; body: string }) {
  return (
    <AdminBody>
      <div className="max-w-lg rounded-[14px] border border-border bg-surface p-6">
        <h1 className="text-[22px] font-semibold">{title}</h1>
        <p className="mt-2 text-muted">{body}</p>
      </div>
    </AdminBody>
  );
}
