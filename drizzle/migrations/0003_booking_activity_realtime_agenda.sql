CREATE TABLE public.booking_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid,
  actor_is_client boolean NOT NULL DEFAULT false,
  changes jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX booking_activity_booking_created_idx ON public.booking_activity (booking_id, created_at);
GRANT SELECT ON public.booking_activity TO authenticated;
GRANT ALL ON public.booking_activity TO service_role;
ALTER TABLE public.booking_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view booking activity" ON public.booking_activity FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.log_booking_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _action text; _changes jsonb := '{}'::jsonb; _bid uuid; _uid uuid := auth.uid(); _owner uuid;
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      _action := 'created'; _bid := NEW.id; _owner := NEW.user_id; _changes := NULL;
    ELSIF TG_OP = 'DELETE' THEN
      _action := 'deleted'; _bid := OLD.id; _owner := OLD.user_id; _changes := NULL;
    ELSE
      _bid := NEW.id; _owner := NEW.user_id;
      IF OLD.booking_date IS DISTINCT FROM NEW.booking_date THEN _changes := _changes || jsonb_build_object('booking_date', jsonb_build_array(OLD.booking_date, NEW.booking_date)); END IF;
      IF OLD.booking_time IS DISTINCT FROM NEW.booking_time THEN _changes := _changes || jsonb_build_object('booking_time', jsonb_build_array(OLD.booking_time, NEW.booking_time)); END IF;
      IF OLD.barber_name IS DISTINCT FROM NEW.barber_name THEN _changes := _changes || jsonb_build_object('barber_name', jsonb_build_array(OLD.barber_name, NEW.barber_name)); END IF;
      IF OLD.service_name IS DISTINCT FROM NEW.service_name THEN _changes := _changes || jsonb_build_object('service_name', jsonb_build_array(OLD.service_name, NEW.service_name)); END IF;
      IF OLD.service_duration IS DISTINCT FROM NEW.service_duration THEN _changes := _changes || jsonb_build_object('service_duration', jsonb_build_array(OLD.service_duration, NEW.service_duration)); END IF;
      IF OLD.notes IS DISTINCT FROM NEW.notes THEN _changes := _changes || jsonb_build_object('notes', jsonb_build_array(OLD.notes, NEW.notes)); END IF;
      IF OLD.status IS DISTINCT FROM NEW.status THEN _changes := _changes || jsonb_build_object('status', jsonb_build_array(OLD.status, NEW.status)); END IF;
      IF OLD.attendance_status IS DISTINCT FROM NEW.attendance_status THEN _changes := _changes || jsonb_build_object('attendance_status', jsonb_build_array(OLD.attendance_status, NEW.attendance_status)); END IF;
      IF OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN _changes := _changes || jsonb_build_object('payment_status', jsonb_build_array(OLD.payment_status, NEW.payment_status)); END IF;
      IF _changes = '{}'::jsonb THEN RETURN NULL; END IF;
      IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' THEN _action := 'cancelled';
      ELSIF OLD.status = 'cancelled' AND NEW.status IS DISTINCT FROM 'cancelled' THEN _action := 'restored';
      ELSIF _changes ?| ARRAY['booking_date','booking_time','barber_name'] THEN _action := 'moved';
      ELSE _action := 'updated'; END IF;
    END IF;
    INSERT INTO public.booking_activity (booking_id, action, actor_id, actor_is_client, changes)
    VALUES (_bid, _action, _uid, (_uid IS NOT NULL AND _uid = _owner AND NOT public.has_role(_uid, 'admin')), _changes);
    PERFORM realtime.send(jsonb_build_object('id', _bid, 'action', _action), _action, 'bookings:admin', true);
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NULL;
END;
$$;

CREATE TRIGGER log_booking_activity AFTER INSERT OR UPDATE OR DELETE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.log_booking_activity();

CREATE POLICY "Admins can receive booking notifications" ON realtime.messages FOR SELECT TO authenticated USING (realtime.topic() = 'bookings:admin' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Public can read agenda updates" ON storage.objects FOR SELECT USING (bucket_id = 'agenda-updates');
CREATE POLICY "Admins can upload agenda updates" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'agenda-updates' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update agenda updates" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'agenda-updates' AND public.has_role(auth.uid(), 'admin')) WITH CHECK (bucket_id = 'agenda-updates' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete agenda updates" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'agenda-updates' AND public.has_role(auth.uid(), 'admin'));