import { describe, expect, it } from "vitest";
import { buildNotice, chargeDecision, type ChargeFacts } from "../../supabase/functions/_shared/deposit-catchup";

const ok: ChargeFacts = {
  now: new Date("2026-12-29T09:00:00Z"), // 10:00 Vienna
  chargeAfter: new Date("2026-12-29T09:00:00Z"),
  excluded: false,
  noticeStatus: "sent",
  bounced: false,
  bookingStatus: "confirmed",
  bookingPaymentStatus: "verified",
  hasSavedCard: true,
  existingPaymentId: null,
};

describe("catch-up charge of the missed 5 € deposits", () => {
  it("charges a booking whose notice was sent, on 29.12.2026 at 10:00 Vienna time", () => {
    expect(chargeDecision(ok).charge).toBe(true);
  });
  it("never charges before that time", () => {
    expect(chargeDecision({ ...ok, now: new Date("2026-12-29T08:59:59Z") }).charge).toBe(false);
  });
  it("skips a booking Diego excluded", () => {
    expect(chargeDecision({ ...ok, excluded: true }).charge).toBe(false);
  });
  it("skips when the notice email failed, bounced or could not be checked", () => {
    expect(chargeDecision({ ...ok, noticeStatus: "failed" }).charge).toBe(false);
    expect(chargeDecision({ ...ok, noticeStatus: "pending" }).charge).toBe(false);
    expect(chargeDecision({ ...ok, bounced: true }).charge).toBe(false);
    expect(chargeDecision({ ...ok, bounced: null }).charge).toBe(false);
  });
  it("skips when a payment already exists in Stripe or the booking was already charged", () => {
    expect(chargeDecision({ ...ok, existingPaymentId: "pi_1" }).charge).toBe(false);
    expect(chargeDecision({ ...ok, bookingPaymentStatus: "charged" }).charge).toBe(false);
  });
});

describe("notice email", () => {
  it("greets with the first name and gives the charge date", () => {
    const m = buildNotice({ template: "visited", lang: "de", firstName: "Gabriel", bookingDate: "2026-12-18", bookingTime: "15:30:00" });
    expect(m.subject).toBe("Wichtige Information zu deiner 5 € Kaution bei Sitdown Vienna");
    expect(m.text).toContain("Hallo Gabriel,");
    expect(m.text).toContain("am 18.12.2026");
    expect(m.text).toContain("29.12.2026 um 10:00 Uhr");
  });
  it("does not say the deposit was deducted at the salon for a no-show", () => {
    const m = buildNotice({ template: "no_show", lang: "de", firstName: "Alexander", bookingDate: "2026-12-22", bookingTime: "16:00" });
    expect(m.text).toContain("am 22.12.2026 um 16:00 Uhr");
    expect(m.text).not.toContain("abgezogen");
  });
});
