import { describe, expect, it } from "vitest";
import { chargeWindow, isDueForDeposit, viennaKey } from "../../supabase/functions/charge-daily-deposits/window";

// 23 Dec 2026 09:05 UTC = 10:05 in Vienna (winter time)
const now = new Date("2026-12-23T09:05:00Z");
const w = chargeWindow(now);

describe("5 € deposit · charged once the appointment is within 24 hours", () => {
  it("uses Vienna time", () => {
    expect(viennaKey(now)).toBe("2026-12-23 10:05");
    expect(w.to).toBe("2026-12-24 10:05");
  });

  it("charges an appointment later today", () => {
    expect(isDueForDeposit("2026-12-23", "15:00", w)).toBe(true);
  });

  it("charges an appointment tomorrow that is less than 24 hours away", () => {
    expect(isDueForDeposit("2026-12-24", "10:00", w)).toBe(true);
  });

  it("does not charge an appointment more than 24 hours away", () => {
    expect(isDueForDeposit("2026-12-24", "10:30", w)).toBe(false);
    expect(isDueForDeposit("2029-12-24", "10:00", w)).toBe(false);
  });

  it("never charges an appointment that already started or is in the past", () => {
    expect(isDueForDeposit("2026-12-23", "10:00", w)).toBe(false);
    expect(isDueForDeposit("2026-12-22", "15:00", w)).toBe(false);
    expect(isDueForDeposit("2026-12-15", "11:00", w)).toBe(false);
  });
});
