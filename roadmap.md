- [x] Add optional admin recurrence to appointment creation and editing in DE/EN.
- [x] Update approved deposit wording A, B, C, D, E and G in DE/EN; leave F and all payment/booking behaviour unchanged; verify and deploy email wording.
- [x] Replace duration presets with explicit start/end times in both forms.
- [x] Verify rules and authenticated create/edit/readback; remove verification data.- [x] Store recurrence as RRULE with copies kept 1 year ahead; preset menu; end Für immer/Bis Datum/Anzahl; edit scope nur dieser/folgende/alle.
- [x] 24h time pickers, live presets, Anzahl field + summary, month-end fallback, scope on edit/cancel/delete, client slots see all bookings, daily auto top-up job.

- [ ] Deposit catch-up (10 approved bookings in deposit_catchup): single charge runs 29.12.2026 10:00 Vienna via schedule deposit-catchup-charge-2026-12-29; afterwards report charged / failed with reason / skipped from deposit_catchup and Stripe, then delete the schedule. To exclude a booking before then: set excluded = true on its row. Never retry a failed charge.
