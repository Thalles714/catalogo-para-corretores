"use server";

import { requireAdmin } from "@/lib/auth";

/**
 * Minimal administrative Server Action used to prove direct invocation
 * is gated by requireAdmin (no reliance on UI alone).
 */
export async function adminPingAction(): Promise<
  { ok: true; userId: string } | { ok: false; reason: string }
> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return { ok: false, reason: gate.reason };
  }
  return { ok: true, userId: gate.user.id };
}
