/**
 * Whether a primary-nav href should expose aria-current="page".
 * Hash/section links (e.g. /#sobre) never count as the current page.
 */
export function isNavActive(pathname: string, href: string): boolean {
  if (!href || href.includes("#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
