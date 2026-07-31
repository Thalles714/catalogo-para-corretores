import { permanentRedirect } from "next/navigation";

/**
 * D-027 — /produtos was a foundation placeholder.
 * Permanent redirect to Home so bookmarks and old links land on the
 * public entry that chooses between /maquinas and /fazendas-sitios.
 * No duplicate public catalog content is served here.
 */
export default function ProdutosRedirectPage() {
  permanentRedirect("/");
}
