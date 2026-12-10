import { describe, expect, it } from "vitest";
import { emailSettingsInputSchema } from "@/server/email/settings";
import {
  buildBookingEmailTemplate,
  buildEscalationEmailTemplate,
  buildQuoteEmailTemplate,
  buildTestEmailTemplate,
  buildVoucherEmailTemplate,
} from "@/server/email/templates";
import { settingsSections } from "@/lib/nav";
import type { TravelQuoteDto } from "@/server/travel/quotes";
import type { TravelVoucherDto } from "@/server/travel/trips";

describe("Configuración de correo SMTP (Viajentor 2.0)", () => {
  it("valida correctamente una configuración SMTP de organización", () => {
    const ok = emailSettingsInputSchema.safeParse({
      fromName: "Viajentor Tours",
      fromEmail: "reservas@viajentor.com",
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: "reservas@viajentor.com",
      smtpPass: "app-password-123",
      enabled: true,
      sendOnBooking: true,
    });
    expect(ok.success).toBe(true);

    const badEmail = emailSettingsInputSchema.safeParse({
      fromName: "Viajentor",
      fromEmail: "no-es-correo",
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
      smtpUser: "user",
    });
    expect(badEmail.success).toBe(false);

    const badPort = emailSettingsInputSchema.safeParse({
      fromName: "Viajentor",
      fromEmail: "ok@viajentor.com",
      smtpHost: "smtp.gmail.com",
      smtpPort: 99999,
      smtpUser: "user",
    });
    expect(badPort.success).toBe(false);
  });

  it("incluye la pestaña Correo en Configuración → Negocio", () => {
    const sections = settingsSections({});
    const negocio = sections.find((s) => s.title === "Negocio");
    expect(negocio?.links.some((l) => l.href === "/settings/email" && l.label === "Correo")).toBe(
      true
    );
  });

  it("genera plantillas HTML seguras para prueba SMTP, citas, cotizaciones y vouchers", () => {
    const testTpl = buildTestEmailTemplate({
      organizationName: "Viajentor <Tours>",
      fromEmail: "reservas@viajentor.com",
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
    });
    expect(testTpl.subject).toContain("Viajentor <Tours>");
    expect(testTpl.html).toContain("Viajentor &lt;Tours&gt;");
    expect(testTpl.html).not.toContain("<Tours>");

    const bookingTpl = buildBookingEmailTemplate({
      organizationName: "Viajentor",
      clientName: "Ana Pérez",
      scheduledAtLabel: "10 dic 2026, 10:00 a.m.",
      durationMinutes: 30,
      meetingLink: "https://meet.google.com/abc-defg-hij",
      rescheduled: true,
    });
    expect(bookingTpl.subject).toContain("reprogramada");
    expect(bookingTpl.html).toContain("Unirse a la reunión");

    const quoteTpl = buildQuoteEmailTemplate({
      agencyName: "Viajentor",
      quote: {
        id: "qt_1",
        quoteNumber: "COT-2026-0009",
        clientName: "Carlos Ruiz",
        destination: "Cancún",
        originCity: "Medellín",
        startDate: "2027-05-01",
        endDate: "2027-05-05",
        nights: 4,
        passengers: 2,
        childPassengers: 0,
        currency: "COP",
        totals: { finalTotal: 4_500_000 },
      } as TravelQuoteDto,
      customMessage: "Te adjunto la propuesta acordada.",
      hasPdfAttachment: true,
    });
    expect(quoteTpl.subject).toContain("COT-2026-0009");
    expect(quoteTpl.html).toContain("Cancún");
    expect(quoteTpl.html).toContain("Adjuntamos el documento PDF completo");

    const voucherTpl = buildVoucherEmailTemplate({
      agencyName: "Viajentor",
      voucher: {
        id: "vch_1",
        voucherNumber: "VCH-2026-0004",
        hotelDetails: {
          name: "Riu Republica",
          confirmationNumber: "CONF-9988",
        },
      } as unknown as TravelVoucherDto,
      quote: {
        clientName: "Carlos Ruiz",
        destination: "Punta Cana",
        startDate: "2027-06-01",
        endDate: "2027-06-05",
      },
      hasPdfAttachment: true,
    });
    expect(voucherTpl.subject).toContain("VCH-2026-0004");
    expect(voucherTpl.html).toContain("Riu Republica");
    expect(voucherTpl.html).toContain("CONF-9988");

    const escalationTpl = buildEscalationEmailTemplate({
      organizationName: "Viajentor",
      contactName: "María <VIP>",
      contactPhone: "+573001234567",
      channel: "WhatsApp",
      reasonLabel: "El cliente pidió hablar con un humano",
      lastMessage: "Necesito hablar con un asesor <urgente>",
      inboxUrl: "https://app.viajentor.com/inbox",
    });
    expect(escalationTpl.subject).toContain("Atención humana requerida");
    expect(escalationTpl.subject).toContain("María <VIP>");
    expect(escalationTpl.html).toContain("María &lt;VIP&gt;");
    expect(escalationTpl.html).toContain("&lt;urgente&gt;");
    expect(escalationTpl.html).toContain("Abrir Bandeja de entrada");
    expect(escalationTpl.text).toContain("+573001234567");
  });

  it("permite activar o desactivar notifyOnEscalation en el esquema SMTP", () => {
    const withDefault = emailSettingsInputSchema.parse({
      fromName: "Viajentor",
      fromEmail: "ok@viajentor.com",
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
      smtpUser: "user",
    });
    expect(withDefault.notifyOnEscalation).toBe(true);

    const disabled = emailSettingsInputSchema.parse({
      fromName: "Viajentor",
      fromEmail: "ok@viajentor.com",
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
      smtpUser: "user",
      notifyOnEscalation: false,
    });
    expect(disabled.notifyOnEscalation).toBe(false);
  });
});
