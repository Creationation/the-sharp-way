ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS payment_error text,
  ADD COLUMN IF NOT EXISTS payment_attempted_at timestamptz,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text;