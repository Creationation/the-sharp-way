import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { chargeWindow, isDueForDeposit } from "../_shared/vienna-time.ts";
import { isClosedFor, loadClosures } from "../_shared/closures.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEPOSIT_AMOUNT_CENTS = 500; // 5€

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Scheduled job only: managed cron secret.
  const denied = authenticateCronRequest(req);
  if (denied) return denied;

  try {
    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dry_run === true;

    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Appointments that start within the next 24 hours (Vienna time).
    // Appointments already started or in the past are never touched.
    const window = chargeWindow(new Date());

    const { data: candidates, error: fetchErr } = await sb
      .from("bookings")
      .select("id, barber_name, booking_date, booking_time, stripe_customer_id, stripe_payment_method_id")
      .gte("booking_date", window.from.slice(0, 10))
      .lte("booking_date", window.to.slice(0, 10))
      .eq("status", "confirmed")
      .eq("payment_status", "verified")
      .neq("stripe_customer_id", "")
      .neq("stripe_payment_method_id", "");

    if (fetchErr) throw fetchErr;

    // Bookings on a day the salon or the barber is closed are on hold: never charged.
    const closures = await loadClosures(sb, window.from.slice(0, 10), window.to.slice(0, 10));
    const inWindow = (candidates || []).filter((b) =>
      isDueForDeposit(b.booking_date, b.booking_time, window)
    );
    const due = inWindow.filter((b) => !isClosedFor(b.barber_name, b.booking_date, closures));
    const onHold = inWindow.filter((b) => isClosedFor(b.barber_name, b.booking_date, closures));
    if (onHold.length) console.log(`[charge-deposits] On hold (closed day): ${onHold.map((b) => b.id).join(", ")}`);

    if (dryRun) {
      return json({
        dry_run: true,
        window,
        would_charge: due.map((b) => ({ id: b.id, date: b.booking_date, time: b.booking_time })),
        on_hold_closed_day: onHold.map((b) => ({ id: b.id, date: b.booking_date, time: b.booking_time })),
      });
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const results: Record<string, unknown>[] = [];

    for (const appt of due) {
      const attemptedAt = new Date().toISOString();

      // Claim the booking first: only one run can move it out of "verified",
      // so two overlapping runs can never charge the same booking.
      const { data: claimed, error: claimErr } = await sb
        .from("bookings")
        .update({ payment_status: "processing", payment_attempted_at: attemptedAt })
        .eq("id", appt.id)
        .eq("payment_status", "verified")
        .eq("status", "confirmed")
        .select("id");

      if (claimErr || !claimed || claimed.length === 0) {
        results.push({ id: appt.id, status: "skipped" });
        continue;
      }

      try {
        const paymentIntent = await stripe.paymentIntents.create(
          {
            amount: DEPOSIT_AMOUNT_CENTS,
            currency: "eur",
            customer: appt.stripe_customer_id,
            payment_method: appt.stripe_payment_method_id,
            off_session: true,
            confirm: true,
            metadata: { booking_id: appt.id, charge_type: "deposit_24h" },
          },
          // Same booking = same key: Stripe never creates a second charge.
          { idempotencyKey: `deposit-24h-${appt.id}` },
        );

        if (paymentIntent.status === "succeeded") {
          await sb.from("bookings")
            .update({
              payment_status: "charged",
              payment_error: null,
              stripe_payment_intent_id: paymentIntent.id,
            })
            .eq("id", appt.id);
          results.push({ id: appt.id, status: "charged" });
        } else {
          await sb.from("bookings")
            .update({
              payment_status: "failed",
              payment_error: `Stripe status: ${paymentIntent.status}`,
              stripe_payment_intent_id: paymentIntent.id,
            })
            .eq("id", appt.id);
          results.push({ id: appt.id, status: "failed" });
        }
      } catch (chargeErr: any) {
        console.error(`[charge-deposits] Charge failed for ${appt.id}:`, chargeErr?.message);
        await sb.from("bookings")
          .update({
            payment_status: "failed",
            payment_error: String(chargeErr?.message || "Unknown error").slice(0, 500),
            stripe_payment_intent_id: chargeErr?.payment_intent?.id ?? null,
          })
          .eq("id", appt.id);
        results.push({ id: appt.id, status: "failed" });
      }
    }

    return json({ window, processed: results.length, results });
  } catch (error) {
    console.error("[charge-deposits] Error:", error);
    return json({ error: (error as Error).message }, 500);
  }
});
