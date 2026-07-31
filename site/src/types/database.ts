export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_activity_log: {
        Row: {
          action: Database["public"]["Enums"]["admin_activity_action"]
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: Json
        }
        Insert: {
          action: Database["public"]["Enums"]["admin_activity_action"]
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: Json
        }
        Update: {
          action?: Database["public"]["Enums"]["admin_activity_action"]
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: Json
        }
        Relationships: [
          {
            foreignKeyName: "admin_activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          listing_type: Database["public"]["Enums"]["listing_type"]
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          listing_type: Database["public"]["Enums"]["listing_type"]
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          listing_type?: Database["public"]["Enums"]["listing_type"]
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      contact_settings: {
        Row: {
          singleton: boolean
          updated_at: string
          updated_by: string | null
          whatsapp_digits: string
        }
        Insert: {
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
          whatsapp_digits: string
        }
        Update: {
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
          whatsapp_digits?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      home_hero_slots: {
        Row: {
          body: string | null
          created_at: string
          cta_enabled: boolean
          cta_kind: "url" | "company_whatsapp" | null
          cta_label: string | null
          cta_url: string | null
          eyebrow: string | null
          highlight_alt_text: string | null
          highlight_storage_path: string | null
          is_active: boolean
          layout: "left_content" | "right_content" | "center_content"
          price_label: string | null
          slot: number
          starts_at: string | null
          ends_at: string | null
          title: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          cta_enabled?: boolean
          cta_kind?: "url" | "company_whatsapp" | null
          cta_label?: string | null
          cta_url?: string | null
          eyebrow?: string | null
          highlight_alt_text?: string | null
          highlight_storage_path?: string | null
          is_active?: boolean
          layout?: "left_content" | "right_content" | "center_content"
          price_label?: string | null
          slot: number
          starts_at?: string | null
          ends_at?: string | null
          title?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          cta_enabled?: boolean
          cta_kind?: "url" | "company_whatsapp" | null
          cta_label?: string | null
          cta_url?: string | null
          eyebrow?: string | null
          highlight_alt_text?: string | null
          highlight_storage_path?: string | null
          is_active?: boolean
          layout?: "left_content" | "right_content" | "center_content"
          price_label?: string | null
          slot?: number
          starts_at?: string | null
          ends_at?: string | null
          title?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "home_hero_slots_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_photos: {
        Row: {
          alt_text: string
          created_at: string
          id: string
          is_cover: boolean
          listing_id: string
          position: number
          storage_path: string
        }
        Insert: {
          alt_text?: string
          created_at?: string
          id?: string
          is_cover?: boolean
          listing_id: string
          position?: number
          storage_path: string
        }
        Update: {
          alt_text?: string
          created_at?: string
          id?: string
          is_cover?: boolean
          listing_id?: string
          position?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_photos_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          category_id: string | null
          city: string
          commercial_status: Database["public"]["Enums"]["commercial_status"]
          contact_override_whatsapp_digits: string | null
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_featured: boolean
          is_price_on_request: boolean
          listing_type: Database["public"]["Enums"]["listing_type"]
          price_cents: number | null
          discount_cents: number
          publication_status: Database["public"]["Enums"]["publication_status"]
          published_at: string | null
          published_by: string | null
          slug: string
          state: string
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          category_id?: string | null
          city?: string
          commercial_status?: Database["public"]["Enums"]["commercial_status"]
          contact_override_whatsapp_digits?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_featured?: boolean
          is_price_on_request?: boolean
          listing_type: Database["public"]["Enums"]["listing_type"]
          price_cents?: number | null
          discount_cents?: number
          publication_status?: Database["public"]["Enums"]["publication_status"]
          published_at?: string | null
          published_by?: string | null
          slug: string
          state?: string
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          category_id?: string | null
          city?: string
          commercial_status?: Database["public"]["Enums"]["commercial_status"]
          contact_override_whatsapp_digits?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_featured?: boolean
          is_price_on_request?: boolean
          listing_type?: Database["public"]["Enums"]["listing_type"]
          price_cents?: number | null
          discount_cents?: number
          publication_status?: Database["public"]["Enums"]["publication_status"]
          published_at?: string | null
          published_by?: string | null
          slug?: string
          state?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "listings_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      machine_details: {
        Row: {
          brand_id: string
          condition: Database["public"]["Enums"]["machine_condition"]
          extra_specs: Json
          listing_id: string
          model: string
          power_hp: number | null
          traction: Database["public"]["Enums"]["machine_traction"]
          usage_hours: number | null
          year: number
        }
        Insert: {
          brand_id: string
          condition?: Database["public"]["Enums"]["machine_condition"]
          extra_specs?: Json
          listing_id: string
          model?: string
          power_hp?: number | null
          traction?: Database["public"]["Enums"]["machine_traction"]
          usage_hours?: number | null
          year: number
        }
        Update: {
          brand_id?: string
          condition?: Database["public"]["Enums"]["machine_condition"]
          extra_specs?: Json
          listing_id?: string
          model?: string
          power_hp?: number | null
          traction?: Database["public"]["Enums"]["machine_traction"]
          usage_hours?: number | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "machine_details_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "machine_details_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      rural_property_details: {
        Row: {
          area_hectares: number
          distance_to_city_km: number | null
          extra_features: Json
          has_energy: boolean
          has_water: boolean
          improvements: string
          listing_id: string
          property_type: Database["public"]["Enums"]["rural_property_type"]
          region_label: string | null
        }
        Insert: {
          area_hectares: number
          distance_to_city_km?: number | null
          extra_features?: Json
          has_energy?: boolean
          has_water?: boolean
          improvements?: string
          listing_id: string
          property_type?: Database["public"]["Enums"]["rural_property_type"]
          region_label?: string | null
        }
        Update: {
          area_hectares?: number
          distance_to_city_km?: number | null
          extra_features?: Json
          has_energy?: boolean
          has_water?: boolean
          improvements?: string
          listing_id?: string
          property_type?: Database["public"]["Enums"]["rural_property_type"]
          region_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rural_property_details_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      append_listing_photo: {
        Args: {
          p_alt_text?: string
          p_listing_id: string
          p_photo_id: string
          p_storage_path: string
        }
        Returns: {
          alt_text: string
          is_cover: boolean
          ok: boolean
          photo_id: string
          photo_position: number
          reason: string
        }[]
      }
      can_manage_catalog: { Args: never; Returns: boolean }
      can_manage_users: { Args: never; Returns: boolean }
      admin_set_profile_role: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: Json
      }
      finalize_listing_photo_delete: {
        Args: { p_listing_id: string; p_photo_id: string }
        Returns: {
          already_deleted: boolean
          cover_photo_id: string
          ok: boolean
          reason: string
          remaining_count: number
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      is_editor: { Args: never; Returns: boolean }
      is_published_listing: { Args: { p_listing_id: string }; Returns: boolean }
      listing_has_valid_photo: {
        Args: { p_listing_id: string }
        Returns: boolean
      }
      listing_images_object_listing_id: {
        Args: { p_object_name: string }
        Returns: string
      }
      delete_listing: {
        Args: { p_expected_version: number; p_listing_id: string }
        Returns: {
          ok: boolean
          reason: string
          storage_paths: string[]
        }[]
      }
      listing_media_state: {
        Args: { p_listing_id: string }
        Returns: {
          cover_count: number
          cover_photo_id: string
          has_contiguous_positions: boolean
          has_valid_paths: boolean
          is_valid_for_publication: boolean
          photo_count: number
        }[]
      }
      listing_photo_max_count: { Args: never; Returns: number }
      listing_photo_storage_path_is_valid: {
        Args: { p_listing_id: string; p_storage_path: string }
        Returns: boolean
      }
      listing_publish_validation_errors: {
        Args: { p_listing_id: string }
        Returns: string[]
      }
      prepare_listing_photo_delete: {
        Args: { p_listing_id: string; p_photo_id: string }
        Returns: {
          already_deleted: boolean
          ok: boolean
          reason: string
          remaining_count: number
          storage_path: string
          was_cover: boolean
        }[]
      }
      publish_listing: {
        Args: { p_expected_version: number; p_listing_id: string }
        Returns: {
          cover_photo_id: string
          ok: boolean
          photo_count: number
          reason: string
          version: number
        }[]
      }
      record_admin_activity: {
        Args: {
          p_action: Database["public"]["Enums"]["admin_activity_action"]
          p_entity_id?: string
          p_entity_type: string
          p_metadata?: Json
        }
        Returns: number
      }
      reorder_listing_photos: {
        Args: { p_listing_id: string; p_photo_ids: string[] }
        Returns: {
          ok: boolean
          reason: string
        }[]
      }
      save_machine_listing_draft: {
        Args: {
          p_brand_id?: string
          p_category_id: string
          p_city: string
          p_condition?: string
          p_contact_override_whatsapp_digits: string
          p_description: string
          p_expected_version: number
          p_is_price_on_request: boolean
          p_listing_id: string
          p_model?: string
          p_power_hp?: number
          p_price_cents: number
          p_save_detail: boolean
          p_state: string
          p_title: string
          p_traction?: string
          p_usage_hours?: number
          p_year?: number
        }
        Returns: {
          listing: Json
          ok: boolean
          reason: string
          version: number
        }[]
      }
      save_rural_listing_draft: {
        Args: {
          p_area_hectares?: number
          p_category_id: string
          p_city: string
          p_contact_override_whatsapp_digits: string
          p_description: string
          p_distance_to_city_km?: number
          p_expected_version: number
          p_has_energy?: boolean
          p_has_water?: boolean
          p_improvements?: string
          p_is_price_on_request: boolean
          p_listing_id: string
          p_price_cents: number
          p_property_type?: string
          p_region_label?: string
          p_save_detail: boolean
          p_state: string
          p_title: string
        }
        Returns: {
          listing: Json
          ok: boolean
          reason: string
          version: number
        }[]
      }
      set_listing_photo_cover: {
        Args: { p_listing_id: string; p_photo_id: string }
        Returns: {
          ok: boolean
          photo_id: string
          reason: string
        }[]
      }
    }
    Enums: {
      admin_activity_action:
        | "listing_created"
        | "listing_updated"
        | "listing_published"
        | "listing_archived"
        | "listing_restored"
        | "listing_duplicated"
        | "listing_commercial_status_changed"
        | "hero_slot_updated"
        | "contact_settings_updated"
        | "listing_unpublished"
        | "listing_photo_uploaded"
        | "listing_photo_cover_changed"
        | "listing_photos_reordered"
        | "listing_photo_deleted"
        | "listing_photo_delete_partial"
        | "listing_photos_reconciled"
        | "listing_deleted"
      commercial_status: "available" | "reserved" | "sold"
      listing_type: "machine" | "rural_property"
      machine_condition: "used" | "refurbished" | "like_new"
      machine_traction: "4x2" | "4x4" | "unknown"
      publication_status: "draft" | "published" | "archived"
      rural_property_type: "farm" | "homestead" | "smallholding" | "other"
      user_role: "user" | "admin" | "editor"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      admin_activity_action: [
        "listing_created",
        "listing_updated",
        "listing_published",
        "listing_archived",
        "listing_restored",
        "listing_duplicated",
        "listing_commercial_status_changed",
        "hero_slot_updated",
        "contact_settings_updated",
        "listing_unpublished",
        "listing_photo_uploaded",
        "listing_photo_cover_changed",
        "listing_photos_reordered",
        "listing_photo_deleted",
        "listing_photo_delete_partial",
        "listing_photos_reconciled",
        "listing_deleted",
      ],
      commercial_status: ["available", "reserved", "sold"],
      listing_type: ["machine", "rural_property"],
      machine_condition: ["used", "refurbished", "like_new"],
      machine_traction: ["4x2", "4x4", "unknown"],
      publication_status: ["draft", "published", "archived"],
      rural_property_type: ["farm", "homestead", "smallholding", "other"],
      user_role: ["user", "admin", "editor"],
    },
  },
} as const

// Application-facing aliases retained alongside Supabase's generated schema.
export type CommercialStatus = Database["public"]["Enums"]["commercial_status"]
export type ListingType = Database["public"]["Enums"]["listing_type"]
export type PublicationStatus = Database["public"]["Enums"]["publication_status"]
export type RuralPropertyType = Database["public"]["Enums"]["rural_property_type"]
