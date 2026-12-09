import { describe, it, expect } from "vitest";
import { unavailableStarts } from "@/lib/slot-availability";

const slots = ["09:00", "09:30", "10:00", "10:30", "11:00"];
const rows = [{ booking_time: "10:00", is_start: true }, { booking_time: "10:30", is_start: false }];

describe("unavailableStarts", () => {
  it("60 min booking at 10:00 blocks 10:00 and 10:30; 30 min service keeps 09:30 free", () => {
    const u = unavailableStarts({ slots, rows, blocked: [], hourCap: 2, durationMin: 30 });
    expect(u).toEqual(["10:00", "10:30"]);
  });
  it("60 min service cannot start at 09:30", () => {
    const u = unavailableStarts({ slots, rows, blocked: [], hourCap: 2, durationMin: 60 });
    expect(u).toContain("09:30");
    expect(u).not.toContain("09:00");
  });
  it("respects end of working hours", () => {
    const u = unavailableStarts({ slots, rows: [], blocked: [], hourCap: 2, durationMin: 60, workEnd: "11:00" });
    expect(u).toEqual(["10:30", "11:00"]);
  });
});
