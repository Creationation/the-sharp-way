CREATE TABLE public.admin_levels (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  level text NOT NULL DEFAULT 'staff' CHECK (level IN ('master','staff')),
  barber_id uuid REFERENCES public.barbers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_levels_barber_idx ON public.admin_levels(barber_id);

CREATE OR REPLACE FUNCTION public.is_master_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin') AND EXISTS (SELECT 1 FROM public.admin_levels WHERE user_id = _user_id AND level = 'master')
$$;
REVOKE EXECUTE ON FUNCTION public.is_master_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_master_admin(uuid) TO authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_levels TO authenticated;
GRANT ALL ON public.admin_levels TO service_role;
ALTER TABLE public.admin_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read admin levels" ON public.admin_levels FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Masters insert admin levels" ON public.admin_levels FOR INSERT TO authenticated
  WITH CHECK ((select public.is_master_admin((select auth.uid()))));
CREATE POLICY "Masters update admin levels" ON public.admin_levels FOR UPDATE TO authenticated
  USING ((select public.is_master_admin((select auth.uid()))))
  WITH CHECK ((select public.is_master_admin((select auth.uid()))));
CREATE POLICY "Masters delete admin levels" ON public.admin_levels FOR DELETE TO authenticated
  USING ((select public.is_master_admin((select auth.uid()))));
CREATE TRIGGER update_admin_levels_updated_at BEFORE UPDATE ON public.admin_levels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.admin_levels(user_id, level, barber_id) VALUES
  ('412d29b3-55fb-4b90-b892-fadb27dec72b','master',NULL),
  ('2ffe6527-c4ff-40f6-9f28-5fbdad8a76ae','master','55b4087b-d9fb-4b9a-bf11-922cdf8c35a1'),
  ('9ee9b0e3-dc42-4648-921e-47e50d02928a','staff','29ba8cf6-7fa0-458b-9b4c-fc72c8496972'),
  ('3fcbbb06-11cb-4aba-b77b-6da5763c735f','staff','2356fcdf-274d-431a-afd1-3a7abc5a9283');

ALTER POLICY "Admins can manage barbers" ON public.barbers TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage services" ON public.services TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage shop hours" ON public.shop_hours TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage promo codes" ON public.promo_codes TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage promotions" ON public.promotions TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage gallery images" ON public.gallery_images TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage barber photos" ON public.barber_photos TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage notification settings" ON public.notification_settings TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage loyalty" ON public.user_loyalty TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can manage reward requests" ON public.reward_requests TO authenticated USING (public.is_master_admin(auth.uid())) WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can insert roles" ON public.user_roles TO authenticated WITH CHECK (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can delete roles" ON public.user_roles TO authenticated USING (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can read send log" ON public.email_send_log TO authenticated USING (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can view all password change logs" ON public.password_change_log TO authenticated USING (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can delete all bookings" ON public.bookings TO authenticated USING (public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can upload barber photos" ON storage.objects TO authenticated WITH CHECK (bucket_id = 'barber-photos' AND public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can update barber photos" ON storage.objects TO authenticated USING (bucket_id = 'barber-photos' AND public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can delete barber photos" ON storage.objects TO authenticated USING (bucket_id = 'barber-photos' AND public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can upload gallery files" ON storage.objects TO authenticated WITH CHECK (bucket_id = 'gallery' AND public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can update gallery files" ON storage.objects TO authenticated USING (bucket_id = 'gallery' AND public.is_master_admin(auth.uid()));
ALTER POLICY "Admins can delete gallery files" ON storage.objects TO authenticated USING (bucket_id = 'gallery' AND public.is_master_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.admin_adjust_loyalty(_user_id uuid, _stamps integer, _points integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) THEN RAISE EXCEPTION 'Master admin required'; END IF;
  INSERT INTO public.user_loyalty (user_id, stamps, total_points)
  VALUES (_user_id, _stamps, _points)
  ON CONFLICT (user_id) DO UPDATE SET stamps = _stamps, total_points = _points, updated_at = now();
END;
$function$;