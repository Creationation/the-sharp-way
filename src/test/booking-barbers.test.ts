import { describe, expect, it } from "vitest";
import { barberCanServeServices, eligibleBarbersForServices, hasMixedServiceGroups } from "@/lib/booking-barbers";

const barbers = [{ name: "Ibo" }, { name: "Ömer" }, { name: "Isa" }, { name: "Cansu" }];
const maleBarbers = [{ name: "Ibo" }, { name: "Ömer" }, { name: "Isa" }];

describe("appointment barber rules", () => {
  it("offers only Cansu for women services", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "damen" }])).toEqual([{ name: "Cansu" }]);
    expect(barberCanServeServices("Ibo", [{ category: "damen" }])).toBe(false);
    expect(barberCanServeServices("Ömer", [{ category: "damen" }])).toBe(false);
    expect(barberCanServeServices("Isa", [{ category: "damen" }])).toBe(false);
    expect(barberCanServeServices("Cansu", [{ category: "damen" }])).toBe(true);
  });

  it("offers only the male barbers for men services", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "herren" }])).toEqual(maleBarbers);
    expect(barberCanServeServices("Cansu", [{ category: "herren" }])).toBe(false);
    expect(barberCanServeServices("Ibo", [{ category: "herren" }])).toBe(true);
  });

  it("keeps children services with the male barbers because Cansu is women-only", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "kinder" }])).toEqual(maleBarbers);
    expect(barberCanServeServices("Cansu", [{ category: "kinder" }])).toBe(false);
  });

  it("allows men and children services together with a male barber", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "herren" }, { category: "kinder" }])).toEqual(maleBarbers);
  });

  it("requires separate bookings when women services are mixed with another category", () => {
    const services = [{ category: "herren" as const }, { category: "damen" as const }];
    expect(hasMixedServiceGroups(services)).toBe(true);
    expect(eligibleBarbersForServices(barbers, services)).toEqual([]);
    expect(barberCanServeServices("Cansu", services)).toBe(false);
    expect(barberCanServeServices("Ibo", services)).toBe(false);
  });
});
