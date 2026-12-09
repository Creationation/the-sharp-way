DROP FUNCTION IF EXISTS public.get_taken_slots(text[], date, date);

CREATE FUNCTION public.get_taken_slots(_barbers text[], _from date, _to date)
RETURNS TABLE(barber_name text, booking_date date, booking_time text, is_start boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH b AS (
    SELECT b.barber_name, b.booking_date,
      (split_part(b.booking_time, ':', 1)::int * 60 + split_part(b.booking_time, ':', 2)::int) AS start_min,
      (ceil(coalesce(nullif(substring(coalesce(b.service_duration, '') from '[0-9]+'), '')::int, 30)::numeric / 30) * 30)::int AS dur
    FROM public.bookings b
    WHERE b.barber_name = ANY(_barbers)
      AND b.booking_date BETWEEN _from AND least(_to, _from + 400)
      AND b.status = 'confirmed'
      AND b.booking_time ~ '^[0-9]{1,2}:[0-9]{2}'
  )
  SELECT b.barber_name, b.booking_date,
    lpad(((b.start_min + o) / 60)::text, 2, '0') || ':' || lpad(((b.start_min + o) % 60)::text, 2, '0'),
    o = 0
  FROM b, generate_series(0, greatest(b.dur, 30) - 30, 30) AS o
  WHERE b.start_min + o < 1440
$$;

REVOKE ALL ON FUNCTION public.get_taken_slots(text[], date, date) FROM public;
GRANT EXECUTE ON FUNCTION public.get_taken_slots(text[], date, date) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_client_booking_slots()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE s int; dur int; slot text; bar_id uuid; av record;
BEGIN
  IF NEW.status IS DISTINCT FROM 'confirmed' THEN RETURN NEW; END IF;
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  -- recurring copies created by the scheduled admin series top-up
  IF coalesce(auth.role(), '') = 'service_role' AND NEW.recurrence_series_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.booking_time !~ '^[0-9]{1,2}:[0-9]{2}' THEN RAISE EXCEPTION 'SLOT_TAKEN: invalid time'; END IF;
  s := split_part(NEW.booking_time, ':', 1)::int * 60 + split_part(NEW.booking_time, ':', 2)::int;
  dur := (ceil(coalesce(nullif(substring(coalesce(NEW.service_duration, '') from '[0-9]+'), '')::int, 30)::numeric / 30) * 30)::int;
  dur := greatest(dur, 30);

  PERFORM pg_advisory_xact_lock(hashtextextended('slots' || NEW.barber_name || NEW.booking_date::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.get_taken_slots(ARRAY[NEW.barber_name], NEW.booking_date, NEW.booking_date) t
    WHERE (split_part(t.booking_time, ':', 1)::int * 60 + split_part(t.booking_time, ':', 2)::int) >= s
      AND (split_part(t.booking_time, ':', 1)::int * 60 + split_part(t.booking_time, ':', 2)::int) < s + dur
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN: this time overlaps an existing booking';
  END IF;

  SELECT day_off, blocked_slots INTO av FROM public.barber_availability
   WHERE barber_name = NEW.barber_name AND date = NEW.booking_date LIMIT 1;
  IF FOUND THEN
    IF av.day_off THEN RAISE EXCEPTION 'SLOT_TAKEN: barber is off that day'; END IF;
    FOR i IN 0 .. (dur / 30 - 1) LOOP
      slot := lpad(((s + i*30) / 60)::text, 2, '0') || ':' || lpad(((s + i*30) % 60)::text, 2, '0');
      IF slot = ANY(av.blocked_slots) THEN RAISE EXCEPTION 'SLOT_TAKEN: time is blocked'; END IF;
    END LOOP;
  END IF;

  SELECT id INTO bar_id FROM public.barbers WHERE name = NEW.barber_name LIMIT 1;
  IF bar_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.barber_absences WHERE barber_id = bar_id AND NEW.booking_date BETWEEN start_date AND end_date
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN: barber is absent';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.check_client_booking_slots() FROM public, anon, authenticated;

CREATE TRIGGER check_client_booking_slots
BEFORE INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.check_client_booking_slots();