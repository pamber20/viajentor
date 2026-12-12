/**
 * Preferencia de ancho de la barra lateral (expandida 224px ↔ angosta 60px solo íconos).
 * Se guarda en cookie para que el servidor renderice el ancho correcto desde SSR sin parpadeo.
 */

export const SIDEBAR_COOKIE = "viajentor_sidebar";

export type SidebarState = "expanded" | "collapsed";

export function normalizeSidebarState(raw?: string | null): SidebarState {
  return raw === "collapsed" ? "collapsed" : "expanded";
}

export function persistSidebarState(state: SidebarState): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SIDEBAR_COOKIE}=${state}; path=/; max-age=31536000; samesite=lax`;
}
