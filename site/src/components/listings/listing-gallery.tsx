"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useState } from "react";
import { ListingPhotoPlaceholder } from "@/components/listings/listing-photo-placeholder";
import { cn } from "@/lib/cn";
import type { ListingGalleryPhoto } from "@/lib/listings/detail-types";

type Props = {
  photos: ListingGalleryPhoto[];
  variant: "machine" | "rural";
  title: string;
};

/**
 * Detail gallery — main image + optional thumbnails.
 * No autoplay; keyboard arrows when focused; counter when multiple.
 */
export function ListingGallery({ photos, variant, title }: Props) {
  const labelId = useId();
  const withUrl = photos.filter((p) => p.signedUrl);
  const [index, setIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const visible = withUrl.filter((p) => p.signedUrl && !failedUrls[p.signedUrl]);
  const count = visible.length;
  const current = count > 0 ? visible[Math.min(index, count - 1)]! : null;
  const markFailed = (url: string) => {
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const go = useCallback(
    (next: number) => {
      if (count <= 1) return;
      setIndex((next + count) % count);
    },
    [count],
  );

  useEffect(() => {
    if (count <= 1) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.("[data-listing-gallery]")) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        go(index + 1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, go, index]);

  // Width must stay within the column: do not pair min-height with aspect-ratio
  // (min-height + aspect-ratio expands width past the viewport on narrow screens).
  const frameClass = cn(
    "relative w-full min-w-0 overflow-hidden rounded-md border border-line/80",
    variant === "machine"
      ? "aspect-[4/3] lg:aspect-[5/4]"
      : "aspect-[16/10] lg:aspect-[3/2]",
  );

  if (!current) {
    return (
      <div className={frameClass}>
        <ListingPhotoPlaceholder
          variant={variant}
          className="absolute inset-0 !min-h-0"
        />
      </div>
    );
  }

  return (
    <div
      data-listing-gallery
      className="flex w-full min-w-0 flex-col gap-3"
      tabIndex={0}
    >
      <div className={cn(frameClass, "bg-paper-elevated")} aria-labelledby={labelId}>
        <Image
          key={current.signedUrl}
          src={current.signedUrl!}
          alt={current.alt || title}
          fill
          className="object-cover"
          sizes="(max-width: 1024px) 100vw, 62vw"
          priority
          onError={() => markFailed(current.signedUrl!)}
        />
        {count > 1 ? (
          <p
            id={labelId}
            className="absolute bottom-3 right-3 rounded-sm bg-ink/75 px-2.5 py-1 text-xs font-medium text-white"
          >
            {index + 1} / {count}
          </p>
        ) : (
          <span id={labelId} className="sr-only">
            Foto principal
          </span>
        )}
      </div>

      {count > 1 ? (
        <>
          <div className="flex gap-2">
            <button
              type="button"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-md border border-line bg-paper-elevated px-3 text-sm font-semibold text-ink hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
              onClick={() => go(index - 1)}
              aria-label="Foto anterior"
            >
              Anterior
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-md border border-line bg-paper-elevated px-3 text-sm font-semibold text-ink hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
              onClick={() => go(index + 1)}
              aria-label="Próxima foto"
            >
              Próxima
            </button>
          </div>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {visible.map((photo, i) => (
              <li key={`${photo.position}-${i}`}>
                <button
                  type="button"
                  className={cn(
                    "relative aspect-square w-full overflow-hidden rounded-sm border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                    i === index
                      ? "border-brand-green ring-1 ring-brand-green"
                      : "border-line/80 opacity-80 hover:opacity-100",
                  )}
                  aria-label={`Ver foto ${i + 1}`}
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => setIndex(i)}
                >
                  <Image
                    src={photo.signedUrl!}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="80px"
                    onError={() => markFailed(photo.signedUrl!)}
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
