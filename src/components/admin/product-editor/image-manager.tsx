"use client";
import { useId, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Loader2, Trash2, TriangleAlert } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { imageUrl } from "@/lib/images";
import { inputClasses } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export const MAX_IMAGES = 8;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export interface ImageItem {
  key: string;
  path: string | null;
  preview: string;
  altAr: string;
  altEn: string;
  state: "ready" | "uploading" | "error";
  fileName?: string;
}

export const imageFromPath = (i: { path: string; altAr: string | null; altEn: string | null }): ImageItem => ({
  key: i.path,
  path: i.path,
  preview: imageUrl(i.path),
  altAr: i.altAr ?? "",
  altEn: i.altEn ?? "",
  state: "ready",
});

async function upload(file: File): Promise<string> {
  const res = await fetch("/api/v1/admin/uploads", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contentType: file.type, size: file.size }),
  });
  if (!res.ok) throw new Error("sign");
  const { data } = await res.json();
  const { error } = await getSupabaseBrowserClient().storage.from("product-images").uploadToSignedUrl(data.path, data.token, file, { contentType: file.type });
  if (error) throw error;
  return data.path as string;
}

export function ImageManager({
  images,
  setImages,
  error,
  fieldId,
}: {
  images: ImageItem[];
  setImages: Dispatch<SetStateAction<ImageItem[]>>;
  error?: string | null;
  fieldId: string;
}) {
  const t = useTranslations("admin.editor");
  const locale = useLocale();
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const hintId = useId();
  const Earlier = locale === "ar" ? ChevronRight : ChevronLeft;
  const Later = locale === "ar" ? ChevronLeft : ChevronRight;

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const msgs: string[] = [];
    const accepted: File[] = [];
    for (const f of Array.from(list)) {
      if (!TYPES.includes(f.type)) msgs.push(t("wrongType", { name: f.name }));
      else if (f.size > MAX_BYTES) msgs.push(t("tooLarge", { name: f.name }));
      else accepted.push(f);
    }
    const room = MAX_IMAGES - images.length;
    if (accepted.length > room) msgs.push(t("tooMany"));
    const files = accepted.slice(0, Math.max(0, room));
    setProblems(msgs);
    const items: ImageItem[] = files.map((f) => ({
      key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      path: null,
      preview: URL.createObjectURL(f),
      altAr: "",
      altEn: "",
      state: "uploading",
      fileName: f.name,
    }));
    setImages((prev) => [...prev, ...items]);
    items.forEach((item, i) => {
      upload(files[i])
        .then((path) => setImages((prev) => prev.map((x) => (x.key === item.key ? { ...x, path, state: "ready" } : x))))
        .catch(() => {
          setImages((prev) => prev.map((x) => (x.key === item.key ? { ...x, state: "error" } : x)));
          setProblems((p) => [...p, t("uploadFailed", { name: item.fileName ?? "" })]);
        });
    });
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return;
    setImages((prev) => {
      const next = [...prev];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });
  }

  function remove(key: string) {
    setImages((prev) => prev.filter((x) => x.key !== key));
    if (selected === key) setSelected(null);
  }

  const sel = images.find((i) => i.key === selected);
  const full = images.length >= MAX_IMAGES;

  return (
    <div>
      <p id={hintId} className="text-[14px] text-muted">
        {t("imagesHint")}
      </p>
      <ul
        id={fieldId}
        tabIndex={-1}
        aria-describedby={hintId}
        className={cn("mt-3 grid grid-cols-2 gap-2.5 outline-none sm:grid-cols-4 lg:grid-cols-5", error && "rounded-[12px] ring-2 ring-danger-fg ring-offset-4")}
      >
        {images.map((img, i) => (
          <li
            key={img.key}
            draggable={img.state === "ready"}
            onDragStart={() => setDragFrom(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragFrom != null) move(dragFrom, i);
              setDragFrom(null);
            }}
            className={cn(
              "group relative aspect-square overflow-hidden rounded-[12px] border bg-[#F3F6FA]",
              selected === img.key ? "border-primary ring-2 ring-primary/30" : "border-border",
              i === 0 && "col-span-2 sm:row-span-2",
              dragFrom === i && "opacity-50",
            )}
          >
            <button type="button" onClick={() => setSelected(img.key)} className="absolute inset-0 block cursor-grab" aria-label={`${i + 1} / ${images.length}${i === 0 ? `, ${t("mainImage")}` : ""}`} title={t("dragHint")}>
              {/* Local blob previews and storage images; next/image is not needed here. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.preview} alt={(locale === "ar" ? img.altAr : img.altEn) || ""} className="h-full w-full object-cover" />
            </button>
            {i === 0 && <span className="pointer-events-none absolute start-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[12px] font-semibold text-white">{t("mainImage")}</span>}
            {img.state === "uploading" && (
              <span className="absolute inset-0 grid place-items-center bg-white/70 text-[13px] font-medium text-ink">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t("uploading")}
                </span>
              </span>
            )}
            {img.state === "error" && (
              <span className="absolute inset-0 grid place-items-center bg-danger-bg/90 text-danger-fg">
                <TriangleAlert className="h-6 w-6" aria-hidden="true" />
              </span>
            )}
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
              <span className="flex gap-1">
                <TileButton label={t("moveEarlier")} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <Earlier className="h-4 w-4" aria-hidden="true" />
                </TileButton>
                <TileButton label={t("moveLater")} disabled={i === images.length - 1} onClick={() => move(i, i + 1)}>
                  <Later className="h-4 w-4" aria-hidden="true" />
                </TileButton>
              </span>
              <TileButton label={t("removeImage", { n: i + 1 })} onClick={() => remove(img.key)} danger>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </TileButton>
            </div>
          </li>
        ))}
        {!full && (
          <li className={cn("aspect-square", images.length === 0 && "col-span-2 aspect-auto sm:col-span-4 lg:col-span-5")}>
            <div className={cn("flex h-full gap-2", images.length === 0 ? "flex-col sm:flex-row" : "flex-col")}>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-1.5 rounded-[12px] border-2 border-dashed border-border-input bg-surface p-3 text-[14px] font-semibold text-primary hover:border-primary hover:bg-primary-tint/50",
                  images.length === 0 && "min-h-32",
                )}
              >
                <ImagePlus className="h-6 w-6" aria-hidden="true" />
                {t("addImages")}
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[12px] border border-border-input bg-surface px-3 text-[14px] font-semibold text-ink hover:border-primary md:hidden",
                  images.length === 0 ? "min-h-12 sm:flex-1" : "min-h-10",
                )}
              >
                <Camera className="h-5 w-5 text-primary" aria-hidden="true" />
                {t("takePhoto")}
              </button>
            </div>
          </li>
        )}
      </ul>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={cameraRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />

      {error && <p role="alert" className="mt-3 text-[14px] font-medium text-danger-fg">{error}</p>}
      {problems.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 text-[14px] font-medium text-danger-fg">
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}

      {sel && (
        <div className="mt-4 grid gap-3 rounded-[12px] border border-border bg-background p-3 sm:grid-cols-2">
          <AltInput label={t("altAr")} dir="rtl" value={sel.altAr} onChange={(v) => setImages((prev) => prev.map((x) => (x.key === sel.key ? { ...x, altAr: v } : x)))} />
          <AltInput label={t("altEn")} dir="ltr" value={sel.altEn} onChange={(v) => setImages((prev) => prev.map((x) => (x.key === sel.key ? { ...x, altEn: v } : x)))} />
        </div>
      )}
    </div>
  );
}

function TileButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow-sm ring-1 ring-black/5 transition-opacity disabled:opacity-0",
        danger ? "text-danger-fg hover:bg-danger-bg" : "text-ink hover:bg-primary-tint",
      )}
    >
      {children}
    </button>
  );
}

function AltInput({ label, value, onChange, dir }: { label: string; value: string; onChange: (v: string) => void; dir: "rtl" | "ltr" }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-medium text-muted">
        {label}
      </label>
      <input id={id} dir={dir} maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputClasses, "h-11")} />
    </div>
  );
}
