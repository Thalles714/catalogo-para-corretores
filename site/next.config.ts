import type { NextConfig } from "next";
import {
  supabaseImageRemotePatternFromUrl,
  supabaseImageRequiresLocalIpAllowance,
} from "./src/lib/storage/supabase-image-remote-pattern";

const supabaseImagePattern = supabaseImageRemotePatternFromUrl(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);

const nextConfig: NextConfig = {
  // Phase 4.3: listing photos up to 5 MiB + multipart FormData overhead.
  // Default Server Action body limit is 1MB (see Next.js serverActions docs).
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  images: {
    // Next.js 16 blocks private/loopback IPs unless opted in. Local Supabase
    // Storage is http://127.0.0.1:54321 — required for signed listing photos.
    // Production (supabase.co https) does not need this flag.
    ...(supabaseImageRequiresLocalIpAllowance(supabaseImagePattern)
      ? { dangerouslyAllowLocalIP: true }
      : {}),
    remotePatterns: supabaseImagePattern ? [supabaseImagePattern] : [],
  },
};

export default nextConfig;
