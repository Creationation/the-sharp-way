CREATE UNIQUE INDEX IF NOT EXISTS bookings_one_per_setup_intent
  ON public.bookings (setup_intent_id)
  WHERE setup_intent_id IS NOT NULL AND setup_intent_id <> '' AND created_at >= '2026-12-23 00:00:00+00'::timestamptz;