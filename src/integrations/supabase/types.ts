export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      admin_levels: {
        Row: {
          barber_id: string | null
          created_at: string
          level: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          barber_id?: string | null
          created_at?: string
          level?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          barber_id?: string | null
          created_at?: string
          level?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_levels_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
        ]
      }
      barber_absences: {
        Row: {
          barber_id: string
          created_at: string
          end_date: string
          id: string
          reason: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          created_at?: string
          end_date: string
          id?: string
          reason?: string
          start_date: string
          updated_at?: string
        }
        Update: {
          barber_id?: string
          created_at?: string
          end_date?: string
          id?: string
          reason?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "barber_absences_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
        ]
      }
      barber_availability: {
        Row: {
          barber_name: string
          blocked_slots: string[]
          created_at: string
          date: string
          day_off: boolean
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barber_name: string
          blocked_slots?: string[]
          created_at?: string
          date: string
          day_off?: boolean
          id?: string
          updated_at?: string
        }
        Update: {
          barber_name?: string
          blocked_slots?: string[]
          created_at?: string
          date?: string
          day_off?: boolean
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      barber_photos: {
        Row: {
          active: boolean
          barber_id: string
          caption: string
          created_at: string
          id: string
          image_url: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          barber_id: string
          caption?: string
          created_at?: string
          id?: string
          image_url: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          barber_id?: string
          caption?: string
          created_at?: string
          id?: string
          image_url?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "barber_photos_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
        ]
      }
      barber_working_hours: {
        Row: {
          active: boolean
          barber_id: string
          created_at: string
          end_time: string
          id: string
          start_time: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          barber_id: string
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          updated_at?: string
          weekday: number
        }
        Update: {
          active?: boolean
          barber_id?: string
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "barber_working_hours_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
        ]
      }
      barbers: {
        Row: {
          available: boolean
          color: string
          created_at: string
          cuts: number
          id: string
          image_url: string
          name: string
          rating: number
          sort_order: number
          specialty_de: string
          specialty_en: string
          updated_at: string
          years: number
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          color?: string
          created_at?: string
          cuts?: number
          id?: string
          image_url?: string
          name: string
          rating?: number
          sort_order?: number
          specialty_de?: string
          specialty_en?: string
          updated_at?: string
          years?: number
        }
        Update: {
          available?: boolean
          color?: string
          created_at?: string
          cuts?: number
          id?: string
          image_url?: string
          name?: string
          rating?: number
          sort_order?: number
          specialty_de?: string
          specialty_en?: string
          updated_at?: string
          years?: number
        }
        Relationships: []
      }
      booking_activity: {
        Row: {
          action: string
          actor_id: string | null
          actor_is_client: boolean
          booking_id: string
          changes: Json | null
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_is_client?: boolean
          booking_id: string
          changes?: Json | null
          created_at?: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_is_client?: boolean
          booking_id?: string
          changes?: Json | null
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          attendance_status: string | null
          barber_name: string
          booking_date: string
          booking_time: string
          created_at: string
          id: string
          notes: string | null
          payment_attempted_at: string | null
          payment_error: string | null
          payment_status: string | null
          recurrence_rrule: string | null
          recurrence_rule: Json | null
          recurrence_series_id: string | null
          reminder_sent_24h: boolean
          reminder_sent_2h: boolean
          reminder_sent_5h: boolean
          reminder_sent_7d: boolean
          service_duration: string
          service_name: string
          service_price: string
          setup_intent_id: string | null
          status: string
          stripe_customer_id: string | null
          stripe_payment_intent_id: string | null
          stripe_payment_method_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_status?: string | null
          barber_name: string
          booking_date: string
          booking_time: string
          created_at?: string
          id?: string
          notes?: string | null
          payment_attempted_at?: string | null
          payment_error?: string | null
          payment_status?: string | null
          recurrence_rrule?: string | null
          recurrence_rule?: Json | null
          recurrence_series_id?: string | null
          reminder_sent_24h?: boolean
          reminder_sent_2h?: boolean
          reminder_sent_5h?: boolean
          reminder_sent_7d?: boolean
          service_duration: string
          service_name: string
          service_price: string
          setup_intent_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_payment_method_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attendance_status?: string | null
          barber_name?: string
          booking_date?: string
          booking_time?: string
          created_at?: string
          id?: string
          notes?: string | null
          payment_attempted_at?: string | null
          payment_error?: string | null
          payment_status?: string | null
          recurrence_rrule?: string | null
          recurrence_rule?: Json | null
          recurrence_series_id?: string | null
          reminder_sent_24h?: boolean
          reminder_sent_2h?: boolean
          reminder_sent_5h?: boolean
          reminder_sent_7d?: boolean
          service_duration?: string
          service_name?: string
          service_price?: string
          setup_intent_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_payment_method_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      deposit_catchup: {
        Row: {
          booking_id: string
          charge_after: string
          charge_attempted_at: string | null
          charge_reason: string | null
          charge_status: string
          created_at: string
          excluded: boolean
          first_name: string
          notice_error: string | null
          notice_message_id: string | null
          notice_recipient: string | null
          notice_sent_at: string | null
          notice_status: string
          stripe_payment_intent_id: string | null
          template: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          charge_after: string
          charge_attempted_at?: string | null
          charge_reason?: string | null
          charge_status?: string
          created_at?: string
          excluded?: boolean
          first_name: string
          notice_error?: string | null
          notice_message_id?: string | null
          notice_recipient?: string | null
          notice_sent_at?: string | null
          notice_status?: string
          stripe_payment_intent_id?: string | null
          template: string
        }
        Update: {
          booking_id?: string
          charge_after?: string
          charge_attempted_at?: string | null
          charge_reason?: string | null
          charge_status?: string
          created_at?: string
          excluded?: boolean
          first_name?: string
          notice_error?: string | null
          notice_message_id?: string | null
          notice_recipient?: string | null
          notice_sent_at?: string | null
          notice_status?: string
          stripe_payment_intent_id?: string | null
          template?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      gallery_images: {
        Row: {
          active: boolean
          category: number
          created_at: string
          id: string
          image_url: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: number
          created_at?: string
          id?: string
          image_url: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: number
          created_at?: string
          id?: string
          image_url?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      notification_settings: {
        Row: {
          created_at: string
          email_reminders: boolean
          id: number
          reminder_24h: boolean
          reminder_2h: boolean
          reminder_5h: boolean
          reminder_7d: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_reminders?: boolean
          id?: number
          reminder_24h?: boolean
          reminder_2h?: boolean
          reminder_5h?: boolean
          reminder_7d?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          email_reminders?: boolean
          id?: number
          reminder_24h?: boolean
          reminder_2h?: boolean
          reminder_5h?: boolean
          reminder_7d?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      password_change_log: {
        Row: {
          created_at: string
          email: string
          id: string
          ip_address: string | null
          reason: string | null
          status: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          ip_address?: string | null
          reason?: string | null
          status: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          ip_address?: string | null
          reason?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          language: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          language?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          language?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          current_uses: number
          description: string
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          max_uses: number | null
          min_order_amount: number | null
          stripe_coupon_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          current_uses?: number
          description?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          min_order_amount?: number | null
          stripe_coupon_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          current_uses?: number
          description?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          min_order_amount?: number | null
          stripe_coupon_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      promotions: {
        Row: {
          active: boolean
          created_at: string
          id: string
          image_url: string | null
          link_text_de: string
          link_text_en: string
          subtitle_de: string
          subtitle_en: string
          title_de: string
          title_en: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          image_url?: string | null
          link_text_de?: string
          link_text_en?: string
          subtitle_de?: string
          subtitle_en?: string
          title_de?: string
          title_en?: string
          type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          image_url?: string | null
          link_text_de?: string
          link_text_en?: string
          subtitle_de?: string
          subtitle_en?: string
          title_de?: string
          title_en?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      reward_requests: {
        Row: {
          created_at: string
          id: string
          resolved_at: string | null
          stamps_at_request: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          resolved_at?: string | null
          stamps_at_request?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          resolved_at?: string | null
          stamps_at_request?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          category: string
          created_at: string
          duration_min: number
          id: string
          is_from_price: boolean
          name: string
          name_en: string
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          duration_min?: number
          id?: string
          is_from_price?: boolean
          name: string
          name_en?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          duration_min?: number
          id?: string
          is_from_price?: boolean
          name?: string
          name_en?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      shop_hours: {
        Row: {
          close_time: string
          created_at: string
          id: string
          is_open: boolean
          open_time: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          close_time?: string
          created_at?: string
          id?: string
          is_open?: boolean
          open_time?: string
          updated_at?: string
          weekday: number
        }
        Update: {
          close_time?: string
          created_at?: string
          id?: string
          is_open?: boolean
          open_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_loyalty: {
        Row: {
          created_at: string
          free_cuts_earned: number
          id: string
          stamps: number
          total_points: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          free_cuts_earned?: number
          id?: string
          stamps?: number
          total_points?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          free_cuts_earned?: number
          id?: string
          stamps?: number
          total_points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      promo_codes_public: {
        Row: {
          active: boolean | null
          code: string | null
          current_uses: number | null
          description: string | null
          discount_type: string | null
          discount_value: number | null
          expires_at: string | null
          id: string | null
          max_uses: number | null
          min_order_amount: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          code?: string | null
          current_uses?: number | null
          description?: string | null
          discount_type?: string | null
          discount_value?: number | null
          expires_at?: string | null
          id?: string | null
          max_uses?: number | null
          min_order_amount?: number | null
        }
        Update: {
          active?: boolean | null
          code?: string | null
          current_uses?: number | null
          description?: string | null
          discount_type?: string | null
          discount_value?: number | null
          expires_at?: string | null
          id?: string | null
          max_uses?: number | null
          min_order_amount?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_adjust_loyalty: {
        Args: { _points: number; _stamps: number; _user_id: string }
        Returns: undefined
      }
      admin_remove_series: {
        Args: {
          _mode?: string
          _prev_rrule?: string
          _scope: string
          _source_id: string
        }
        Returns: string[]
      }
      admin_save_appointments: {
        Args: {
          _booking: Json
          _dates: string[]
          _recurrence?: Json
          _source_id?: string
        }
        Returns: number
      }
      admin_save_series: {
        Args: {
          _booking: Json
          _dates: string[]
          _prev_rrule?: string
          _rrule?: string
          _scope?: string
          _series_id?: string
          _source_id?: string
        }
        Returns: number
      }
      get_taken_slots: {
        Args: { _barbers: string[]; _from: string; _to: string }
        Returns: {
          barber_name: string
          booking_date: string
          booking_time: string
          is_start: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_master_admin: { Args: { _user_id: string }; Returns: boolean }
      service_extend_series: {
        Args: { _dates: string[]; _series_id: string }
        Returns: number
      }
      use_promo_code: { Args: { _code: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
