"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function AdminSaveFeedback({
  saved,
  path,
  message = "Alterações salvas com sucesso.",
}: {
  saved: boolean;
  path: string;
  message?: string;
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(saved);

  useEffect(() => {
    if (!saved) return;
    router.replace(path);
    const timeout = window.setTimeout(() => setVisible(false), 5_000);
    return () => window.clearTimeout(timeout);
  }, [path, router, saved]);

  if (!visible) return null;
  return (
    <p
      role="status"
      aria-live="polite"
      className="mb-4 border-l-2 border-success bg-success-soft px-4 py-3 text-sm font-medium text-success motion-reduce:transition-none"
    >
      {message}
    </p>
  );
}
