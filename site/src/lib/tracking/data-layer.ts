/**
 * Browser dataLayer push — no GTM snippet yet (official Part 6).
 * Safe to call from Client Components; no-ops on the server.
 */

import type { TrackingEventPayload } from "./events";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/** Push a typed event. Never include phone digits, names, or message text. */
export function pushDataLayer(payload: TrackingEventPayload): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ ...payload });
}

export function trackGenerateLead(options: {
  source?: string;
  itemId?: string;
  itemName?: string;
  itemCategory?: "machine" | "rural_property";
}): void {
  pushDataLayer({
    event: "generate_lead",
    source: options.source,
    items:
      options.itemId || options.itemName
        ? [
            {
              item_id: options.itemId,
              item_name: options.itemName,
              item_category: options.itemCategory,
            },
          ]
        : undefined,
  });
}

export function trackViewItem(options: {
  source?: string;
  itemId?: string;
  itemName?: string;
  itemCategory?: "machine" | "rural_property";
}): void {
  pushDataLayer({
    event: "view_item",
    source: options.source,
    items: [
      {
        item_id: options.itemId,
        item_name: options.itemName,
        item_category: options.itemCategory,
      },
    ],
  });
}

export function trackSelectPromotion(options: {
  source?: string;
  promotionId?: string;
  promotionName?: string;
}): void {
  pushDataLayer({
    event: "select_promotion",
    source: options.source,
    promotion_id: options.promotionId,
    promotion_name: options.promotionName,
  });
}
