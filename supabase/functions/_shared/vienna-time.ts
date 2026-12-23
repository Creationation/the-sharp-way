// Pure helpers: which bookings enter the 24h window before their appointment.
// Keys are Vienna wall-clock strings "yyyy-MM-dd HH:mm", which compare as text.

export function viennaKey(d: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Vienna",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

export function chargeWindow(now: Date): { from: string; to: string } {
  return { from: viennaKey(now), to: viennaKey(new Date(now.getTime() + 24 * 3600 * 1000)) };
}

/** True when the appointment has not started yet and starts within the next 24 hours. */
export function isDueForDeposit(
  bookingDate: string,
  bookingTime: string,
  window: { from: string; to: string },
): boolean {
  const key = `${bookingDate} ${(bookingTime || "").slice(0, 5)}`;
  return key > window.from && key <= window.to;
}

/** Hours from now until the appointment, both read as Vienna wall-clock time. */
export function hoursUntilAppointment(bookingDate: string, bookingTime: string, now: Date): number {
  const naive = (key: string) => Date.parse(`${key.replace(" ", "T")}:00Z`);
  const appt = naive(`${bookingDate} ${(bookingTime || "10:00").slice(0, 5)}`);
  return (appt - naive(viennaKey(now))) / 3600000;
}
