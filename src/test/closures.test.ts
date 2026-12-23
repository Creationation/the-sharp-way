import { describe, expect, it } from "vitest";
import { isClosedFor } from "../../supabase/functions/_shared/closures";

// Salon closed for all barbers Jan 1 to Jan 6, 2027; Ibo also away Jan 7 to Jan 15.
const closures = [
  ...["Ibo", "Ömer", "Isa", "Cansu"].map((barber_name) => ({ barber_name, start_date: "2027-01-01", end_date: "2027-01-06" })),
  { barber_name: "Ibo", start_date: "2027-01-07", end_date: "2027-01-15" },
];

describe("bookings on a closure day are on hold (no 5 € charge, no reminder)", () => {
  it("holds every barber from Jan 1 to Jan 6 inclusive", () => {
    expect(isClosedFor("Isa", "2027-01-01", closures)).toBe(true);
    expect(isClosedFor("Ömer", "2027-01-02", closures)).toBe(true);
    expect(isClosedFor("Cansu", "2027-01-06", closures)).toBe(true);
  });
  it("reopens the salon on Jan 7, except for Ibo until Jan 15 inclusive", () => {
    expect(isClosedFor("Isa", "2027-01-07", closures)).toBe(false);
    expect(isClosedFor("Ibo", "2027-01-07", closures)).toBe(true);
    expect(isClosedFor("Ibo", "2027-01-15", closures)).toBe(true);
    expect(isClosedFor("Ibo", "2027-01-16", closures)).toBe(false);
  });
  it("leaves bookings outside the closure untouched", () => {
    expect(isClosedFor("Ibo", "2026-12-31", closures)).toBe(false);
  });
});
