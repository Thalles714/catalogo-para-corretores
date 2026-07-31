/** App-level helpers. Keep free of secrets and legacy PHP imports. */

import { contact } from "@/data/contact";

export function appName(): string {
  return contact.brandName;
}
