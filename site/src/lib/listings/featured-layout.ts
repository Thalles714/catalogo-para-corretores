/**
 * Pure helper — featured Home grid by item count.
 * 0 → empty (caller handles); 1 → featured wide; 2/3/3+ → editorial grids.
 */
export function featuredLayoutMode(
  count: number,
): "empty" | "one" | "two" | "three" | "many" {
  if (count <= 0) return "empty";
  if (count === 1) return "one";
  if (count === 2) return "two";
  if (count === 3) return "three";
  return "many";
}

export function featuredGridClassName(count: number): string {
  const mode = featuredLayoutMode(count);
  switch (mode) {
    case "one":
      return "grid gap-6";
    case "two":
      return "grid gap-6 sm:grid-cols-2";
    case "three":
    case "many":
      return "grid gap-6 sm:grid-cols-2 lg:grid-cols-3";
    default:
      return "grid gap-6";
  }
}

/** Max items shown in Home featured strips. */
export const FEATURED_HOME_LIMIT = 3;
