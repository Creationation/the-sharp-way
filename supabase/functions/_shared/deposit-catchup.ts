// One-time catch-up of the 5 € deposits that were not charged from 15 to 22 December 2026.
// Pure helpers: the notice email and the rule that decides whether a booking may be charged.

export const CATCHUP_REPLY_TO = "hello@sitdownvienna.app";

export type NoticeTemplate = "visited" | "no_show";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function buildNotice(input: {
  template: NoticeTemplate;
  lang: "de" | "en";
  firstName: string;
  bookingDate: string; // yyyy-MM-dd
  bookingTime: string; // HH:mm[:ss]
}): { subject: string; html: string; text: string } {
  const [y, m, d] = input.bookingDate.split("-");
  const dateDE = `${d}.${m}.${y}`;
  const dateEN = `${MONTHS_EN[Number(m) - 1]} ${Number(d)}, ${y}`;
  const time = input.bookingTime.slice(0, 5);
  const name = input.firstName.trim();
  const de = input.lang === "de";

  let subject: string;
  let paragraphs: string[]; // "**" marks bold

  if (input.template === "visited") {
    subject = de
      ? "Wichtige Information zu deiner 5 € Kaution bei Sitdown Vienna"
      : "Important information regarding your €5 deposit at Sitdown Vienna";
    paragraphs = de
      ? [
          `Hallo ${name},`,
          `vielen Dank für deinen Besuch bei uns im Salon am ${dateDE}.`,
          "Aufgrund eines technischen Fehlers in unserem Buchungssystem wurde die vereinbarte Kaution von 5,00 € vor deinem Termin nicht automatisch von deiner Karte abgebucht.",
          "Da die 5,00 € Kaution bei deinem Besuch vor Ort im Salon bereits von deinem Gesamtbetrag abgezogen wurde, holen wir diesen Einzug am **29.12.2026 um 10:00 Uhr** nach.",
          "Du musst nichts weiter unternehmen. Falls du dazu Fragen hast, antworte einfach direkt auf diese E-Mail.",
          "Dein Sitdown Vienna Team",
        ]
      : [
          `Hello ${name},`,
          `Thank you for visiting our salon on ${dateEN}.`,
          "Due to a technical error in our booking system, the €5.00 deposit was not automatically charged to your card prior to your appointment.",
          "Because the €5.00 deposit was already deducted from your total bill at the salon during your visit, this charge will be processed on **Dec 29, 2026 at 10:00 Vienna time**.",
          "No action is required on your part. If you have any questions, feel free to reply directly to this email.",
          "Your Sitdown Vienna Team",
        ];
  } else {
    subject = de
      ? "Information zu deiner Kaution bei Sitdown Vienna"
      : "Information regarding your deposit at Sitdown Vienna";
    paragraphs = de
      ? [
          `Hallo ${name},`,
          `zu deinem gebuchten Termin am ${dateDE} um ${time} Uhr konnten wir dich leider nicht im Salon begrüßen.`,
          "Gemäß unseren Stornierungsbedingungen wird bei Nichterscheinen die Kaution in Höhe von 5,00 € einbehalten. Aufgrund eines technischen Fehlers im System konnte dieser Betrag zum damaligen Zeitpunkt nicht abgebucht werden.",
          "Die Abbuchung der 5,00 € Kaution wird nun am **29.12.2026 um 10:00 Uhr** über deine hinterlegte Zahlungsmethode nachgeholt.",
          "Bei Fragen kannst du gerne direkt auf diese E-Mail antworten.",
          "Dein Sitdown Vienna Team",
        ]
      : [
          `Hello ${name},`,
          `You had an appointment scheduled with us on ${dateEN} at ${time}, which you were unable to attend.`,
          "In accordance with our cancellation policy, the €5.00 deposit is retained in the event of a no-show. Due to a technical error in our booking system, this charge could not be processed at that time.",
          "The €5.00 deposit will now be charged to your saved payment method on **Dec 29, 2026 at 10:00 Vienna time**.",
          "If you have any questions, please feel free to reply directly to this email.",
          "Your Sitdown Vienna Team",
        ];
  }

  const text = paragraphs.map((p) => p.replace(/\*\*/g, "")).join("\n\n");
  const body = paragraphs
    .map((p) => esc(p).replace(/\*\*(.+?)\*\*/g, '<strong style="color:#E8C48A;">$1</strong>'))
    .map((p) => `<p style="margin:0 0 16px;line-height:1.7;font-size:15px;color:#f5f0e8;">${p}</p>`)
    .join("\n      ");

  const html = `<!DOCTYPE html><html lang="${input.lang}"><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#ffffff;">
    <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:520px;margin:auto;background:#0f0f0f;color:#f5f0e8;padding:32px;border-radius:16px;">
      ${body}
      <p style="color:#777;font-size:11px;margin:14px 0 0;">© 2026 Sitdown Wien · Lavaterstrasse 2, 1220 Wien</p>
    </div>
  </body></html>`;

  return { subject, html, text };
}

export interface ChargeFacts {
  now: Date;
  chargeAfter: Date;
  excluded: boolean;
  noticeStatus: string; // pending | sending | sent | failed
  /** null = the bounce check itself could not be done */
  bounced: boolean | null;
  bookingStatus: string | null;
  bookingPaymentStatus: string | null;
  hasSavedCard: boolean;
  /** id of a payment that already exists in Stripe for this booking, if any */
  existingPaymentId: string | null;
}

/** Whether the single catch-up charge may be attempted, and why not otherwise. */
export function chargeDecision(f: ChargeFacts): { charge: boolean; reason: string } {
  if (f.now.getTime() < f.chargeAfter.getTime()) return { charge: false, reason: "too early" };
  if (f.excluded) return { charge: false, reason: "excluded by Diego" };
  if (f.noticeStatus !== "sent") return { charge: false, reason: `notice email not sent (${f.noticeStatus})` };
  if (f.bounced === null) return { charge: false, reason: "bounce check not possible" };
  if (f.bounced) return { charge: false, reason: "notice email bounced" };
  if (f.bookingStatus !== "confirmed") return { charge: false, reason: `booking is ${f.bookingStatus ?? "missing"}` };
  if (f.bookingPaymentStatus !== "verified") {
    return { charge: false, reason: `booking payment status is ${f.bookingPaymentStatus ?? "missing"}` };
  }
  if (!f.hasSavedCard) return { charge: false, reason: "no saved card" };
  if (f.existingPaymentId) return { charge: false, reason: `payment already exists in Stripe (${f.existingPaymentId})` };
  return { charge: true, reason: "ok" };
}
