CREATE TABLE public.deposit_catchup (
  booking_id uuid PRIMARY KEY,
  first_name text NOT NULL,
  template text NOT NULL CHECK (template IN ('visited','no_show')),
  charge_after timestamptz NOT NULL,
  excluded boolean NOT NULL DEFAULT false,
  notice_status text NOT NULL DEFAULT 'pending' CHECK (notice_status IN ('pending','sending','sent','failed')),
  notice_sent_at timestamptz,
  notice_recipient text,
  notice_message_id text,
  notice_error text,
  charge_status text NOT NULL DEFAULT 'pending' CHECK (charge_status IN ('pending','processing','charged','failed','skipped')),
  charge_reason text,
  charge_attempted_at timestamptz,
  stripe_payment_intent_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.deposit_catchup TO authenticated;
GRANT ALL ON public.deposit_catchup TO service_role;

ALTER TABLE public.deposit_catchup ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Master admins can view the deposit catch-up"
  ON public.deposit_catchup FOR SELECT TO authenticated
  USING (public.is_master_admin(auth.uid()));

INSERT INTO public.deposit_catchup (booking_id, first_name, template, charge_after) VALUES
  ('413a5529-f5f6-4314-8429-158faa5ea6a4', 'Gabriel',   'visited', '2026-12-29 09:00:00+00'),
  ('e46325e3-b009-40e8-8027-9bcea7729244', 'Filip',     'visited', '2026-12-29 09:00:00+00'),
  ('4ad03a93-8deb-4605-b4ed-ef218d11ebdd', 'David',     'visited', '2026-12-29 09:00:00+00'),
  ('fe1662f9-3ef5-4430-bc19-9f0101f5a51c', 'Oskar',     'visited', '2026-12-29 09:00:00+00'),
  ('0104f9e3-9677-494c-b2a6-087a640cdcde', 'Christoph', 'visited', '2026-12-29 09:00:00+00'),
  ('4f2c7e27-e8fa-4b60-b6fb-b799d38106c9', 'Philipp',   'visited', '2026-12-29 09:00:00+00'),
  ('2bd47d13-60c9-48db-b3b0-abaeeb375c3d', 'Marcel',    'visited', '2026-12-29 09:00:00+00'),
  ('932130d6-9b62-4492-95ca-aff379a2073d', 'Sebastian', 'visited', '2026-12-29 09:00:00+00'),
  ('6140ade0-3d1a-4865-8fd6-0a7f45815da6', 'Werner',    'visited', '2026-12-29 09:00:00+00'),
  ('2160f57d-f018-4208-a08a-02cc8802f79f', 'Alexander', 'no_show', '2026-12-29 09:00:00+00');