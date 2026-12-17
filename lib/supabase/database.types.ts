
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "free_daily_likes": number,"id": boolean,"reminder_days_before_expiry": (number)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "free_daily_likes"?: number,"id"?: boolean,"reminder_days_before_expiry"?: (number)[],"updated_at"?: string
                  }
                  Update: {
                    "free_daily_likes"?: number,"id"?: boolean,"reminder_days_before_expiry"?: (number)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"consents": {
                  Row: {
                    "accepted_at": string,"id": string,"kind": Database["public"]['Enums']["consent_kind"],"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["consent_kind"],"user_id": string,"version": string
                  }
                  Update: {
                    "accepted_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["consent_kind"],"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"counties": {
                  Row: {
                    "code": number,"is_open": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": number,"is_open"?: boolean,"name": string
                  }
                  Update: {
                    "code"?: number,"is_open"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"photos": {
                  Row: {
                    "created_at": string,"id": string,"position": number,"status": Database["public"]['Enums']["photo_status"],"storage_path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"position": number,"status"?: Database["public"]['Enums']["photo_status"],"storage_path": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"position"?: number,"status"?: Database["public"]['Enums']["photo_status"],"storage_path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "photos_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "created_at": string,"duration_days": number,"id": string,"is_active": boolean,"name": string,"price_kes": number,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_days": number,"id"?: string,"is_active"?: boolean,"name": string,"price_kes": number,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"duration_days"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"price_kes"?: number,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profile_private": {
                  Row: {
                    "created_at": string,"date_of_birth": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_of_birth": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"date_of_birth"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_private_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"first_name": string,"gender": Database["public"]['Enums']["gender"],"gender_self_described": string | null,"id": string,"is_verified": boolean,"looking_for": (Database["public"]['Enums']["looking_for"])[],"onboarded_at": string | null,"show_me": (Database["public"]['Enums']["gender"])[],"status": Database["public"]['Enums']["member_status"],"town_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"first_name": string,"gender": Database["public"]['Enums']["gender"],"gender_self_described"?: string | null,"id": string,"is_verified"?: boolean,"looking_for": (Database["public"]['Enums']["looking_for"])[],"onboarded_at"?: string | null,"show_me": (Database["public"]['Enums']["gender"])[],"status"?: Database["public"]['Enums']["member_status"],"town_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"first_name"?: string,"gender"?: Database["public"]['Enums']["gender"],"gender_self_described"?: string | null,"id"?: string,"is_verified"?: boolean,"looking_for"?: (Database["public"]['Enums']["looking_for"])[],"onboarded_at"?: string | null,"show_me"?: (Database["public"]['Enums']["gender"])[],"status"?: Database["public"]['Enums']["member_status"],"town_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_town_id_fkey"
      columns: ["town_id"]
isOneToOne: false
      referencedRelation: "towns"
      referencedColumns: ["id"]
    }
                  ]
                },"signup_blocks": {
                  Row: {
                    "blocked_until": string,"created_at": string,"phone_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_until": string,"created_at"?: string,"phone_hash": string
                  }
                  Update: {
                    "blocked_until"?: string,"created_at"?: string,"phone_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"towns": {
                  Row: {
                    "county_code": number,"id": string,"location": unknown,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "county_code": number,"id"?: string,"location": unknown,"name": string
                  }
                  Update: {
                    "county_code"?: number,"id"?: string,"location"?: unknown,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "towns_county_code_fkey"
      columns: ["county_code"]
isOneToOne: false
      referencedRelation: "counties"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_photo":
{ Args: { "p_photo_id": string,"p_status": Database["public"]['Enums']["photo_status"],"p_user_id": string }; Returns: undefined
                           },
"block_underage_signup":
{ Args: { "p_date_of_birth": string,"p_phone_hash": string,"p_user_id": string }; Returns: undefined
                           },
"delete_photo":
{ Args: { "p_photo_id": string,"p_user_id": string }; Returns: string
                           },
"finish_onboarding":
{ Args: { "p_rules_version": string,"p_user_id": string }; Returns: undefined
                           },
"is_plain_name":
{ Args: { "max_length": number,"value": string }; Returns: boolean
                           },
"move_photo_earlier":
{ Args: { "p_photo_id": string,"p_user_id": string }; Returns: undefined
                           },
"nairobi_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"save_basics":
{ Args: { "p_consent_version": string,"p_date_of_birth": string,"p_first_name": string,"p_gender": Database["public"]['Enums']["gender"],"p_gender_self_described": string,"p_looking_for": (Database["public"]['Enums']["looking_for"])[],"p_show_me": (Database["public"]['Enums']["gender"])[],"p_town_id": string,"p_user_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "consent_kind": "sensitive_data"|"community_rules","gender": "woman"|"man"|"trans_woman"|"trans_man"|"non_binary"|"self_described","looking_for": "relationship"|"casual_dating"|"friendship","member_status": "onboarding"|"active"|"paused"|"suspended"|"banned","photo_status": "pending"|"approved"|"rejected"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "consent_kind": ["sensitive_data", "community_rules"],"gender": ["woman", "man", "trans_woman", "trans_man", "non_binary", "self_described"],"looking_for": ["relationship", "casual_dating", "friendship"],"member_status": ["onboarding", "active", "paused", "suspended", "banned"],"photo_status": ["pending", "approved", "rejected"]
          }
        }
} as const
