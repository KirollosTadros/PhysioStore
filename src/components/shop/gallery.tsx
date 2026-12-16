"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "@/i18n/translate";
import { imageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";

export function Gallery({ images, name }: { images: { path: string; alt: string }[]; name: string }) {
  const t = useTranslations("product");
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const list = images.length ? images : [{ path: "", alt: name }];

  const go = (i: number) => {
    setIndex(i);
    const el = track.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  };

  return (
    <div>
      <div
        ref={track}
        className="flex snap-x snap-mandatory relative overflow-x-auto rounded-[14px] border border-border bg-[#F3F6FA] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
          if (i !== index && i < list.length) setIndex(i);
        }}
        aria-roledescription="carousel"
        aria-label={name}
      >
        {list.map((img, i) => (
          <div key={img.path + i} className="relative aspect-square w-full shrink-0 snap-center" role="group" aria-roledescription="slide" aria-label={t("imageOf", { index: i + 1, total: list.length })}>
            <Image
              src={imageUrl(img.path)}
              alt={img.alt}
              fill
              preload={i === 0}
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
              unoptimized={img.path.endsWith(".svg")}
            />
          </div>
        ))}
      </div>
      {list.length > 1 && (
        <>
          {/* Dots on phones */}
          <div className="mt-3 flex justify-center gap-2 md:hidden">
            {list.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                aria-label={t("showImage", { index: i + 1 })}
                aria-current={i === index}
                className="grid h-6 w-6 place-items-center"
              >
                <span className={cn("block h-2 rounded-full transition-all", i === index ? "w-5 bg-primary" : "w-2 bg-border-input/60")} />
              </button>
            ))}
          </div>
          {/* Thumbnails from tablet up */}
          <div className="mt-3 hidden gap-3 md:flex">
            {list.map((img, i) => (
              <button
                key={img.path + i}
                type="button"
                onClick={() => go(i)}
                aria-label={t("showImage", { index: i + 1 })}
                aria-current={i === index}
                className={cn(
                  "relative h-20 w-20 overflow-hidden rounded-[8px] border-2 bg-[#F3F6FA] transition-colors",
                  i === index ? "border-primary" : "border-transparent hover:border-border-input",
                )}
              >
                <Image src={imageUrl(img.path)} alt="" fill sizes="80px" className="object-cover" unoptimized={img.path.endsWith(".svg")} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
