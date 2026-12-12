"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Check,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import type { Branding } from "@/lib/branding";
import { persistSidebarState, type SidebarState } from "@/lib/sidebar";
import type { ThemePreference } from "@/lib/theme";
import type { AccessibleOrganization } from "@/server/tenants";
import { cn, initials } from "@/lib/utils";
import { appNavGroups, isNavActive, SETTINGS_ITEM, type NavItem } from "@/lib/nav";
import { signOut } from "@/lib/auth/client";
import { useEvents } from "@/components/use-events";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo, BrandTile } from "@/components/brand-mark";
import {
  BUILD_COMMIT,
  UNVERIFIED_COMMIT_NOTE,
  versionLabel,
  versionTitle,
  type ResolvedCommit,
} from "@/lib/version";

/**
 * Un renglón del menú, como el `side-item` del mockup de la landing: texto
 * semibold, esquinas de 9px y, activo, lavado del acento con tinta azul.
 * Exportado para la vista previa de Configuración → Marca, que pinta la barra.
 */
export function navItemClass(active: boolean) {
  return cn(
    "flex items-center gap-[10px] rounded-sm px-2.5 py-2 text-[13.5px] font-semibold transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "bg-brand-tint text-brand-text"
      : "text-text-2 hover:bg-accent hover:text-foreground"
  );
}

type HoverTooltip = {
  label: string;
  top: number;
  badge?: number;
};

export function AppNav({
  branding,
  userName,
  role,
  superAdmin = false,
  impersonating = false,
  activeOrganizationId,
  accessibleOrganizations = [],
  theme,
  initialSidebarState = "expanded",
  commit,
  agenda = false,
  kicker = "CRM · WhatsApp",
  open = false,
  onClose,
}: {
  branding: Branding;
  userName: string;
  role: string;
  superAdmin?: boolean;
  impersonating?: boolean;
  activeOrganizationId?: string;
  accessibleOrganizations?: AccessibleOrganization[];
  theme: ThemePreference;
  initialSidebarState?: SidebarState;
  commit?: ResolvedCommit;
  kicker?: string;
  agenda?: boolean;
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [switchingOrg, setSwitchingOrg] = useState(false);
  const [collapsed, setCollapsed] = useState(initialSidebarState === "collapsed");
  const [tooltip, setTooltip] = useState<HoverTooltip | null>(null);
  const [orgPopoverOpen, setOrgPopoverOpen] = useState(false);
  const [userPopoverOpen, setUserPopoverOpen] = useState(false);
  const asideRef = useRef<HTMLElement | null>(null);

  const isLightRail = branding.sidebarTone === "light";

  async function refetchUnread() {
    const res = await fetch("/api/conversations").catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json()) as {
      conversations: { unreadCount: number }[];
    };
    setUnread(data.conversations.reduce((a, c) => a + c.unreadCount, 0));
  }

  useEffect(() => {
    void refetchUnread();
  }, [activeOrganizationId]);

  useEvents({
    onMessageNew: () => void refetchUnread(),
    onConversationUpdated: () => void refetchUnread(),
  });

  // Cierra popovers flotantes al navegar, al hacer clic fuera o con Escape
  useEffect(() => {
    setOrgPopoverOpen(false);
    setUserPopoverOpen(false);
    setTooltip(null);
  }, [pathname, collapsed]);

  useEffect(() => {
    if (!orgPopoverOpen && !userPopoverOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (asideRef.current && !asideRef.current.contains(e.target as Node)) {
        setOrgPopoverOpen(false);
        setUserPopoverOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOrgPopoverOpen(false);
        setUserPopoverOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [orgPopoverOpen, userPopoverOpen]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      persistSidebarState(next ? "collapsed" : "expanded");
      return next;
    });
  }

  function showTooltipFor(el: HTMLElement, label: string, badge?: number) {
    if (!collapsed) return;
    const rect = el.getBoundingClientRect();
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      badge: badge && badge > 0 ? badge : undefined,
    });
  }

  function hideTooltip() {
    setTooltip(null);
  }

  async function handleSwitchOrganization(targetOrgId: string) {
    if (!targetOrgId || targetOrgId === activeOrganizationId) return;
    setSwitchingOrg(true);
    try {
      const res = await fetch("/api/tenants/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: targetOrgId }),
      });
      if (res.ok) {
        setOrgPopoverOpen(false);
        router.refresh();
      }
    } finally {
      setSwitchingOrg(false);
    }
  }

  const version = commit ?? { commit: BUILD_COMMIT, verified: BUILD_COMMIT !== "" };
  const groups = appNavGroups({ agenda, superAdmin, role });
  const roleLabel = superAdmin
    ? "SuperAdmin"
    : role === "owner"
      ? "Propietario"
      : "Equipo";

  function renderItem(item: NavItem) {
    const active = isNavActive(pathname, item.href);
    const badgeCount = item.badge && unread > 0 ? unread : 0;

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        onMouseEnter={(e) => showTooltipFor(e.currentTarget, item.label, badgeCount)}
        onMouseLeave={hideTooltip}
        onFocus={(e) => showTooltipFor(e.currentTarget, item.label, badgeCount)}
        onBlur={hideTooltip}
        className={cn(
          navItemClass(active),
          collapsed && "lg:relative lg:mx-auto lg:h-9 lg:w-9 lg:justify-center lg:gap-0 lg:px-0 lg:py-0"
        )}
      >
        <item.icon
          className={cn("h-5 w-5 shrink-0", active ? "text-brand" : "text-text-3")}
          strokeWidth={1.8}
          aria-hidden
        />
        <span className={cn("flex-1 truncate", collapsed && "lg:hidden")}>
          {item.label}
        </span>
        {badgeCount > 0 && (
          <span
            className={cn(
              "flex items-center justify-center rounded-full bg-brand font-bold text-brand-fg tabular-nums",
              collapsed
                ? "h-[18px] min-w-[18px] px-1.5 text-[10.5px] lg:absolute lg:-right-1 lg:-top-1 lg:h-4 lg:min-w-4 lg:px-1 lg:text-[9.5px]"
                : "h-[18px] min-w-[18px] px-1.5 text-[10.5px]"
            )}
          >
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        )}
      </Link>
    );
  }

  // Solo mostramos el selector si hay más de 1 agencia para alternar o si estamos en modo soporte
  const showOrgSwitcher = accessibleOrganizations.length > 1 || impersonating;

  return (
    <aside
      ref={asideRef}
      className={cn(
        isLightRail
          ? "border-r border-border bg-card text-foreground"
          : "nav-dark border-r bg-subtle text-foreground",
        "fixed inset-y-0 left-0 z-50 flex h-dvh w-[17rem] shrink-0 flex-col px-3 pb-3 pt-3.5 transition-[transform,visibility,width] duration-200",
        "lg:static lg:visible lg:z-auto lg:h-full lg:translate-x-0",
        collapsed ? "lg:w-[60px] lg:px-2" : "lg:w-56",
        open ? "visible translate-x-0 shadow-pop" : "invisible -translate-x-full"
      )}
    >
      {/* Header fijo: Marca y botón para colapsar/expandir */}
      <div
        className={cn(
          "shrink-0 mb-3 flex items-start gap-1.5 pt-0.5",
          collapsed ? "px-2 lg:flex-col lg:items-center lg:gap-2 lg:px-0" : "px-2"
        )}
      >
        <button
          onClick={onClose}
          aria-label="Cerrar el menú"
          className="-ml-1 mt-0.5 rounded-md p-1.5 text-text-3 hover:bg-accent hover:text-foreground lg:hidden"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>

        {/* Marca completa en móvil y en escritorio expandido */}
        <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
          <BrandLogo branding={branding} />
          <span className="kicker mt-1.5 block">{kicker}</span>
        </div>

        {/* Mosaico cuadrado en escritorio colapsado (igual al rail de referencia) */}
        {collapsed && (
          <Link
            href="/inbox"
            aria-label={branding.name}
            onMouseEnter={(e) => showTooltipFor(e.currentTarget, branding.name)}
            onMouseLeave={hideTooltip}
            className="hidden lg:flex items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandTile branding={branding} className="h-9 w-9" />
          </Link>
        )}

        {/* Botón de colapsar en modo expandido (solo escritorio) */}
        {!collapsed && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Contraer barra lateral"
            title="Contraer barra lateral"
            className="hidden lg:inline-flex shrink-0 items-center justify-center rounded-sm p-1.5 text-text-3 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.8} />
          </button>
        )}
      </div>

      {/* Selector de Agencia Activa */}
      {showOrgSwitcher && (
        <div className={cn("shrink-0 mb-3", collapsed ? "px-1 lg:px-0" : "px-1")}>
          {/* Vista expandida */}
          <div className={cn(collapsed && "lg:hidden")}>
            <label
              htmlFor="active-tenant-select"
              className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-3"
            >
              <Building2 className="h-3 w-3 shrink-0" />
              <span>Agencia ({accessibleOrganizations.length})</span>
            </label>
            <select
              id="active-tenant-select"
              disabled={switchingOrg}
              value={activeOrganizationId ?? ""}
              onChange={(e) => void handleSwitchOrganization(e.target.value)}
              className={cn(
                "w-full truncate rounded-sm border bg-subtle px-2 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring",
                impersonating && "border-warning-text text-warning-text"
              )}
            >
              {accessibleOrganizations.map((org) => (
                <option
                  key={org.id}
                  value={org.id}
                  className="bg-background text-foreground"
                >
                  {org.name}
                  {org.status === "suspended" ? " (Suspendida)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Vista colapsada: botón compacto con popover lateral */}
          {collapsed && (
            <div className="relative hidden lg:flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setUserPopoverOpen(false);
                  setOrgPopoverOpen((v) => !v);
                }}
                onMouseEnter={(e) =>
                  showTooltipFor(
                    e.currentTarget,
                    `Cambiar agencia (${accessibleOrganizations.length})`
                  )
                }
                onMouseLeave={hideTooltip}
                aria-label="Cambiar agencia"
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-sm border transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  impersonating
                    ? "border-warning-text text-warning-text"
                    : "border-border text-text-2 hover:text-foreground"
                )}
              >
                <Building2 className="h-4 w-4" strokeWidth={1.8} />
              </button>

              {orgPopoverOpen && (
                <div className="fixed left-[68px] top-16 z-[70] w-60 rounded-lg border border-border-strong bg-popover p-2 text-popover-foreground shadow-pop">
                  <p className="px-2 py-1 text-[11px] font-semibold text-text-3">
                    Agencia activa ({accessibleOrganizations.length})
                  </p>
                  <div className="mt-1 max-h-64 space-y-0.5 overflow-y-auto">
                    {accessibleOrganizations.map((org) => {
                      const selected = org.id === activeOrganizationId;
                      return (
                        <button
                          key={org.id}
                          type="button"
                          disabled={switchingOrg}
                          onClick={() => void handleSwitchOrganization(org.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-xs font-medium transition-colors",
                            selected
                              ? "bg-brand-tint text-brand-text font-semibold"
                              : "text-foreground hover:bg-accent"
                          )}
                        >
                          <span className="truncate">
                            {org.name}
                            {org.status === "suspended" ? " (Suspendida)" : ""}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Menú de secciones central con scroll independiente */}
      <nav
        onScroll={hideTooltip}
        className={cn(
          "flex-1 min-h-0 overflow-y-auto scrollbar-thin",
          collapsed ? "space-y-3.5 pr-1 lg:space-y-1 lg:pr-0" : "space-y-3.5 pr-1"
        )}
        aria-label="Secciones"
      >
        {groups.map((group, i) => (
          <div key={group.title ?? i} className="flex flex-col gap-0.5">
            {collapsed && i > 0 && (
              <div
                className="hidden lg:block mx-2 my-1.5 h-px bg-border"
                aria-hidden
              />
            )}
            {group.title && (
              <span
                className={cn("kicker mb-1 block px-2.5", collapsed && "lg:hidden")}
                aria-hidden
              >
                {group.title}
              </span>
            )}
            {group.items.map(renderItem)}
          </div>
        ))}
      </nav>

      {/* Pie inferior FIJO: Ajustes, Usuario, Tema, Logout y Expandir */}
      <div className="shrink-0 mt-2 border-t border-border pt-2 flex flex-col gap-1">
        {renderItem(SETTINGS_ITEM)}

        {/* Bloque de usuario: expandido */}
        <div
          className={cn(
            "flex items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-accent",
            collapsed && "lg:hidden"
          )}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text">
            {initials(userName)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-semibold">{userName}</span>
            <span className="block truncate text-[10.5px] text-text-3">
              {roleLabel} · En línea
            </span>
          </span>
          <ThemeToggle initial={theme} />
          <button
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="rounded p-1 text-text-3 hover:text-foreground"
            onClick={async () => {
              await signOut();
              router.push("/login");
              router.refresh();
            }}
          >
            <LogOut className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        {/* Bloque de usuario + botón expandir: colapsado (solo escritorio) */}
        {collapsed && (
          <div className="hidden lg:flex flex-col items-center gap-1 pt-0.5">
            <button
              type="button"
              onClick={() => {
                setOrgPopoverOpen(false);
                setUserPopoverOpen((v) => !v);
              }}
              onMouseEnter={(e) => showTooltipFor(e.currentTarget, `${userName} (${roleLabel})`)}
              onMouseLeave={hideTooltip}
              aria-label={`Cuenta de ${userName}`}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {initials(userName)}
            </button>

            <button
              type="button"
              onClick={toggleCollapsed}
              onMouseEnter={(e) => showTooltipFor(e.currentTarget, "Expandir barra lateral")}
              onMouseLeave={hideTooltip}
              aria-label="Expandir barra lateral"
              className="flex h-8 w-9 items-center justify-center rounded-sm text-text-3 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.8} />
            </button>

            {userPopoverOpen && (
              <div className="fixed bottom-3 left-[68px] z-[70] w-56 rounded-lg border border-border-strong bg-popover p-3 text-popover-foreground shadow-pop space-y-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">{userName}</p>
                  <p className="truncate text-[11px] text-text-3">{roleLabel} · En línea</p>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="text-xs text-text-2">Tema</span>
                  <ThemeToggle initial={theme} />
                </div>

                {(superAdmin || role === "owner" || role === "admin") && (
                  <p
                    className="font-mono text-[10px] text-text-3"
                    title={versionTitle(branding.name, version)}
                  >
                    {versionLabel(version.commit)}
                  </p>
                )}

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs font-semibold text-danger-text hover:bg-danger-tint"
                  onClick={async () => {
                    await signOut();
                    router.push("/login");
                    router.refresh();
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        )}

        {(superAdmin || role === "owner" || role === "admin") && (
          <p
            className={cn(
              "px-2 font-mono text-[10px] tracking-[0.06em] text-text-3",
              collapsed && "lg:hidden"
            )}
            title={versionTitle(branding.name, version)}
          >
            {versionLabel(version.commit)}
            {version.commit && !version.verified && (
              <span className="mt-0.5 flex items-center gap-1">
                <AlertTriangle
                  className="h-3 w-3 shrink-0 text-warning-text"
                  strokeWidth={2}
                  aria-hidden
                />
                {UNVERIFIED_COMMIT_NOTE}
              </span>
            )}
          </p>
        )}
      </div>

      {/* Tooltip flotante en posición fija (nunca se recorta por el scroll del nav) */}
      {collapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top }}
          className="pointer-events-none fixed left-[68px] z-[80] hidden -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-md border border-border-strong bg-popover px-2.5 py-1.5 text-xs font-semibold text-popover-foreground shadow-pop lg:inline-flex"
        >
          <span>{tooltip.label}</span>
          {tooltip.badge && (
            <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-brand-fg tabular-nums">
              {tooltip.badge}
            </span>
          )}
        </div>
      )}
    </aside>
  );
}
