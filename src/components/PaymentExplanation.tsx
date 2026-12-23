import { Lock, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export default function PaymentExplanation() {
  const { lang } = useLanguage();
  const isDE = lang === "de";

  const title = isDE ? "Warum benötigen wir Ihre Kartendaten?" : "Why do we need your card details?";
  const intro = isDE
    ? "Wir verifizieren Ihre Karte, um Ihren Termin zu sichern. Die 5 € Kaution wird vor dem Termin abgebucht. Die 5 € werden vor Ort vom Preis abgezogen."
    : "We verify your card to secure your appointment. The €5 deposit is charged before the appointment. The €5 is deducted from the price at the salon.";
  const howItWorks = isDE ? "So funktioniert es:" : "How it works:";
  const items = isDE
    ? [
        "Mehr als 24 Std. vorher gebucht: Ihre Karte wird nur verifiziert · 5 € werden 24 Std. vor dem Termin automatisch abgebucht.",
        "Weniger als 24 Std. vor dem Termin gebucht: Die 5 € Kaution wird sofort bei der Buchung abgebucht.",
        "Bei rechtzeitiger Stornierung (mehr als 24 Stunden vorher): Es wird nichts abgebucht",
        "Bei Stornierung weniger als 24 Stunden vorher oder bei Nichterscheinen: Die 5 € Kaution wird einbehalten.",
      ]
    : [
        "Booked more than 24h in advance: Your card is only verified · €5 is charged automatically 24h before the appointment.",
        "Booked less than 24h before: The €5 deposit is charged immediately at booking.",
        "Cancelled more than 24 hours before: Nothing is charged.",
        "Late cancellation or no-show: The €5 deposit is retained.",
      ];
  const secure = isDE
    ? "Ihre Daten sind sicher. Die Zahlung wird über Stripe verarbeitet, einen der weltweit führenden Zahlungsanbieter."
    : "Your data is safe. Payment is processed via Stripe, one of the world's leading payment providers.";

  return (
    <div className="rounded-xl p-5 mb-5 bg-copper/5 border border-copper/20">
      <div className="flex items-center gap-2 mb-3">
        <Lock size={16} className="text-copper" />
        <h4 className="text-sm font-semibold text-copper">{title}</h4>
      </div>

      <p className="text-xs leading-relaxed mb-3 text-muted-foreground">{intro}</p>

      <div className="text-xs font-semibold mb-2 text-foreground">{howItWorks}</div>

      <ul className="space-y-2 mb-4">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
            <span className="flex-shrink-0 mt-0.5">
              <ShieldCheck size={13} className="text-copper" />
            </span>
            {item}
          </li>
        ))}
      </ul>

      <p className="text-[11px] leading-relaxed text-muted-foreground">{secure}</p>

      <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-copper/20">
        <Lock size={11} className="text-muted-foreground" />
        <span className="text-[10px] font-medium tracking-wide uppercase text-muted-foreground">
          Powered by Stripe
        </span>
      </div>
    </div>
  );
}
