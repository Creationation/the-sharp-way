import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendGmail } from "../_shared/gmail-sender.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { customerRecipient, loadStaff } from "../_shared/customer-recipient.ts";
import { isClosedFor, loadClosures } from "../_shared/closures.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Booking {
  id: string;
  user_id: string;
  barber_name: string;
  service_name: string;
  service_price: string;
  booking_date: string;
  booking_time: string;
  status: string;
  reminder_sent_7d: boolean;
  reminder_sent_24h: boolean;
  reminder_sent_5h: boolean;
  reminder_sent_2h: boolean;
}

type ReminderType = "7d" | "24h" | "5h" | "2h";

function buildReminderEmail(
  name: string,
  service: string,
  barber: string,
  dateDE: string,
  dateEN: string,
  time: string,
  type: ReminderType,
  lang: "de" | "en"
): { subject: string; html: string } {
  const isDE = lang === "de";

  const titles: Record<ReminderType, { de: string; en: string }> = {
    "7d":  { de: "Dein Termin in 1 Woche ✂️",  en: "Your appointment in 1 week ✂️" },
    "24h": { de: "Dein Termin ist morgen ✂️",  en: "Your appointment is tomorrow ✂️" },
    "5h":  { de: "Dein Termin ist heute ✂️",   en: "Your appointment is today ✂️" },
    "2h":  { de: "Noch 2 Stunden ✂️",          en: "2 hours to go ✂️" },
  };

  const bodies: Record<ReminderType, { de: string; en: string }> = {
    "7d": {
      de: `Kleine Erinnerung · in <strong>1 Woche</strong> · ${dateDE} um <strong>${time}</strong> Uhr bei <strong>${barber}</strong> · <em>${service}</em>`,
      en: `Friendly reminder · in <strong>1 week</strong> · ${dateEN} at <strong>${time}</strong> with <strong>${barber}</strong> · <em>${service}</em>`,
    },
    "24h": {
      de: `Vergiss deinen Termin nicht. Morgen um <strong>${time}</strong> Uhr bei <strong>${barber}</strong> · <em>${service}</em>`,
      en: `Don't forget your appointment. Tomorrow at <strong>${time}</strong> with <strong>${barber}</strong> · <em>${service}</em>`,
    },
    "5h": {
      de: `Heute in 5 Stunden um <strong>${time}</strong> Uhr · <strong>${barber}</strong> erwartet dich für <em>${service}</em>`,
      en: `In 5 hours at <strong>${time}</strong> · <strong>${barber}</strong> is ready for your <em>${service}</em>`,
    },
    "2h": {
      de: `Nur noch 2 Stunden. Um <strong>${time}</strong> Uhr bei <strong>${barber}</strong> · <em>${service}</em>. Wir sehen uns!`,
      en: `Only 2 hours left. At <strong>${time}</strong> with <strong>${barber}</strong> · <em>${service}</em>. See you soon!`,
    },
  };

  const policyDE = "Die 5 € Kaution wird 24 Std. vor deinem Termin automatisch abgebucht (oder sofort bei Buchung weniger als 24 Std. vorher). Bei kurzfristiger Stornierung oder Nichterscheinen wird sie einbehalten. Die 5 € werden vor Ort vom Preis abgezogen.";
  const policyEN = "The €5 deposit is charged automatically 24h before your appointment (or immediately if booked less than 24h before). In case of late cancellation or no-show, it is retained. The €5 is deducted from the price at the salon.";

  const L = isDE
    ? {
        title: titles[type].de,
        hello: `Hallo ${name},`,
        body: bodies[type].de,
        address: "📍 Lavaterstrasse 2, 1220 Wien",
        policyLabel: "Stornierungsbedingungen",
        policy: policyDE,
      }
    : {
        title: titles[type].en,
        hello: `Hi ${name},`,
        body: bodies[type].en,
        address: "📍 Lavaterstrasse 2, 1220 Vienna",
        policyLabel: "Cancellation policy",
        policy: policyEN,
      };

  const subject = L.title;

  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#ffffff;">
    <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:520px;margin:auto;background:#0f0f0f;color:#f5f0e8;padding:32px;border-radius:16px;text-align:center;">

      <h2 style="color:#C9A46E;font-size:24px;margin:0 0 8px;font-weight:700;text-align:center;">${L.title}</h2>
      <p style="color:#bbb;margin:0 0 20px;font-size:14px;text-align:center;">${L.hello}</p>

      <div style="background:#1a1a1a;border-radius:12px;padding:20px;border:1px solid #2a2a2a;margin-bottom:20px;text-align:center;">
        <p style="margin:0;line-height:1.7;font-size:15px;color:#f5f0e8;text-align:center;">${L.body}</p>
        <p style="color:#bbb;margin:14px 0 0;font-size:13px;text-align:center;">${L.address}</p>
      </div>

      <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:14px 16px;margin-bottom:20px;text-align:center;">
        <p style="margin:0;color:#C9A46E;font-size:11px;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;text-align:center;">${L.policyLabel}</p>
        <p style="margin:8px 0 0;color:#cfcfcf;font-size:12px;line-height:1.6;text-align:center;">${L.policy}</p>
      </div>

      <p style="color:#E8C48A;font-size:13px;font-weight:600;margin:0;text-align:center;">+43 664 4686073</p>
      <p style="color:#777;font-size:11px;margin:14px 0 0;text-align:center;">© 2026 Sitdown Wien</p>
    </div>
  </body></html>`;

  return { subject, html };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  // Allow either the scheduled job (managed cron secret) or an authenticated admin user
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "");

  let authorized = false;
  if (authenticateCronRequest(req) === null) {
    authorized = true;
  } else if (token) {
    try {
      const sbUser = createClient(SUPABASE_URL, ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: claims } = await sbUser.auth.getClaims(token);
      const uid = claims?.claims?.sub;
      if (uid) {
        const sbAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
        const { data: isAdmin } = await sbAdmin.rpc("has_role", { _user_id: uid, _role: "admin" });
        if (isAdmin === true) authorized = true;
      }
    } catch (_) { /* fall through */ }
  }
  if (!authorized) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }


  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // Load settings
  const { data: settings } = await supabase
    .from("notification_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (!settings?.email_reminders) {
    return new Response(JSON.stringify({ skipped: "email reminders disabled" }), { headers: corsHeaders });
  }

  const now = new Date();

  // Fetch all confirmed upcoming bookings (no FK between bookings.user_id and profiles.user_id,
  // so we fetch profiles separately and merge client-side)
  const todayStr = now.toISOString().split("T")[0];
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("status", "confirmed")
    .gte("booking_date", todayStr);

  if (error || !bookings) {
    return new Response(JSON.stringify({ error: "Failed to fetch bookings" }), { status: 500, headers: corsHeaders });
  }

  const userIds = Array.from(new Set((bookings as Booking[]).map(b => b.user_id).filter(Boolean)));
  const profilesById: Record<string, { email: string | null; full_name: string | null; language: "de" | "en" }> = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, email, full_name, language")
      .in("user_id", userIds);
    for (const p of profiles || []) {
      profilesById[p.user_id] = {
        email: p.email,
        full_name: p.full_name,
        language: (p.language === "en" ? "en" : "de"),
      };
    }
  }

  let sent = 0;
  const results: string[] = [];

  if (!settings.reminder_24h) {
    return new Response(JSON.stringify({ skipped: "24h reminder disabled" }), { headers: corsHeaders });
  }

  const staff = await loadStaff(supabase);
  // Bookings on a day the salon or the barber is closed are on hold: no reminder.
  const horizon = new Date(now.getTime() + 3 * 24 * 3600 * 1000).toISOString().split("T")[0];
  const closures = await loadClosures(supabase, todayStr, horizon);

  for (const booking of bookings as Booking[]) {
    if (booking.reminder_sent_24h) continue;
    if (isClosedFor(booking.barber_name, booking.booking_date, closures)) continue;
    const profile = profilesById[booking.user_id];
    // Customers only: never a barber, staff, admin or salon address
    const email = customerRecipient(profile?.email, booking.user_id, staff);
    if (!email) continue;

    const name = profile?.full_name || email.split("@")[0];

    // Build appointment datetime (Vienna timezone offset = +1h or +2h — use simple UTC+1)
    const appt = new Date(`${booking.booking_date}T${booking.booking_time}:00+01:00`);
    const diffHours = (appt.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (!(diffHours >= 23 && diffHours <= 25)) continue;

    const dateDE = new Date(booking.booking_date).toLocaleDateString("de-AT", {
      day: "numeric", month: "long", weekday: "long",
    });
    const dateEN = new Date(booking.booking_date).toLocaleDateString("en-GB", {
      day: "numeric", month: "long", weekday: "long",
    });

    // One single reminder, 24h before. Mark it sent first: only the run that flips the
    // flag sends, so the same booking can never get the reminder twice.
    const { data: claimed, error: claimErr } = await supabase
      .from("bookings")
      .update({ reminder_sent_24h: true })
      .eq("id", booking.id)
      .eq("reminder_sent_24h", false)
      .select("id");
    if (claimErr || !claimed || claimed.length === 0) continue;

    const { subject, html } = buildReminderEmail(name, booking.service_name, booking.barber_name, dateDE, dateEN, booking.booking_time, "24h", profile.language);
    const r = await sendGmail({ to: email, subject, html });
    if (r.ok) {
      sent++; results.push(`24h → booking ${booking.id}`);
    } else if (r.status >= 400 && r.status < 500) {
      // Clearly refused, nothing left the mailbox: allow a later run to try again
      await supabase.from("bookings").update({ reminder_sent_24h: false }).eq("id", booking.id);
      console.error(`[process-reminders] 24h reminder refused for booking ${booking.id}: ${r.status}`);
    } else {
      console.error(`[process-reminders] 24h reminder may not have been sent for booking ${booking.id}: ${r.status}`);
    }
  }

  return new Response(JSON.stringify({ sent, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
