export type TakenRow = { booking_time: string; is_start: boolean | null };

const toMin = (t: string) => {
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
};
const toTime = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const roundUp30 = (min: number) => Math.max(30, Math.ceil((min || 30) / 30) * 30);

/**
 * Returns the start times from `slots` that cannot be booked: a start S is free
 * only if every 30-min slot from S to S + duration (rounded up to 30) is not
 * covered by a booking, not blocked, inside working hours and its hour has capacity.
 */
export function unavailableStarts(opts: {
  slots: string[];
  rows: TakenRow[];
  blocked: string[];
  hourCap: number;
  durationMin: number;
  workEnd?: string | null;
}): string[] {
  const covered = new Set<string>();
  const perHour: Record<string, number> = {};
  for (const r of opts.rows) {
    const t = r.booking_time.slice(0, 5);
    covered.add(t);
    if (r.is_start) perHour[t.slice(0, 2)] = (perHour[t.slice(0, 2)] || 0) + 1;
  }
  const busy = new Set<string>([...covered, ...opts.blocked.map(b => b.slice(0, 5))]);
  Object.entries(perHour).forEach(([h, n]) => {
    if (n >= opts.hourCap) busy.add(`${h}:00`).add(`${h}:30`);
  });
  const dur = roundUp30(opts.durationMin);
  const endLimit = opts.workEnd ? toMin(opts.workEnd) : null;
  return opts.slots.filter(s => {
    const start = toMin(s);
    if (endLimit !== null && start + dur > endLimit) return true;
    for (let o = 0; o < dur; o += 30) if (busy.has(toTime(start + o))) return true;
    return false;
  });
}
