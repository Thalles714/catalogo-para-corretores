/**
 * Mobile menu focus restore helpers (pure) — tested without a browser.
 * UI: SiteHeader closes with Escape / toggle and restores focus to the opener
 * unless navigation intentionally skips restore.
 */

export type MenuCloseReason = "escape" | "toggle" | "navigate" | "dismiss";

/** Whether closing should return focus to the menu opener button. */
export function shouldRestoreFocusOnClose(reason: MenuCloseReason): boolean {
  if (reason === "navigate") return false;
  return reason === "escape" || reason === "toggle" || reason === "dismiss";
}

/**
 * Applies focus restore after the menu has closed (call from layout effect).
 * Returns true when focus() was invoked.
 */
export function restoreFocusToOpener(
  opener: { focus: () => void } | null | undefined,
  pending: boolean,
): boolean {
  if (!pending || !opener) return false;
  opener.focus();
  return true;
}
