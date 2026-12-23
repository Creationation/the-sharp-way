// Days a barber (or the whole salon, as one absence per barber) is closed.
// A booking on such a day is on hold: no 5 € deposit charge and no reminder,
// and cancelling it never costs the customer anything.

export interface Closure {
  barber_name: string;
  start_date: string; // yyyy-MM-dd, inclusive
  end_date: string; // yyyy-MM-dd, inclusive
}

/** True when the barber is closed on that date (plain Vienna calendar dates). */
export function isClosedFor(barberName: string, bookingDate: string, closures: Closure[]): boolean {
  const day = (bookingDate || "").slice(0, 10);
  return closures.some((c) =>
    c.barber_name === barberName && c.start_date <= day && day <= c.end_date
  );
}

/** Absences that touch [from, to]. Throws on a read error, so nothing is charged or sent blind. */
// deno-lint-ignore no-explicit-any
export async function loadClosures(sb: any, from: string, to: string): Promise<Closure[]> {
  const [abs, barbers] = await Promise.all([
    sb.from("barber_absences").select("barber_id, start_date, end_date").lte("start_date", to).gte("end_date", from),
    sb.from("barbers").select("id, name"),
  ]);
  if (abs.error) throw abs.error;
  if (barbers.error) throw barbers.error;
  const names = new Map<string, string>((barbers.data || []).map((b: { id: string; name: string }) => [b.id, b.name]));
  return (abs.data || [])
    .filter((a: { barber_id: string }) => names.has(a.barber_id))
    .map((a: { barber_id: string; start_date: string; end_date: string }) => ({
      barber_name: names.get(a.barber_id)!,
      start_date: a.start_date,
      end_date: a.end_date,
    }));
}
