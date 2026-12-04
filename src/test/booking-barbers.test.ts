import { describe, expect, it } from "vitest";
import { barberCanServeServices, eligibleBarbersForServices } from "@/lib/booking-barbers";

const barbers = [{ name: "Ibo" }, { name: "Ömer" }, { name: "Isa" }, { name: "Cansu" }];

describe("women appointment barber rule", () => {
  it("offers only Cansu for a women service", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "damen" }])).toEqual([{ name: "Cansu" }]);
    expect(barberCanServeServices("Ibo", [{ category: "damen" }])).toBe(false);
    expect(barberCanServeServices("Ömer", [{ category: "damen" }])).toBe(false);
    expect(barberCanServeServices("Isa", [{ category: "damen" }])).toBe(false);
    expect(barberCanServeServices("Cansu", [{ category: "damen" }])).toBe(true);
  });

  it("offers only Cansu when a women service is combined with another service", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "herren" }, { category: "damen" }])).toEqual([{ name: "Cansu" }]);
  });

  it("keeps every barber available for men and children services", () => {
    expect(eligibleBarbersForServices(barbers, [{ category: "herren" }, { category: "kinder" }])).toEqual(barbers);
  });
});
