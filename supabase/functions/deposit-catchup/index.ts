// One-time catch-up for the 5 € deposits missed from 15 to 22 December 2026.
// Works only on the approved bookings listed in public.deposit_catchup.
//   action "send_notices": one notice email per booking, never twice.
//   action "charge": one 5 € charge per booking, one attempt, never retried.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "npm:zod@3.23.8";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { sendGmail } from "../_shared/gmail-sender.ts";
import { corsHeaders, GATEWAY_BASE, gatewayHeaders } from "../_shared/gmail-auth.ts";
import { customerRecipient, loadStaff } from "../_shared/customer-recipient.ts";
import { buildNotice, CATCHUP_REPLY_TO, chargeDecision } from "../_shared/deposit-catchup.ts";

const DEPOSIT_AMOUNT_CENTS = 500;
const CORRECTION_BOOKING_ID = "2160f57d-f018-4208-a08a-02cc8802f79f";

const Body = z.object({
  action: z.enum(["send_notices", "send_correction", "charge"]),
  dry_run: z.boolean().optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/** true = a bounce exists, false = none, null = Gmail could not be checked. */
async function hasBounced(recipient: string, sentAt: string, messageId: string | null): Promise<boolean | null> {
  try {
    const headers = gatewayHeaders();
    const after = Math.floor(new Date(sentAt).getTime() / 1000) - 60;
    const q = `from:(mailer-daemon OR postmaster) "${recipient}" after:${after}`;
    const list = await fetch(`${GATEWAY_BASE}/users/me/messages?maxResults=5&q=${encodeURIComponent(q)}`, { headers });
    if (!list.ok) return null;
    const found = await list.json();
    if ((found.messages ?? []).length > 0) return true;

    if (messageId) {
      const msg = await fetch(`${GATEWAY_BASE}/users/me/messages/${messageId}?format=minimal`, { headers });
      if (!msg.ok) return null;
      const threadId = (await msg.json()).threadId;
      const thread = await fetch(
        `${GATEWAY_BASE}/users/me/threads/${threadId}?format=metadata&metadataHeaders=From`,
        { headers },
      );
      if (!thread.ok) return null;
      const t = await thread.json();
      for (const m of t.messages ?? []) {
        const from = (m.payload?.headers ?? []).find((h: { name: string }) => h.name.toLowerCase() === "from")?.value ?? "";
        if (/mailer-daemon|postmaster/i.test(from)) return true;
      }
    }
    return false;
  } catch (e) {
    console.error("[deposit-catchup] bounce check error:", (e as Error).message);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const denied = authenticateCronRequest(req);
  if (denied) return denied;

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const { action, dry_run: dryRun = false } = parsed.data;

  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: rows, error } = await sb.from("deposit_catchup").select("*").order("created_at");
    if (error) throw error;
    const ids = (rows ?? []).map((r) => r.booking_id);
    const { data: bookings, error: bErr } = await sb
      .from("bookings")
      .select("id, user_id, booking_date, booking_time, status, attendance_status, payment_status, stripe_customer_id, stripe_payment_method_id")
      .in("id", ids);
    if (bErr) throw bErr;
    const bookingById = new Map((bookings ?? []).map((b) => [b.id, b]));
    const results: Record<string, unknown>[] = [];

    if (action === "send_correction") {
      const row = (rows ?? []).find((r) => r.booking_id === CORRECTION_BOOKING_ID);
      const booking = bookingById.get(CORRECTION_BOOKING_ID);
      if (!row || !booking) return json({ error: "Correction booking not found" }, 404);
      if (
        row.template !== "no_show" || row.notice_status !== "sent" || !row.excluded ||
        row.charge_status !== "skipped" || booking.attendance_status !== "attended" ||
        booking.payment_status !== "released"
      ) {
        return json({ error: "Correction safeguards are not satisfied; nothing was sent" }, 409);
      }

      const { data: profile, error: profileError } = await sb
        .from("profiles").select("email").eq("user_id", booking.user_id).maybeSingle();
      if (profileError) throw profileError;
      const staff = await loadStaff(sb);
      const to = customerRecipient(profile?.email, booking.user_id, staff);
      if (!to) return json({ error: "No customer email address; nothing was sent" }, 400);

      const subject = "Korrektur zu deiner Kaution bei Sitdown Vienna";
      const paragraphs = [
        "Hallo Alexander,",
        "unsere letzte E-Mail an dich war leider ein Fehler. Du warst bei deinem Termin am 22.12. da und hast bereits bezahlt. Es werden keine 5 € abgebucht, du musst nichts tun.",
        "Entschuldige bitte die Verwirrung!",
        "Dein Sitdown Vienna Team",
      ];
      const text = paragraphs.join("\n\n");
      const html = `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#ffffff;"><div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:520px;margin:auto;background:#0f0f0f;color:#f5f0e8;padding:32px;border-radius:16px;">${paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.7;font-size:15px;color:#f5f0e8;">${p}</p>`).join("")}</div></body></html>`;

      if (dryRun) return json({ action, dry_run: true, results: [{ booking_id: CORRECTION_BOOKING_ID, to, subject, text }] });

      // The deterministic primary key is the one-send claim. A repeated call can never
      // create a second correction attempt for this booking, even concurrently.
      const { data: existing } = await sb.from("email_send_log")
        .select("id, status").eq("id", CORRECTION_BOOKING_ID).maybeSingle();
      if (existing) {
        return json({ action, results: [{ booking_id: CORRECTION_BOOKING_ID, status: "skipped", reason: "correction already attempted", email_status: existing.status }] });
      }
      const { error: claimError } = await sb.from("email_send_log").insert({
        id: CORRECTION_BOOKING_ID,
        template_name: "deposit_catchup_correction",
        recipient_email: to,
        status: "pending",
        metadata: { booking_id: CORRECTION_BOOKING_ID, correction: "attended_and_paid" },
      });
      if (claimError) {
        if (claimError.code === "23505") {
          return json({ action, results: [{ booking_id: CORRECTION_BOOKING_ID, status: "skipped", reason: "correction already attempted" }] });
        }
        throw claimError;
      }

      const sent = await sendGmail({ to, subject, html, text, replyTo: CATCHUP_REPLY_TO });
      await sb.from("email_send_log").update({
        status: sent.ok ? "sent" : "failed",
        message_id: sent.messageId ?? null,
        error_message: sent.ok ? null : (sent.error || `HTTP ${sent.status}`).slice(0, 500),
      }).eq("id", CORRECTION_BOOKING_ID);

      return json({
        action,
        results: [{
          booking_id: CORRECTION_BOOKING_ID,
          status: sent.ok ? "sent" : "failed",
          to,
          message_id: sent.messageId ?? null,
          error: sent.error ?? null,
        }],
      }, sent.ok ? 200 : 502);
    }

    if (action === "send_notices") {
      const staff = await loadStaff(sb);
      const userIds = [...new Set((bookings ?? []).map((b) => b.user_id))];
      const { data: profiles, error: pErr } = await sb
        .from("profiles").select("user_id, email, language").in("user_id", userIds);
      if (pErr) throw pErr;
      const profileByUser = new Map((profiles ?? []).map((p) => [p.user_id, p]));

      for (const row of rows ?? []) {
        if (row.excluded || row.notice_status !== "pending") {
          results.push({ booking_id: row.booking_id, status: "skipped", reason: row.excluded ? "excluded" : row.notice_status });
          continue;
        }
        const booking = bookingById.get(row.booking_id);
        const profile = booking ? profileByUser.get(booking.user_id) : null;
        const to = booking ? customerRecipient(profile?.email, booking.user_id, staff) : null;
        const lang = profile?.language === "en" ? "en" : "de";
        const mail = booking
          ? buildNotice({
              template: row.template, lang, firstName: row.first_name,
              bookingDate: booking.booking_date, bookingTime: booking.booking_time,
            })
          : null;

        if (dryRun) {
          results.push({ booking_id: row.booking_id, to, lang, subject: mail?.subject, text: mail?.text });
          continue;
        }

        // Claim first: a booking leaves "pending" exactly once, so it can never get two emails.
        const { data: claimed } = await sb.from("deposit_catchup")
          .update({ notice_status: "sending" })
          .eq("booking_id", row.booking_id).eq("notice_status", "pending").eq("excluded", false)
          .select("booking_id");
        if (!claimed || claimed.length === 0) {
          results.push({ booking_id: row.booking_id, status: "skipped", reason: "already handled" });
          continue;
        }

        if (!to || !mail) {
          await sb.from("deposit_catchup")
            .update({ notice_status: "failed", notice_error: "No customer email address" })
            .eq("booking_id", row.booking_id);
          results.push({ booking_id: row.booking_id, status: "failed", reason: "no customer email" });
          continue;
        }

        const r = await sendGmail({ to, subject: mail.subject, html: mail.html, text: mail.text, replyTo: CATCHUP_REPLY_TO });
        await sb.from("deposit_catchup")
          .update(r.ok
            ? { notice_status: "sent", notice_sent_at: new Date().toISOString(), notice_recipient: to, notice_message_id: r.messageId ?? null }
            : { notice_status: "failed", notice_recipient: to, notice_error: (r.error || `HTTP ${r.status}`).slice(0, 500) })
          .eq("booking_id", row.booking_id);
        results.push({ booking_id: row.booking_id, status: r.ok ? "sent" : "failed", to, error: r.error });
      }
      return json({ action, dry_run: dryRun, results });
    }

    // action === "charge"
    // One attempt only: no automatic network retry either.
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
      maxNetworkRetries: 0,
    });
    const now = new Date();

    for (const row of rows ?? []) {
      if (row.charge_status !== "pending") {
        results.push({ booking_id: row.booking_id, status: row.charge_status, reason: "already handled" });
        continue;
      }
      // Before the planned time nothing is decided or written.
      if (!dryRun && now.getTime() < new Date(row.charge_after).getTime()) {
        results.push({ booking_id: row.booking_id, status: "pending", reason: "too early" });
        continue;
      }

      const booking = bookingById.get(row.booking_id);
      const hasCard = !!(booking?.stripe_customer_id && booking?.stripe_payment_method_id);

      const bounced = row.notice_status === "sent" && row.notice_recipient && row.notice_sent_at
        ? await hasBounced(row.notice_recipient, row.notice_sent_at, row.notice_message_id)
        : false;

      // Stripe is asked directly whether a payment for this booking already exists.
      let existingPaymentId: string | null = null;
      let stripeCheckError: string | null = null;
      if (hasCard) {
        try {
          for await (const pi of stripe.paymentIntents.list({ customer: booking!.stripe_customer_id, limit: 100 })) {
            if (pi.metadata?.booking_id === row.booking_id && ["succeeded", "processing", "requires_capture"].includes(pi.status)) {
              existingPaymentId = pi.id;
              break;
            }
          }
        } catch (e) {
          stripeCheckError = (e as Error).message;
        }
      }

      const decision = stripeCheckError
        ? { charge: false, reason: `Stripe check not possible: ${stripeCheckError}`.slice(0, 300) }
        : chargeDecision({
            now: dryRun ? new Date(row.charge_after) : now,
            chargeAfter: new Date(row.charge_after),
            excluded: row.excluded,
            noticeStatus: row.notice_status,
            bounced,
            bookingStatus: booking?.status ?? null,
            bookingPaymentStatus: booking?.payment_status ?? null,
            hasSavedCard: hasCard,
            existingPaymentId,
          });

      if (dryRun) {
        results.push({ booking_id: row.booking_id, would_charge: decision.charge, reason: decision.reason });
        continue;
      }

      const attemptedAt = new Date().toISOString();

      if (!decision.charge) {
        await sb.from("deposit_catchup")
          .update({ charge_status: "skipped", charge_reason: decision.reason, charge_attempted_at: attemptedAt })
          .eq("booking_id", row.booking_id).eq("charge_status", "pending");
        results.push({ booking_id: row.booking_id, status: "skipped", reason: decision.reason });
        continue;
      }

      // Claim both the catch-up line and the booking: only one run can ever get past here.
      const { data: claimed } = await sb.from("deposit_catchup")
        .update({ charge_status: "processing", charge_attempted_at: attemptedAt })
        .eq("booking_id", row.booking_id).eq("charge_status", "pending")
        .select("booking_id");
      if (!claimed || claimed.length === 0) {
        results.push({ booking_id: row.booking_id, status: "skipped", reason: "already handled" });
        continue;
      }
      const { data: bookingClaim } = await sb.from("bookings")
        .update({ payment_status: "processing", payment_attempted_at: attemptedAt })
        .eq("id", row.booking_id).eq("payment_status", "verified")
        .select("id");
      if (!bookingClaim || bookingClaim.length === 0) {
        await sb.from("deposit_catchup")
          .update({ charge_status: "skipped", charge_reason: "booking was changed in the meantime" })
          .eq("booking_id", row.booking_id);
        results.push({ booking_id: row.booking_id, status: "skipped", reason: "booking was changed in the meantime" });
        continue;
      }

      let status: "charged" | "failed" = "failed";
      let reason: string | null = null;
      let paymentIntentId: string | null = null;
      try {
        const pi = await stripe.paymentIntents.create(
          {
            amount: DEPOSIT_AMOUNT_CENTS,
            currency: "eur",
            customer: booking!.stripe_customer_id,
            payment_method: booking!.stripe_payment_method_id,
            off_session: true,
            confirm: true,
            metadata: { booking_id: row.booking_id, charge_type: "deposit_manual_catchup" },
          },
          { idempotencyKey: `deposit-manual-${row.booking_id}` },
        );
        paymentIntentId = pi.id;
        if (pi.status === "succeeded") status = "charged";
        else reason = `Stripe status: ${pi.status}`;
      } catch (e: any) {
        console.error(`[deposit-catchup] charge failed for ${row.booking_id}:`, e?.message);
        reason = String(e?.message || "Unknown error").slice(0, 500);
        paymentIntentId = e?.payment_intent?.id ?? null;
      }

      await sb.from("deposit_catchup")
        .update({ charge_status: status, charge_reason: reason, stripe_payment_intent_id: paymentIntentId })
        .eq("booking_id", row.booking_id);
      // The booking carries the result too, so a failure shows in the admin Stripe section.
      await sb.from("bookings")
        .update({ payment_status: status, payment_error: reason, stripe_payment_intent_id: paymentIntentId })
        .eq("id", row.booking_id);
      results.push({ booking_id: row.booking_id, status, reason, payment_intent: paymentIntentId });
    }

    console.log("[deposit-catchup] charge run", JSON.stringify({ dry_run: dryRun, results }));
    return json({ action, dry_run: dryRun, results });
  } catch (e) {
    console.error("[deposit-catchup] error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
