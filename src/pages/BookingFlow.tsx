import { unavailableStarts } from "@/lib/slot-availability";
import { useState, useEffect, useCallback, useRef, useMemo, useLayoutEffect } from "react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { ArrowLeft, Star, Check, CalendarDays, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { useBarbers, type Barber } from "@/hooks/useBarbers";
import { useServices } from "@/hooks/useServices";
import { toast } from "sonner";
import PaymentExplanation from "@/components/PaymentExplanation";
import { barberCanServeServices, eligibleBarbersForServices, hasMixedServiceGroups, hasWomenService } from "@/lib/booking-barbers";

type ServiceItem = { id?: string; name: string; price: string; duration: string; category?: "herren" | "damen" | "kinder" };

const DAY_ABBR: Record<string, string[]> = {
  en: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"],
  de: ["SO", "MO", "DI", "MI", "DO", "FR", "SA"],
};

const MONTH_ABBR: Record<string, string[]> = {
  en: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"],
  de: ["JAN", "FEB", "MÄR", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"],
};

// Generate next 6 open days from a start date (Mon–Sat, skip Sunday=0)
function getAvailableDates(from?: Date): Date[] {
  const result: Date[] = [];
  const d = from ? new Date(from) : new Date();
  if (!from) d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  while (result.length < 6) {
    if (d.getDay() !== 0) result.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return result;
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const MONTH_NAMES: Record<string, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};

const allTimeSlots: string[] = [];
for (let h = 10; h <= 19; h++) {
  allTimeSlots.push(`${h.toString().padStart(2, "0")}:00`);
  allTimeSlots.push(`${h.toString().padStart(2, "0")}:30`);
}

const shiftSlot = (slot: string, minutes: number): string => {
  const [h, m] = slot.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${Math.floor(total / 60).toString().padStart(2, "0")}:${(total % 60).toString().padStart(2, "0")}`;
};

const computeLastAllowedSlot = (
  selected: { name: string }[],
  categoryByName: Map<string, string>,
  isSaturday = false,
): string => {
  // Sa: Shop schließt um 18:00 statt 19:00 · letzter Slot eine Stunde früher
  const offset = isSaturday ? -60 : 0;
  if (selected.length === 0) return shiftSlot("19:30", offset);
  if (selected.some(s => categoryByName.get(s.name) === "damen")) return shiftSlot("17:00", offset);
  if (selected.length >= 2) return shiftSlot("17:30", offset);
  return shiftSlot("18:00", offset);
};


const DRAFT_KEY = "booking_draft";

async function scheduleReminders(
  barberName: string,
  serviceName: string,
  bookingDate: Date,
  bookingTime: string,
  lang: string
) {
  try {
    const [hours, minutes] = bookingTime.split(":").map(Number);
    const apptTime = new Date(bookingDate);
    apptTime.setHours(hours, minutes, 0, 0);

    const minus24h = new Date(apptTime.getTime() - 24 * 60 * 60 * 1000);
    const minus5h  = new Date(apptTime.getTime() -  5 * 60 * 60 * 1000);
    const minus2h  = new Date(apptTime.getTime() -  2 * 60 * 60 * 1000);
    const now = Date.now();

    const isDE = lang === "de";
    const dateStr = apptTime.toLocaleDateString(isDE ? "de-AT" : "en-GB", { day: "numeric", month: "long" });

    const notifications = [];
    const baseId = Math.floor(Math.random() * 100000);

    if (minus24h.getTime() > now) {
      notifications.push({
        id: baseId,
        title: isDE ? "Termin morgen ✂️" : "Appointment tomorrow ✂️",
        body: isDE
          ? `Dein Termin mit ${barberName} ist morgen um ${bookingTime} Uhr · ${serviceName}`
          : `Your appointment with ${barberName} is tomorrow at ${bookingTime} · ${serviceName}`,
        schedule: { at: minus24h },
        sound: "default",
        smallIcon: "ic_launcher",
      });
    }
    if (minus5h.getTime() > now) {
      notifications.push({
        id: baseId + 1,
        title: isDE ? "Termin heute ✂️" : "Appointment today ✂️",
        body: isDE
          ? `Dein Termin mit ${barberName} ist heute um ${bookingTime} Uhr (in 5 Stunden)`
          : `Your appointment with ${barberName} is today at ${bookingTime} (in 5 hours)`,
        schedule: { at: minus5h },
        sound: "default",
        smallIcon: "ic_launcher",
      });
    }
    if (minus2h.getTime() > now) {
      notifications.push({
        id: baseId + 2,
        title: isDE ? "In 2 Stunden ✂️" : "In 2 hours ✂️",
        body: isDE
          ? `Vergiss deinen Termin nicht! ${barberName} erwartet dich um ${bookingTime} Uhr`
          : `Don't forget! ${barberName} is expecting you at ${bookingTime}`,
        schedule: { at: minus2h },
        sound: "default",
        smallIcon: "ic_launcher",
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Silently ignore — notifications are a bonus, not critical
  }
}

const BookingFlow = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { barbers, loading: barbersLoading } = useBarbers();
  const { services: dbServices } = useServices({ onlyActive: true });
  const services: ServiceItem[] = dbServices.map(s => ({
    id: s.id,
    name: lang === "en" ? (s.name_en || s.name) : s.name,
    price: s.is_from_price ? `${t.services.fromPrefix} €${s.price}` : `€${s.price}`,
    duration: `${s.duration_min}min`,
    category: s.category,
  }));
  const [activeGender, setActiveGender] = useState<"herren" | "damen">("herren");

  const [customDate, setCustomDate] = useState<Date | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);

  const availableDates = customDate ? getAvailableDates(customDate) : getAvailableDates();

  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [selectedServices, setSelectedServices] = useState<ServiceItem[]>([]);
  const bookableBarbers = useMemo(
    () => eligibleBarbersForServices(barbers, selectedServices),
    [barbers, selectedServices],
  );

  // Cansu serves women only; every other service is assigned to the male barbers.
  useEffect(() => {
    if (bookableBarbers.length === 0) return;
    if (!selectedBarber || !bookableBarbers.some(barber => barber.id === selectedBarber.id)) {
      setSelectedBarber(bookableBarbers[0]);
    }
  }, [bookableBarbers, selectedBarber]);

  // Preselect the service coming from the services list (?service=<id>),
  // otherwise default-select the first service once services load.
  const preselectDone = useRef(false);
  useEffect(() => {
    if (services.length === 0 || preselectDone.current) return;
    const preselectId = searchParams.get("service");
    if (preselectId) {
      const found = services.find(s => s.id === preselectId);
      if (found) {
        preselectDone.current = true;
        setSelectedServices([found]);
        setActiveGender(found.category === "damen" ? "damen" : "herren");
        return;
      }
    }
    preselectDone.current = true;
    if (selectedServices.length === 0) setSelectedServices([services[0]]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services.length]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedTime, setSelectedTime] = useState("12:00");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [stripeOpened, setStripeOpened] = useState(false);
  const redirectHandledRef = useRef(false);

  // Stripe pending booking tracking
  const STRIPE_PENDING_KEY = "stripe_pending_booking_sc";
  const STRIPE_PENDING_MAX_AGE = 30 * 60 * 1000;

  type PendingStripeBooking = {
    barberName: string;
    bookingDate: string;
    bookingTime: string;
    clientEmail: string;
    createdAt: number;
  };

  const [pendingStripeBooking, setPendingStripeBooking] = useState<PendingStripeBooking | null>(null);

  const clearStripeSignals = useCallback(() => {
    localStorage.removeItem("stripe_booking_confirmed");
    localStorage.removeItem("stripe_confirmation");
  }, []);

  const clearPendingStripeBooking = useCallback(() => {
    localStorage.removeItem(STRIPE_PENDING_KEY);
    setPendingStripeBooking(null);
  }, []);

  const resetStripeFlow = useCallback(() => {
    clearStripeSignals();
    clearPendingStripeBooking();
    setStripeOpened(false);
    redirectHandledRef.current = false;
  }, [clearPendingStripeBooking, clearStripeSignals]);

  const redirectToProfile = useCallback(() => {
    if (redirectHandledRef.current) return;
    redirectHandledRef.current = true;
    clearStripeSignals();
    clearPendingStripeBooking();
    localStorage.removeItem(DRAFT_KEY);
    setConfirmed(true);
  }, [clearPendingStripeBooking, clearStripeSignals]);

  const checkConfirmedBooking = useCallback(async () => {
    if (!pendingStripeBooking) return false;
    const isExpired = Date.now() - pendingStripeBooking.createdAt > STRIPE_PENDING_MAX_AGE;
    if (isExpired) { resetStripeFlow(); return false; }

    const { data } = await supabase
      .from("bookings")
      .select("id, status, payment_status")
      .eq("barber_name", pendingStripeBooking.barberName)
      .eq("booking_date", pendingStripeBooking.bookingDate)
      .eq("booking_time", pendingStripeBooking.bookingTime)
      .eq("status", "confirmed")
      .eq("payment_status", "verified")
      .order("created_at", { ascending: false })
      .limit(1);

    if (data && data.length > 0) {
      setStripeOpened(false);
      redirectToProfile();
      return true;
    }
    return false;
  }, [pendingStripeBooking, redirectToProfile, resetStripeFlow]);

  const syncStripeConfirmation = useCallback(() => {
    const confirmed = localStorage.getItem("stripe_booking_confirmed") === "1";
    if (confirmed) {
      void checkConfirmedBooking();
    }
  }, [checkConfirmedBooking]);

  // Restore pending stripe booking on mount
  useEffect(() => {
    const raw = localStorage.getItem(STRIPE_PENDING_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as PendingStripeBooking;
      if (Date.now() - parsed.createdAt > STRIPE_PENDING_MAX_AGE) {
        clearPendingStripeBooking();
        return;
      }
      setPendingStripeBooking(parsed);
      setStripeOpened(true);
    } catch { clearPendingStripeBooking(); }
  }, [clearPendingStripeBooking]);

  // Handle ?payment=cancelled
  useEffect(() => {
    if (searchParams.get("payment") === "cancelled") {
      resetStripeFlow();
      toast.error(lang === "de" ? "Zahlung abgebrochen" : "Payment cancelled");
    }
  }, [searchParams, resetStripeFlow, lang]);

  // Listen for stripe confirmation
  useEffect(() => { syncStripeConfirmation(); }, [syncStripeConfirmation]);

  useEffect(() => {
    if (!stripeOpened && !pendingStripeBooking) return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "stripe_confirmation" || e.key === "stripe_booking_confirmed") syncStripeConfirmation();
    };
    const handleMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === "STRIPE_BOOKING_CONFIRMED") syncStripeConfirmation();
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("message", handleMessage);
    };
  }, [pendingStripeBooking, stripeOpened, syncStripeConfirmation]);

  // Poll for confirmation
  useEffect(() => {
    if (!stripeOpened || !pendingStripeBooking) return;
    let cancelled = false;
    const runCheck = async () => { if (!cancelled) await checkConfirmedBooking(); };
    void runCheck();
    const intervalId = window.setInterval(() => void runCheck(), 2000);
    const handleFocus = () => void runCheck();
    const handleVisibility = () => { if (!document.hidden) void runCheck(); };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [checkConfirmedBooking, pendingStripeBooking, stripeOpened]);

  // Restore draft from localStorage (or set default barber) when barbers load
  useEffect(() => {
    if (!barbers.length || draftRestored) return;
    setDraftRestored(true);
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      try {
        const draft = JSON.parse(raw);
        const barber = barbers.find((b: Barber) => b.id === draft.barberId);
        if (barber) setSelectedBarber(barber);
        const restoredSvcs = (draft.serviceNames as string[])
          .map((name: string) => services.find(s => s.name === name))
          .filter(Boolean) as ServiceItem[];
        if (restoredSvcs.length > 0 && !searchParams.get("service")) setSelectedServices(restoredSvcs);
        if (draft.customDateISO) setCustomDate(new Date(draft.customDateISO));
        if (typeof draft.selectedDayIdx === "number") setSelectedDayIdx(draft.selectedDayIdx);
        if (draft.selectedTime) setSelectedTime(draft.selectedTime);
        if (draft.promoCode) setPromoInput(draft.promoCode);
        setHasRestoredDraft(true);
        return;
      } catch {
        localStorage.removeItem(DRAFT_KEY);
      }
    }
    // No draft — just set default barber
    setSelectedBarber(barbers[0]);
  }, [barbers, draftRestored]);

  // Save draft on every change (only after restoration attempt to avoid overwriting)
  useEffect(() => {
    if (!draftRestored || confirmed) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      barberId: selectedBarber?.id ?? "",
      serviceNames: selectedServices.map(s => s.name),
      customDateISO: customDate?.toISOString() ?? null,
      selectedDayIdx,
      selectedTime,
      promoCode: promoInput,
    }));
  }, [draftRestored, selectedBarber, selectedServices, customDate, selectedDayIdx, selectedTime, promoInput, confirmed]);

  // Schedule a "you didn't finish your booking" local notification when app goes to background
  useEffect(() => {
    if (confirmed) return;
    const onVisibilityChange = () => {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (document.hidden && raw) {
        const isDE = lang === "de";
        LocalNotifications.schedule({
          notifications: [{
            id: 77777,
            title: isDE ? "Reservierung nicht abgeschlossen ✂️" : "Booking not completed ✂️",
            body: isDE
              ? "Du hast eine Reservierung begonnen · schließe sie jetzt ab!"
              : "You started a booking · complete it now!",
            schedule: { at: new Date(Date.now() + 20 * 60 * 1000) },
            smallIcon: "ic_launcher",
          }],
        }).catch(() => {});
      } else {
        LocalNotifications.cancel({ notifications: [{ id: 77777 }] }).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      LocalNotifications.cancel({ notifications: [{ id: 77777 }] }).catch(() => {});
    };
  }, [confirmed, lang]);

  const toggleService = (s: ServiceItem) => {
    const exists = selectedServices.some(service => service.name === s.name);
    if (!exists && hasMixedServiceGroups([...selectedServices, s])) {
      toast.info(lang === "de"
        ? "Damen- und andere Leistungen werden separat gebucht · Auswahl gewechselt."
        : "Women's and other services are booked separately · selection switched.");
      setSelectedServices([s]);
      return;
    }
    setSelectedServices(prev => {
      const selected = prev.some(p => p.name === s.name);
      if (selected && prev.length === 1) return prev; // keep at least one
      return selected ? prev.filter(p => p.name !== s.name) : [...prev, s];
    });
  };

  // Selected services always visible and pinned to the top (smooth FLIP reorder)
  const visibleServices = useMemo(() => {
    const selectedNames = new Set(selectedServices.map(s => s.name));
    const selectedItems = services.filter(s => selectedNames.has(s.name));
    const rest = services.filter(s => s.category === activeGender && !selectedNames.has(s.name));
    return [...selectedItems, ...rest];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbServices, lang, activeGender, selectedServices]);

  const serviceItemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const servicePrevRects = useRef<Map<string, DOMRect>>(new Map());
  useLayoutEffect(() => {
    const seen = new Set<string>();
    serviceItemRefs.current.forEach((el, key) => {
      seen.add(key);
      const next = el.getBoundingClientRect();
      const prev = servicePrevRects.current.get(key);
      if (prev) {
        const dy = prev.top - next.top;
        if (Math.abs(dy) > 1) {
          el.style.transition = "none";
          el.style.transform = `translateY(${dy}px)`;
          requestAnimationFrame(() => {
            el.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
            el.style.transform = "";
          });
        }
      }
      servicePrevRects.current.set(key, next);
    });
    servicePrevRects.current.forEach((_, key) => {
      if (!seen.has(key)) servicePrevRects.current.delete(key);
    });
  }, [visibleServices]);

  const totalPrice = selectedServices.reduce((sum, s) => sum + parseInt(s.price.replace("€", "")), 0);

  // Promo code state
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount_type: string; discount_value: number } | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  const discountAmount = appliedPromo
    ? appliedPromo.discount_type === "percentage"
      ? Math.round(totalPrice * appliedPromo.discount_value / 100)
      : Math.min(appliedPromo.discount_value, totalPrice)
    : 0;
  const finalPrice = totalPrice - discountAmount;

  const applyPromo = async () => {
    if (!promoInput.trim()) return;
    setPromoLoading(true);
    const { data, error } = await supabase
      .from("promo_codes")
      .select("code, discount_type, discount_value, max_uses, current_uses, active, expires_at")
      .eq("code", promoInput.toUpperCase().trim())
      .eq("active", true)
      .maybeSingle();
    setPromoLoading(false);
    if (error || !data) {
      toast.error(t.booking.promoInvalid);
      return;
    }
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      toast.error(t.booking.promoExpired);
      return;
    }
    if (data.max_uses && data.current_uses >= data.max_uses) {
      toast.error(t.booking.promoInvalid);
      return;
    }
    setAppliedPromo({ code: data.code, discount_type: data.discount_type, discount_value: Number(data.discount_value) });
    toast.success(t.booking.promoApplied);
  };
  const totalDuration = selectedServices.reduce((sum, s) => sum + parseInt(s.duration), 0);
  const categoryByName = new Map<string, string>(
    dbServices.map(s => [lang === "en" ? (s.name_en || s.name) : s.name, s.category])
  );
  const lastAllowedSlot = computeLastAllowedSlot(
    selectedServices,
    categoryByName,
    availableDates[selectedDayIdx]?.getDay() === 6,
  );
  const baseVisibleSlots = allTimeSlots.filter(s => s <= lastAllowedSlot);

  useEffect(() => {
    if (selectedTime && selectedTime > lastAllowedSlot) {
      setSelectedTime("");
    }
  }, [lastAllowedSlot, selectedTime]);

  const [takenSlots, setTakenSlots] = useState<string[]>([]);
  const [dayOff, setDayOff] = useState(false);
  const [workWindow, setWorkWindow] = useState<{ start: string; end: string } | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const visibleSlots = workWindow
    ? baseVisibleSlots.filter(s => s >= workWindow.start && s < workWindow.end)
    : baseVisibleSlots;


  const selectedDate = availableDates[selectedDayIdx];
  const dayAbbr = DAY_ABBR[lang] ?? DAY_ABBR.en;
  const monthAbbr = MONTH_ABBR[lang] ?? MONTH_ABBR.en;

  useEffect(() => {
    if (selectedBarber) fetchAvailability();
  }, [selectedBarber?.name, selectedDayIdx, selectedDate ? toDateStr(selectedDate) : "", totalDuration]);

  const fetchAvailability = async () => {
    setLoadingSlots(true);
    const dateStr = toDateStr(selectedDate);

    const [bookingsRes, availRes, hoursRes, absencesRes] = await Promise.all([
      // All confirmed bookings of this barber (incl. other clients and repeating admin appointments)
      supabase.rpc("get_taken_slots", { _barbers: [selectedBarber.name], _from: dateStr, _to: dateStr }),
      supabase
        .from("barber_availability")
        .select("blocked_slots, day_off")
        .eq("barber_name", selectedBarber.name)
        .eq("date", dateStr)
        .maybeSingle(),
      supabase
        .from("barber_working_hours")
        .select("active, start_time, end_time")
        .eq("barber_id", selectedBarber.id)
        .eq("weekday", selectedDate.getDay())
        .maybeSingle(),
      supabase
        .from("barber_absences")
        .select("id")
        .eq("barber_id", selectedBarber.id)
        .lte("start_date", dateStr)
        .gte("end_date", dateStr)
        .limit(1),
    ]);

    const blocked = availRes.data?.blocked_slots ?? [];
    // Hourly capacity: Cansu (women) 1 per hour, everyone else 2 per hour
    const hourCap = selectedBarber.name.toLowerCase().includes("cansu") ? 1 : 2;
    const hours0 = hoursRes.data;
    const bookedTimes = unavailableStarts({
      slots: allTimeSlots,
      rows: (bookingsRes.data ?? []) as { booking_time: string; is_start: boolean }[],
      blocked,
      hourCap,
      durationMin: totalDuration,
      workEnd: hours0 && hours0.active ? String(hours0.end_time).slice(0, 5) : null,
    });
    const isAbsent = (absencesRes.data ?? []).length > 0;
    const hours = hoursRes.data;
    const inactiveDay = hours ? !hours.active : false;
    const isOff = (availRes.data?.day_off ?? false) || isAbsent || inactiveDay;

    setWorkWindow(hours && hours.active
      ? { start: String(hours.start_time).slice(0, 5), end: String(hours.end_time).slice(0, 5) }
      : null);
    setTakenSlots([...bookedTimes, ...blocked]);
    setDayOff(isOff);


    // Reset time selection if now taken
    if ([...bookedTimes, ...blocked].includes(selectedTime) || isOff) {
      const firstFree = visibleSlots.find(s => ![...bookedTimes, ...blocked].includes(s));
      if (firstFree) setSelectedTime(firstFree);
    }
    setLoadingSlots(false);
  };

  const handleConfirm = async () => {
    if (!barberCanServeServices(selectedBarber.name, selectedServices)) {
      toast.error(hasMixedServiceGroups(selectedServices)
        ? (lang === "de"
          ? "Damen- und andere Leistungen müssen separat gebucht werden."
          : "Women's and other services must be booked separately.")
        : hasWomenService(selectedServices)
          ? (lang === "de"
            ? "Damen-Termine sind ausschließlich bei Cansu buchbar."
            : "Women's appointments can only be booked with Cansu.")
          : (lang === "de"
            ? "Cansu ist ausschließlich für Damen-Termine verfügbar."
            : "Cansu is available exclusively for women's appointments."));
      return;
    }
    if (!user) {
      toast.info(lang === "de"
        ? "Bitte melde dich an · deine Auswahl wird gespeichert"
        : "Please sign in · your selection will be saved");
      navigate("/auth");
      return;
    }
    if (dayOff) return;

    setSaving(true);
    const dateStr = toDateStr(selectedDate);

    const serviceNames = selectedServices.map(s => s.name).join(", ");
    const servicePrices = appliedPromo ? `€${finalPrice} (was €${totalPrice})` : `€${totalPrice}`;
    const serviceDurations = `${totalDuration}min`;

    try {
      redirectHandledRef.current = false;
      clearStripeSignals();

      const { data: profileData } = await supabase
        .from("profiles")
        .select("full_name, phone, email")
        .eq("user_id", user.id)
        .maybeSingle();

      const payload = {
        bookingData: {
          barberName: selectedBarber.name,
          serviceIds: selectedServices.map(service => service.id).filter(Boolean),
          serviceName: serviceNames,
          servicePrice: servicePrices,
          serviceDuration: serviceDurations,
          bookingDate: dateStr,
          bookingTime: selectedTime,
          clientName: profileData?.full_name || user.user_metadata?.full_name || "",
          clientPhone: profileData?.phone || "",
          clientEmail: user.email || "",
          notes: "",
          promoCode: appliedPromo?.code || "",
        },
      };

      const { data, error } = await supabase.functions.invoke("create-setup-intent", {
        body: payload,
      });

      if (error) throw error;
      if (data?.url && /^https:\/\/checkout\.stripe\.com\//.test(data.url)) {
        const pending: PendingStripeBooking = {
          barberName: selectedBarber.name,
          bookingDate: dateStr,
          bookingTime: selectedTime,
          clientEmail: user.email || "",
          createdAt: Date.now(),
        };
        localStorage.setItem(STRIPE_PENDING_KEY, JSON.stringify(pending));
        setPendingStripeBooking(pending);
        localStorage.removeItem(DRAFT_KEY);
        setStripeOpened(true);

        const stripeWindow = window.open(data.url, "_blank");
        if (!stripeWindow) {
          setSaving(false);
          window.location.href = data.url;
          return;
        }
        setSaving(false);
      } else {
        throw new Error("No valid checkout URL received");
      }
    } catch (err) {
      console.error("[checkout] error:", err);
      toast.error(lang === "de" ? "Fehler bei der Karteverifizierung. Bitte versuche es erneut." : "Card verification error. Please try again.");
      setSaving(false);
    }
  };

  if (barbersLoading || !selectedBarber) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-copper border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (confirmed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6 pb-20">
        <div className="text-center">
          <div className="w-20 h-20 rounded-full gradient-copper mx-auto mb-6 flex items-center justify-center animate-fade-up">
            <Check size={36} className="text-primary-foreground" />
          </div>
          <h2 className="font-heading text-4xl text-copper mb-2 animate-fade-up" style={{ animationDelay: "100ms", animationFillMode: "forwards", opacity: 0 }}>{t.booking.booked}</h2>
          <p className="text-muted-foreground mb-2 animate-fade-up" style={{ animationDelay: "200ms", animationFillMode: "forwards", opacity: 0 }}>
            {selectedServices.map(s => s.name).join(", ")} {t.booking.bookedWith} {selectedBarber.name}
          </p>
          <p className="text-foreground font-medium mb-1 animate-fade-up" style={{ animationDelay: "300ms", animationFillMode: "forwards", opacity: 0 }}>
            {dayAbbr[selectedDate.getDay()]}, {selectedDate.getDate()} {monthAbbr[selectedDate.getMonth()]} · {selectedTime}
          </p>
          <p className="text-muted-foreground text-xs mb-8 animate-fade-up" style={{ animationDelay: "400ms", animationFillMode: "forwards", opacity: 0 }}>
            {t.booking.cancellation}
          </p>
          <button
            onClick={() => navigate("/home")}
            className="gradient-copper text-primary-foreground font-semibold px-8 py-3 rounded-full shadow-copper animate-fade-up"
            style={{ animationDelay: "500ms", animationFillMode: "forwards", opacity: 0 }}
          >
            {t.booking.backHome}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-44">
      <div className="px-5 pt-12 pb-4 flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-full bg-surface flex items-center justify-center">
          <ArrowLeft size={18} className="text-foreground" />
        </button>
        <h1 className="font-heading text-2xl text-foreground flex-1">{t.booking.title}</h1>
        <img src={selectedBarber.image} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-copper" />
      </div>

      {/* Draft restored banner */}
      {hasRestoredDraft && (
        <div className="mx-5 mb-4 px-4 py-3 rounded-xl bg-copper/10 border border-copper/30 flex items-center justify-between">
          <p className="text-copper text-xs font-medium">
            {lang === "de" ? "Deine letzte Auswahl wurde wiederhergestellt ✓" : "Your previous selection has been restored ✓"}
          </p>
          <button
            onClick={() => { localStorage.removeItem(DRAFT_KEY); setHasRestoredDraft(false); }}
            className="text-muted-foreground ml-3 flex-shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Select Barber */}
      <div className="px-5 mb-5">
        <h3 className="font-heading text-sm text-muted-foreground mb-3 tracking-widest">{t.booking.selectBarber}</h3>
        <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
          {bookableBarbers.length === 0 && (
            <p className="text-muted-foreground text-xs py-3">
              {lang === "de"
                ? "Damen- und andere Leistungen bitte separat buchen."
                : "Please book women's and other services separately."}
            </p>
          )}
          {bookableBarbers.map(b => {
            const isSelected = selectedBarber.id === b.id;
            return (
              <button
                key={b.id}
                onClick={() => setSelectedBarber(b)}
                className={`flex items-center gap-3 card-app px-4 py-3 flex-shrink-0 transition-all ${isSelected ? "border-copper ring-2 ring-copper/40 bg-copper/10" : "opacity-60"}`}
              >
                <div className="relative">
                  <img src={b.image} alt={b.name} className={`w-10 h-10 rounded-full object-cover transition-all ${isSelected ? "ring-2 ring-copper" : ""}`} />
                  {isSelected && (
                    <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full gradient-copper flex items-center justify-center">
                      <Check size={10} className="text-primary-foreground" />
                    </div>
                  )}
                </div>
                <div className="text-left">
                  <p className="text-foreground text-sm font-medium">{b.name}</p>
                  <div className="flex items-center gap-1">
                    <Star size={10} className="text-copper fill-copper" />
                    <span className="text-muted-foreground text-[11px]">{b.rating}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Day strip */}
      <div className="px-5 mb-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-heading text-sm text-muted-foreground tracking-widest">{t.booking.availableSlots}</h3>
          <button
            onClick={() => setShowCalendar(true)}
            className="flex items-center gap-1.5 text-copper text-xs font-medium px-3 py-1.5 rounded-full bg-copper/10 hover:bg-copper/20 transition-all"
          >
            <CalendarDays size={13} />
            {t.booking.moreDates}
          </button>
        </div>
        <div className="flex gap-2 mb-4">
          {availableDates.map((d, i) => (
            <button
              key={toDateStr(d)}
              onClick={() => setSelectedDayIdx(i)}
              className={`flex-1 py-3 rounded-xl text-center transition-all ${
                selectedDayIdx === i ? "gradient-copper shadow-copper" : "bg-surface border border-border"
              }`}
            >
              <p className={`text-[10px] font-medium ${selectedDayIdx === i ? "text-primary-foreground" : "text-muted-foreground"}`}>
                {dayAbbr[d.getDay()]}
              </p>
              <p className={`text-lg font-semibold ${selectedDayIdx === i ? "text-primary-foreground" : "text-foreground"}`}>
                {d.getDate()}
              </p>
              <p className={`text-[10px] ${selectedDayIdx === i ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                {monthAbbr[d.getMonth()]}
              </p>
            </button>
          ))}
        </div>
        {customDate && (
          <button
            onClick={() => { setCustomDate(null); setSelectedDayIdx(0); }}
            className="text-xs text-muted-foreground underline"
          >
            ← {lang === "de" ? "Zurück zu den nächsten Tagen" : "Back to upcoming days"}
          </button>
        )}
      </div>

      {/* Calendar Modal */}
      {showCalendar && (
        <CalendarModal
          lang={lang}
          onSelect={(d) => {
            setCustomDate(d);
            setSelectedDayIdx(0);
            setShowCalendar(false);
          }}
          onClose={() => setShowCalendar(false)}
        />
      )}

      {/* Time slots */}
      <div className="px-5 mb-5">
        <h3 className="font-heading text-sm text-muted-foreground mb-3 tracking-widest">{t.booking.selectTime}</h3>

        {dayOff ? (
          <div className="card-app p-4 text-center">
            <p className="text-muted-foreground text-sm">
              {t.common.barberUnavailable}
            </p>
          </div>
        ) : loadingSlots ? (
          <div className="flex justify-center py-4">
            <div className="w-5 h-5 border-2 border-copper border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {visibleSlots.map(slot => {
              const taken = takenSlots.includes(slot);
              const selected = selectedTime === slot;
              return (
                <button
                  key={slot}
                  disabled={taken}
                  onClick={() => setSelectedTime(slot)}
                  className={`py-2.5 rounded-xl text-sm font-medium transition-all relative ${
                    selected
                      ? "gradient-copper text-primary-foreground shadow-copper"
                      : taken
                      ? "bg-surface text-muted-foreground/40 cursor-not-allowed"
                      : "bg-surface border border-border text-foreground hover:border-copper/30"
                  }`}
                >
                  {slot}
                  {!taken && !selected && (
                    <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-mint" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="px-5 mb-6">
        <div className="card-app p-4 border-copper/30">
          {selectedServices.map((s, i) => (
            <div key={s.name} className={`flex items-center justify-between ${i < selectedServices.length - 1 ? "mb-2" : "mb-2"}`}>
              <div>
                <span className="text-foreground text-sm font-medium">{s.name}</span>
                <span className="text-muted-foreground text-xs ml-2">({s.duration})</span>
              </div>
              <span className="text-copper font-semibold text-sm">{s.price}</span>
            </div>
          ))}
          <div className="flex items-center justify-between mb-2 mt-1">
            <span className="text-muted-foreground text-xs">{t.booking.barber}</span>
            <span className="text-foreground text-sm">{selectedBarber.name}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-muted-foreground text-xs">{t.booking.dateTime}</span>
            <span className="text-foreground text-sm">
              {dayAbbr[selectedDate.getDay()]} {selectedDate.getDate()} {monthAbbr[selectedDate.getMonth()]} · {selectedTime}
            </span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-muted-foreground text-xs">{t.booking.duration}</span>
            <span className="text-foreground text-sm">{totalDuration}min</span>
          </div>
          <div className="border-t border-border my-3" />

          {/* Promo code input */}
          <div className="flex items-center gap-2 mb-3">
            <input
              value={promoInput}
              onChange={e => setPromoInput(e.target.value.toUpperCase())}
              placeholder={t.booking.promoCode}
              disabled={!!appliedPromo}
              className="flex-1 bg-surface border border-border rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-copper/50 transition-colors font-mono tracking-wider placeholder:font-sans placeholder:tracking-normal disabled:opacity-50"
            />
            {!appliedPromo ? (
              <button
                onClick={applyPromo}
                disabled={promoLoading || !promoInput.trim()}
                className="gradient-copper text-primary-foreground text-xs font-semibold px-4 py-2.5 rounded-xl disabled:opacity-50"
              >
                {promoLoading ? "..." : t.booking.applyCode}
              </button>
            ) : (
              <button
                onClick={() => { setAppliedPromo(null); setPromoInput(""); }}
                className="text-destructive text-xs font-semibold px-3 py-2.5"
              >
                ✕
              </button>
            )}
          </div>

          {appliedPromo && (
            <div className="flex items-center justify-between mb-2 text-mint">
              <span className="text-xs font-medium">{t.booking.discount} ({appliedPromo.code})</span>
              <span className="text-sm font-semibold">-€{discountAmount}</span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-foreground font-semibold">{t.booking.total}</span>
            <div className="flex items-center gap-2">
              {appliedPromo && (
                <span className="text-muted-foreground text-sm line-through">€{totalPrice}</span>
              )}
              <span className="text-copper font-heading text-2xl">€{finalPrice}</span>
            </div>
          </div>
        </div>
      </div>
      {/* Service selection */}
      <div className="px-5 mb-5">
        <h3 className="font-heading text-sm text-muted-foreground mb-3 tracking-widest">{t.booking.selectService}</h3>

        {/* Gender segmented toggle */}
        <div className="relative bg-surface border border-copper/20 rounded-full p-1 mb-4 flex overflow-hidden">
          <div
            className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full gradient-copper shadow-[0_4px_16px_-6px_hsl(var(--copper)/0.6)]"
            style={{
              transform: activeGender === "damen" ? "translateX(100%)" : "translateX(0)",
              transition: "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
          {(["herren", "damen"] as const).map(g => (
            <button
              key={g}
              onClick={() => setActiveGender(g)}
              className={`relative z-10 flex-1 py-2.5 text-xs font-heading tracking-widest uppercase transition-colors duration-300 active:scale-[0.98] ${
                activeGender === g ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {g === "herren" ? t.services.catHerren : t.services.catDamen}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {visibleServices.length === 0 && (
            <p className="text-muted-foreground text-xs text-center py-6">—</p>
          )}
          {visibleServices.map((s, i) => {
            const isSelected = selectedServices.some(sel => sel.name === s.name);
            return (
              <button
                key={s.name}
                ref={(el) => {
                  if (el) serviceItemRefs.current.set(s.name, el);
                  else serviceItemRefs.current.delete(s.name);
                }}
                onClick={() => toggleService(s)}
                style={{ animationDelay: `${i * 30}ms`, animationFillMode: "backwards" }}
                className={`w-full card-app p-4 flex items-center justify-between transition-all animate-fade-in ${
                  isSelected ? "border-copper" : ""
                }`}
              >
                <div className="text-left">
                  <p className="text-foreground text-sm font-medium">{s.name}</p>
                  <p className="text-muted-foreground text-xs">{s.duration}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-copper font-semibold text-sm">{s.price}</span>
                  {isSelected && (
                    <div className="w-5 h-5 rounded-full gradient-copper flex items-center justify-center">
                      <Check size={12} className="text-primary-foreground" />
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>


      {/* Payment Explanation */}
      <div className="px-5 mb-6">
        <PaymentExplanation />
      </div>

      {/* Stripe waiting state */}
      {stripeOpened && (
        <div className="px-5 mb-6">
          <div className="card-app p-4 border-copper/30 text-center">
            <div className="w-6 h-6 border-2 border-copper border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-foreground text-sm font-medium mb-1">
              {lang === "de" ? "Sobald Stripe bestätigt ist, wirst du automatisch weitergeleitet." : "Once Stripe confirms, you'll be redirected automatically."}
            </p>
            <button
              onClick={resetStripeFlow}
              className="text-copper text-xs underline mt-2"
            >
              {lang === "de" ? "Abbrechen" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {/* CTA */}
      <div className="fixed bottom-16 left-0 right-0 z-40 px-5 pt-3 pb-8 bg-background border-t border-border">
        <button
          onClick={handleConfirm}
          disabled={saving || dayOff || stripeOpened}
          className="w-full gradient-copper text-primary-foreground font-semibold text-base py-3.5 rounded-full shadow-copper disabled:opacity-50"
        >
          {saving
            ? (lang === "de" ? "Weiterleitung zu Stripe..." : "Redirecting to Stripe...")
            : (lang === "de" ? "Zahlungspflichtig buchen" : "Book with obligation to pay")}
        </button>
        <p className="text-center text-muted-foreground text-[10px] mt-1">
          {lang === "de" ? "5 € Kaution (automatisch 24h vorher oder sofort bei kurzfristiger Buchung) · Kostenlos stornierbar bis 24h vorher" : "€5 deposit (charged 24h before or immediately if booked <24h) · Free cancellation up to 24h before"}
        </p>
        <p className="text-center text-muted-foreground text-[10px] mt-1 leading-relaxed">
          {lang === "de" ? "Mit der Buchung akzeptierst du die " : "By booking you accept our "}
          <a href="/legal?tab=agb" className="text-copper underline underline-offset-2">
            {lang === "de" ? "AGB" : "Terms"}
          </a>
          {lang === "de" ? " inkl. Stornobedingungen (5 € bei Absage unter 24 h oder Nichterscheinen) und die " : " incl. the cancellation policy (€5 for cancellations under 24h or no-shows) and our "}
          <a href="/legal?tab=datenschutz" className="text-copper underline underline-offset-2">
            {lang === "de" ? "Datenschutzerklärung" : "Privacy Policy"}
          </a>
          .
        </p>

      </div>
    </div>
  );
};

/* ═══════════════════ CALENDAR MODAL ═══════════════════ */
interface CalendarModalProps {
  lang: string;
  onSelect: (d: Date) => void;
  onClose: () => void;
}

function CalendarModal({ lang, onSelect, onClose }: CalendarModalProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDate = new Date(today);
  maxDate.setFullYear(maxDate.getFullYear() + 1);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const monthNames = MONTH_NAMES[lang] ?? MONTH_NAMES.en;
  const dayHeaders = lang === "de"
    ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
    : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const firstDay = new Date(viewYear, viewMonth, 1);
  // Monday-based offset
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(viewYear, viewMonth, d));

  const canPrev = viewYear > today.getFullYear() || viewMonth > today.getMonth();
  const canNext = viewYear < maxDate.getFullYear() || (viewYear === maxDate.getFullYear() && viewMonth < maxDate.getMonth());

  const prevMonth = () => {
    if (!canPrev) return;
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (!canNext) return;
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const isDisabled = (d: Date) => {
    const day = d.getDay();
    // Sunday (0) is closed
    if (day === 0) return true;
    if (d < today) return true;
    if (d > maxDate) return true;
    return false;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        className="w-full max-w-md bg-background rounded-t-3xl p-5 pb-8 animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <button onClick={prevMonth} disabled={!canPrev} className="w-8 h-8 rounded-full bg-surface flex items-center justify-center disabled:opacity-30">
            <ArrowLeft size={16} className="text-foreground" />
          </button>
          <p className="text-foreground font-heading text-lg">
            {monthNames[viewMonth]} {viewYear}
          </p>
          <button onClick={nextMonth} disabled={!canNext} className="w-8 h-8 rounded-full bg-surface flex items-center justify-center disabled:opacity-30 rotate-180">
            <ArrowLeft size={16} className="text-foreground" />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {dayHeaders.map(dh => (
            <div key={dh} className="text-center text-muted-foreground text-[10px] font-medium">{dh}</div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, i) => {
            if (!cell) return <div key={`e-${i}`} />;
            const disabled = isDisabled(cell);
            const isToday = cell.getTime() === today.getTime();
            return (
              <button
                key={cell.getTime()}
                disabled={disabled}
                onClick={() => onSelect(cell)}
                className={`h-10 rounded-xl text-sm font-medium transition-all ${
                  disabled
                    ? "text-muted-foreground/30 cursor-not-allowed"
                    : isToday
                    ? "bg-copper/20 text-copper font-semibold hover:bg-copper/30"
                    : "text-foreground hover:bg-surface"
                }`}
              >
                {cell.getDate()}
              </button>
            );
          })}
        </div>

        {/* Close */}
        <button onClick={onClose} className="mt-5 w-full py-3 rounded-full bg-surface text-muted-foreground text-sm font-medium">
          {lang === "de" ? "Abbrechen" : "Cancel"}
        </button>
      </div>
    </div>
  );
}

export default BookingFlow;
