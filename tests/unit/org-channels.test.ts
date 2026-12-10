import { describe, expect, it } from "vitest";
import {
  extractTenantConfig,
  mergeTenantMetadata,
  normalizeEnabledChannels,
  normalizeTenantConfig,
} from "@/lib/tenants";

describe("Canales habilitados por organización", () => {
  it("normaliza enabledChannels garantizando siempre whatsapp, orden estable y sin duplicados", () => {
    expect(normalizeEnabledChannels(undefined)).toBeNull();
    expect(normalizeEnabledChannels(null)).toBeNull();
    expect(normalizeEnabledChannels([])).toEqual(["whatsapp"]);
    expect(normalizeEnabledChannels(["tiktok", "instagram", "instagram"])).toEqual([
      "whatsapp",
      "instagram",
      "tiktok",
    ]);
    expect(normalizeEnabledChannels(["messenger", "invalido"])).toEqual([
      "whatsapp",
      "messenger",
    ]);
  });

  it("persiste y recupera enabledChannels dentro de organization.metadata.tenant", () => {
    const legacy = extractTenantConfig(null);
    expect(legacy.enabledChannels).toBeNull();

    const merged = mergeTenantMetadata(null, {
      enabledChannels: ["whatsapp", "instagram", "messenger"],
    });
    const parsed = extractTenantConfig(merged);
    expect(parsed.enabledChannels).toEqual(["whatsapp", "instagram", "messenger"]);

    const updated = mergeTenantMetadata(merged, {
      enabledChannels: ["tiktok"],
    });
    expect(extractTenantConfig(updated).enabledChannels).toEqual([
      "whatsapp",
      "tiktok",
    ]);
  });

  it("normalizeTenantConfig conserva enabledChannels null para organizaciones legacy", () => {
    const cfg = normalizeTenantConfig({ plan: "pro" });
    expect(cfg.enabledChannels).toBeNull();
  });
});
