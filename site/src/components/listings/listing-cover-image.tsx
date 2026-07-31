"use client";

import Image from "next/image";
import { useState } from "react";
import { ListingPhotoPlaceholder } from "@/components/listings/listing-photo-placeholder";

/**
 * Catalog cover via next/image.
 * Signed Supabase URLs are allowed in next.config remotePatterns.
 * onError → local graphic placeholder (not logo).
 */
export function ListingCoverImage({
  src,
  alt,
  priority = false,
  variant = "machine",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  variant?: "machine" | "rural";
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <ListingPhotoPlaceholder variant={variant} className="absolute inset-0 min-h-0" />;
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      className="object-cover transition-transform duration-[var(--motion-base)] ease-[var(--ease-standard)] group-hover:scale-[var(--motion-hover-scale)] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      priority={priority}
      onError={() => setFailed(true)}
    />
  );
}
