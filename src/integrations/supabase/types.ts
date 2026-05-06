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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      brand_presets: {
        Row: {
          created_at: string
          description: string | null
          example_phrases: string[] | null
          id: string
          is_default: boolean
          name: string
          role_guidance: string | null
          team_id: string
          things_to_avoid: string | null
          tone_guidance: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          example_phrases?: string[] | null
          id?: string
          is_default?: boolean
          name: string
          role_guidance?: string | null
          team_id: string
          things_to_avoid?: string | null
          tone_guidance?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          example_phrases?: string[] | null
          id?: string
          is_default?: boolean
          name?: string
          role_guidance?: string | null
          team_id?: string
          things_to_avoid?: string | null
          tone_guidance?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_presets_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      glossary: {
        Row: {
          created_at: string
          english_translation: string
          id: string
          khmer_term: string
          never_translate: boolean
          team_id: string
        }
        Insert: {
          created_at?: string
          english_translation: string
          id?: string
          khmer_term: string
          never_translate?: boolean
          team_id: string
        }
        Update: {
          created_at?: string
          english_translation?: string
          id?: string
          khmer_term?: string
          never_translate?: boolean
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "glossary_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          current_team_id: string | null
          full_name: string | null
          id: string
          ui_language: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          current_team_id?: string | null
          full_name?: string | null
          id?: string
          ui_language?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          current_team_id?: string | null
          full_name?: string | null
          id?: string
          ui_language?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_current_team_id_fkey"
            columns: ["current_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      prompts: {
        Row: {
          created_at: string
          created_by: string
          fields_json: Json
          id: string
          is_template: boolean
          last_used_at: string | null
          mode: string
          output_string: string
          tags: string[] | null
          team_id: string
          title: string | null
          usage_count: number
        }
        Insert: {
          created_at?: string
          created_by: string
          fields_json?: Json
          id?: string
          is_template?: boolean
          last_used_at?: string | null
          mode: string
          output_string?: string
          tags?: string[] | null
          team_id: string
          title?: string | null
          usage_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          fields_json?: Json
          id?: string
          is_template?: boolean
          last_used_at?: string | null
          mode?: string
          output_string?: string
          tags?: string[] | null
          team_id?: string
          title?: string | null
          usage_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "prompts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      runs: {
        Row: {
          created_at: string
          id: string
          latency_ms: number | null
          mode: string
          model: string
          model_used: string
          prompt_id: string | null
          prompt_string: string
          rating: string | null
          response_text: string | null
          team_id: string | null
          token_estimate: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          latency_ms?: number | null
          mode?: string
          model?: string
          model_used?: string
          prompt_id?: string | null
          prompt_string?: string
          rating?: string | null
          response_text?: string | null
          team_id?: string | null
          token_estimate?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          latency_ms?: number | null
          mode?: string
          model?: string
          model_used?: string
          prompt_id?: string | null
          prompt_string?: string
          rating?: string | null
          response_text?: string | null
          team_id?: string | null
          token_estimate?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "runs_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      team_invites: {
        Row: {
          code: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          redeemed_at: string | null
          redeemed_by: string | null
          role_to_assign: string
          team_id: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          role_to_assign?: string
          team_id: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          role_to_assign?: string
          team_id?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          role: string
          team_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      templates: {
        Row: {
          created_at: string
          description: string | null
          fields_json: Json
          id: string
          is_official: boolean
          last_used_at: string | null
          mode: string
          tags: string[] | null
          title: string
          usage_count: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          fields_json?: Json
          id?: string
          is_official?: boolean
          last_used_at?: string | null
          mode: string
          tags?: string[] | null
          title: string
          usage_count?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          fields_json?: Json
          id?: string
          is_official?: boolean
          last_used_at?: string | null
          mode?: string
          tags?: string[] | null
          title?: string
          usage_count?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_team_role: {
        Args: { _team_id: string; _user_id: string }
        Returns: string
      }
      is_team_member: {
        Args: { _team_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
