/**
 * Shared search-open flag so the hero can pause autoplay while search is open.
 * Kept outside React tree to avoid prop-drilling through the server layout.
 */

let searchOpen = false;
const listeners = new Set<() => void>();

export function setSearchOpenStore(next: boolean) {
  if (searchOpen === next) return;
  searchOpen = next;
  for (const listener of listeners) listener();
}

export function subscribeSearchOpen(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

export function getSearchOpenSnapshot() {
  return searchOpen;
}

export function getSearchOpenServerSnapshot() {
  return false;
}
