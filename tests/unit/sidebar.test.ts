import { describe, expect, it } from "vitest";
import { normalizeSidebarState } from "@/lib/sidebar";
import { normalizeBranding } from "@/lib/branding";

describe("sidebar state & tone", () => {
  it("defaults sidebar state to expanded when cookie is missing or invalid", () => {
    expect(normalizeSidebarState(undefined)).toBe("expanded");
    expect(normalizeSidebarState(null)).toBe("expanded");
    expect(normalizeSidebarState("")).toBe("expanded");
    expect(normalizeSidebarState("other")).toBe("expanded");
  });

  it("preserves collapsed state when explicitly stored", () => {
    expect(normalizeSidebarState("collapsed")).toBe("collapsed");
    expect(normalizeSidebarState("expanded")).toBe("expanded");
  });

  it("normalizes sidebarTone in branding with dark as default", () => {
    expect(normalizeBranding(null).sidebarTone).toBe("dark");
    expect(normalizeBranding({ name: "Viajentor" }).sidebarTone).toBe("dark");
    expect(normalizeBranding({ name: "Viajentor", sidebarTone: "light" }).sidebarTone).toBe("light");
    expect(normalizeBranding({ name: "Viajentor", sidebarTone: "dark" }).sidebarTone).toBe("dark");
  });
});
