/**
 * Canonical dataLayer event names (ARCHITECTURE §8).
 * Emit from the app; GA4/Ads/Meta mapping lives in GTM (official Part 6).
 * Do not invent measurement IDs or put PII in payloads.
 */

export const TrackingEvent = {
  /** Home or catalog listing impression (optional; prefer page_view via GTM). */
  view_item_list: "view_item_list",
  /** Listing detail opened. */
  view_item: "view_item",
  /** WhatsApp CTA clicked (conversion intent). */
  generate_lead: "generate_lead",
  /** Hero banner CTA clicked. */
  select_promotion: "select_promotion",
} as const;

export type TrackingEventName =
  (typeof TrackingEvent)[keyof typeof TrackingEvent];

export type TrackingItemPayload = {
  item_id?: string;
  item_name?: string;
  item_category?: "machine" | "rural_property";
  item_variant?: string;
};

export type TrackingEventPayload = {
  event: TrackingEventName;
  /** Funnel surface — never phone numbers or message text. */
  source?: string;
  items?: TrackingItemPayload[];
  promotion_id?: string;
  promotion_name?: string;
};
