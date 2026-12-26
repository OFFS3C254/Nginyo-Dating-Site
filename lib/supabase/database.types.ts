
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "free_daily_likes": number,"id": boolean,"invite_code": string | null,"reminder_days_before_expiry": (number)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "free_daily_likes"?: number,"id"?: boolean,"invite_code"?: string | null,"reminder_days_before_expiry"?: (number)[],"updated_at"?: string
                  }
                  Update: {
                    "free_daily_likes"?: number,"id"?: boolean,"invite_code"?: string | null,"reminder_days_before_expiry"?: (number)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"created_at": string,"detail": NonNullable<Json>,"id": number,"reason": string | null,"staff_id": string | null,"staff_name": string,"target_id": string | null,"target_kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"reason"?: string | null,"staff_id"?: string | null,"staff_name": string,"target_id"?: string | null,"target_kind": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"reason"?: string | null,"staff_id"?: string | null,"staff_name"?: string,"target_id"?: string | null,"target_kind"?: string
                  }
                  Relationships: [
                    
                  ]
                },"banned_terms": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["banned_term_kind"],"term": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": Database["public"]['Enums']["banned_term_kind"],"term": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["banned_term_kind"],"term"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                },"discovery_filters": {
                  Row: {
                    "active_recently": boolean,"all_counties": boolean,"county_code": number | null,"looking_for": (Database["public"]['Enums']["looking_for"])[] | null,"max_age": number,"max_distance_km": number | null,"min_age": number,"updated_at": string,"user_id": string,"verified_only": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "active_recently"?: boolean,"all_counties"?: boolean,"county_code"?: number | null,"looking_for"?: (Database["public"]['Enums']["looking_for"])[] | null,"max_age"?: number,"max_distance_km"?: number | null,"min_age"?: number,"updated_at"?: string,"user_id": string,"verified_only"?: boolean
                  }
                  Update: {
                    "active_recently"?: boolean,"all_counties"?: boolean,"county_code"?: number | null,"looking_for"?: (Database["public"]['Enums']["looking_for"])[] | null,"max_age"?: number,"max_distance_km"?: number | null,"min_age"?: number,"updated_at"?: string,"user_id"?: string,"verified_only"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "discovery_filters_county_code_fkey"
      columns: ["county_code"]
isOneToOne: false
      referencedRelation: "counties"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "discovery_filters_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"likes": {
                  Row: {
                    "created_at": string,"from_id": string,"is_pass": boolean,"to_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_id": string,"is_pass"?: boolean,"to_id": string
                  }
                  Update: {
                    "created_at"?: string,"from_id"?: string,"is_pass"?: boolean,"to_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "likes_from_id_fkey"
      columns: ["from_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_to_id_fkey"
      columns: ["to_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "a_seen_at": string | null,"b_seen_at": string | null,"created_at": string,"id": string,"member_a": string,"member_b": string,"unmatched_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "a_seen_at"?: string | null,"b_seen_at"?: string | null,"created_at"?: string,"id"?: string,"member_a": string,"member_b": string,"unmatched_at"?: string | null
                  }
                  Update: {
                    "a_seen_at"?: string | null,"b_seen_at"?: string | null,"created_at"?: string,"id"?: string,"member_a"?: string,"member_b"?: string,"unmatched_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_member_a_fkey"
      columns: ["member_a"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_member_b_fkey"
      columns: ["member_b"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_holds": {
                  Row: {
                    "category": string,"created_at": string,"previous_status": Database["public"]['Enums']["member_status"],"until": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"previous_status": Database["public"]['Enums']["member_status"],"until"?: string | null,"user_id": string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"previous_status"?: Database["public"]['Enums']["member_status"],"until"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_holds_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_notices": {
                  Row: {
                    "about_name": string | null,"category": string | null,"created_at": string,"id": string,"kind": string,"seen_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about_name"?: string | null,"category"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"seen_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "about_name"?: string | null,"category"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"seen_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_notices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"message_flags": {
                  Row: {
                    "body": string,"closed_at": string | null,"created_at": string,"id": string,"kinds": (Database["public"]['Enums']["banned_term_kind"])[],"message_id": number | null,"sender_id": string | null,"sender_name": string,"sent_at": string,"status": Database["public"]['Enums']["case_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"closed_at"?: string | null,"created_at"?: string,"id"?: string,"kinds": (Database["public"]['Enums']["banned_term_kind"])[],"message_id"?: number | null,"sender_id"?: string | null,"sender_name": string,"sent_at": string,"status"?: Database["public"]['Enums']["case_status"]
                  }
                  Update: {
                    "body"?: string,"closed_at"?: string | null,"created_at"?: string,"id"?: string,"kinds"?: (Database["public"]['Enums']["banned_term_kind"])[],"message_id"?: number | null,"sender_id"?: string | null,"sender_name"?: string,"sent_at"?: string,"status"?: Database["public"]['Enums']["case_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_flags_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_flags_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"client_id": string,"id": number,"match_id": string,"read_at": string | null,"sender_id": string,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_id": string,"id"?: never,"match_id": string,"read_at"?: string | null,"sender_id": string,"sent_at"?: string
                  }
                  Update: {
                    "body"?: string,"client_id"?: string,"id"?: never,"match_id"?: string,"read_at"?: string | null,"sender_id"?: string,"sent_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"moderation_actions": {
                  Row: {
                    "action": string,"category": string | null,"created_at": string,"id": string,"member_id": string,"reason": string,"staff_id": string | null,"staff_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"category"?: string | null,"created_at"?: string,"id"?: string,"member_id": string,"reason": string,"staff_id"?: string | null,"staff_name": string
                  }
                  Update: {
                    "action"?: string,"category"?: string | null,"created_at"?: string,"id"?: string,"member_id"?: string,"reason"?: string,"staff_id"?: string | null,"staff_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderation_actions_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "moderation_actions_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["user_id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_kes": number,"checked_at": string | null,"created_at": string,"duration_days": number,"failure_reason": string | null,"id": string,"phone": string,"plan_id": string,"plan_name": string,"provider": string,"provider_reference": string | null,"receipt": string | null,"refund_receipt": string | null,"refunded_at": string | null,"settled_at": string | null,"status": Database["public"]['Enums']["payment_status"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_kes": number,"checked_at"?: string | null,"created_at"?: string,"duration_days": number,"failure_reason"?: string | null,"id"?: string,"phone": string,"plan_id": string,"plan_name": string,"provider": string,"provider_reference"?: string | null,"receipt"?: string | null,"refund_receipt"?: string | null,"refunded_at"?: string | null,"settled_at"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"user_id"?: string | null
                  }
                  Update: {
                    "amount_kes"?: number,"checked_at"?: string | null,"created_at"?: string,"duration_days"?: number,"failure_reason"?: string | null,"id"?: string,"phone"?: string,"plan_id"?: string,"plan_name"?: string,"provider"?: string,"provider_reference"?: string | null,"receipt"?: string | null,"refund_receipt"?: string | null,"refunded_at"?: string | null,"settled_at"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                },"premium_grants": {
                  Row: {
                    "created_at": string,"days": number,"id": string,"reason": string,"staff_name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days": number,"id"?: string,"reason": string,"staff_name": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"days"?: number,"id"?: string,"reason"?: string,"staff_name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "premium_grants_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                    "bio": string | null,"created_at": string,"deleted_at": string | null,"first_name": string,"gender": Database["public"]['Enums']["gender"],"gender_self_described": string | null,"hide_distance": boolean,"id": string,"is_verified": boolean,"last_active_at": string,"looking_for": (Database["public"]['Enums']["looking_for"])[],"onboarded_at": string | null,"show_me": (Database["public"]['Enums']["gender"])[],"status": Database["public"]['Enums']["member_status"],"town_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"first_name": string,"gender": Database["public"]['Enums']["gender"],"gender_self_described"?: string | null,"hide_distance"?: boolean,"id": string,"is_verified"?: boolean,"last_active_at"?: string,"looking_for": (Database["public"]['Enums']["looking_for"])[],"onboarded_at"?: string | null,"show_me": (Database["public"]['Enums']["gender"])[],"status"?: Database["public"]['Enums']["member_status"],"town_id": string,"updated_at"?: string
                  }
                  Update: {
                    "bio"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"first_name"?: string,"gender"?: Database["public"]['Enums']["gender"],"gender_self_described"?: string | null,"hide_distance"?: boolean,"id"?: string,"is_verified"?: boolean,"last_active_at"?: string,"looking_for"?: (Database["public"]['Enums']["looking_for"])[],"onboarded_at"?: string | null,"show_me"?: (Database["public"]['Enums']["gender"])[],"status"?: Database["public"]['Enums']["member_status"],"town_id"?: string,"updated_at"?: string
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
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"p256dh": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "closed_at": string | null,"created_at": string,"details": string | null,"evidence": NonNullable<Json>,"id": string,"reason": Database["public"]['Enums']["report_reason"],"reported_bio": string | null,"reported_id": string | null,"reported_name": string,"reporter_id": string | null,"status": Database["public"]['Enums']["case_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"created_at"?: string,"details"?: string | null,"evidence"?: NonNullable<Json>,"id"?: string,"reason": Database["public"]['Enums']["report_reason"],"reported_bio"?: string | null,"reported_id"?: string | null,"reported_name": string,"reporter_id"?: string | null,"status"?: Database["public"]['Enums']["case_status"]
                  }
                  Update: {
                    "closed_at"?: string | null,"created_at"?: string,"details"?: string | null,"evidence"?: NonNullable<Json>,"id"?: string,"reason"?: Database["public"]['Enums']["report_reason"],"reported_bio"?: string | null,"reported_id"?: string | null,"reported_name"?: string,"reporter_id"?: string | null,"status"?: Database["public"]['Enums']["case_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reported_id_fkey"
      columns: ["reported_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"signup_blocks": {
                  Row: {
                    "blocked_until": string,"created_at": string,"login_hash": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_until": string,"created_at"?: string,"login_hash": string,"reason"?: string
                  }
                  Update: {
                    "blocked_until"?: string,"created_at"?: string,"login_hash"?: string,"reason"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff": {
                  Row: {
                    "created_at": string,"name": string,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"name": string,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"name"?: string,"role"?: Database["public"]['Enums']["staff_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "ends_at": string,"grant_id": string | null,"id": string,"payment_id": string | null,"reminded_days": (number)[],"starts_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"grant_id"?: string | null,"id"?: string,"payment_id"?: string | null,"reminded_days"?: (number)[],"starts_at": string,"user_id": string
                  }
                  Update: {
                    "ends_at"?: string,"grant_id"?: string | null,"id"?: string,"payment_id"?: string | null,"reminded_days"?: (number)[],"starts_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_grant_id_fkey"
      columns: ["grant_id"]
isOneToOne: true
      referencedRelation: "premium_grants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: true
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                },"verifications": {
                  Row: {
                    "compared_photo_id": string | null,"completed_at": string | null,"created_at": string,"id": string,"images_deleted_at": string | null,"job_id": string,"pose": string | null,"provider": string,"reason": string | null,"status": Database["public"]['Enums']["verification_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "compared_photo_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"id"?: string,"images_deleted_at"?: string | null,"job_id": string,"pose"?: string | null,"provider": string,"reason"?: string | null,"status"?: Database["public"]['Enums']["verification_status"],"user_id": string
                  }
                  Update: {
                    "compared_photo_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"id"?: string,"images_deleted_at"?: string | null,"job_id"?: string,"pose"?: string | null,"provider"?: string,"reason"?: string | null,"status"?: Database["public"]['Enums']["verification_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verifications_compared_photo_id_fkey"
      columns: ["compared_photo_id"]
isOneToOne: false
      referencedRelation: "photos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "moderation_queue": {
                  Row: {
                    "created_at": string | null,"id": string | null,"kind": string | null,"member_id": string | null,"member_name": string | null,"reason": string | null,"urgent": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accounts_to_erase":
{ Args: { "p_limit": number }; Returns: {
              "keep_blocked": boolean,"user_id": string
            }[]
                           },
"add_photo":
{ Args: { "p_photo_id": string,"p_status": Database["public"]['Enums']["photo_status"],"p_user_id": string }; Returns: undefined
                           },
"age_from":
{ Args: { "p_date_of_birth": string }; Returns: number
                           },
"audit":
{ Args: { "p_action": string,"p_detail"?: Json,"p_kind": string,"p_reason"?: string,"p_staff": Omit<Database["public"]['Tables']["staff"]['Row'], Database["public"]['Tables']["staff"]['ComputedFields']>,"p_target": string }; Returns: undefined
                           },
"block_member":
{ Args: { "p_member_id": string,"p_user_id": string }; Returns: undefined
                           },
"block_underage_signup":
{ Args: { "p_date_of_birth": string,"p_login_hashes": (string)[],"p_user_id": string }; Returns: undefined
                           },
"blocked_between":
{ Args: { "p_a": string,"p_b": string }; Returns: boolean
                           },
"blocked_members":
{ Args: { "p_user_id": string }; Returns: {
              "blocked_at": string,"first_name": string,"member_id": string
            }[]
                           },
"chat_partner":
{ Args: { "p_match_id": string,"p_user_id": string }; Returns: string
                           },
"claim_expiry_reminders":
{ Args: { "p_limit": number }; Returns: {
              "ends_at": string,"previous_days": (number)[],"subscription_id": string,"user_id": string
            }[]
                           },
"claim_payment_check":
{ Args: { "p_payment_id": string,"p_seconds": number }; Returns: {
              "amount_kes": number,
"checked_at": string | null,
"created_at": string,
"duration_days": number,
"failure_reason": string | null,
"id": string,
"phone": string,
"plan_id": string,
"plan_name": string,
"provider": string,
"provider_reference": string | null,
"receipt": string | null,
"refund_receipt": string | null,
"refunded_at": string | null,
"settled_at": string | null,
"status": Database["public"]['Enums']["payment_status"],
"user_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: false
        isSetofReturn: true
      } },
"close_match":
{ Args: { "p_a": string,"p_b": string }; Returns: undefined
                           },
"delete_photo":
{ Args: { "p_photo_id": string,"p_user_id": string }; Returns: string
                           },
"discovery_deck":
{ Args: { "p_exclude"?: (string)[],"p_limit": number,"p_viewer_id": string }; Returns: {
              "age": number,"county": string,"distance_km": number,"first_name": string,"id": string,"is_verified": boolean,"photo_paths": (string)[],"town": string
            }[]
                           },
"email_for":
{ Args: { "p_email": string,"p_role": Database["public"]['Enums']["staff_role"] }; Returns: string
                           },
"finish_onboarding":
{ Args: { "p_rules_version": string,"p_user_id": string }; Returns: undefined
                           },
"give_up_on_payments":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"is_live_member":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"is_plain_name":
{ Args: { "max_length": number,"value": string }; Returns: boolean
                           },
"is_premium":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"lift_due_suspensions":
{ Args: { "p_user_id"?: string }; Returns: number
                           },
"likes_used_today":
{ Args: { "p_user_id": string }; Returns: number
                           },
"login_by_email":
{ Args: { "p_email": string }; Returns: string
                           },
"login_email":
{ Args: { "p_user_id": string }; Returns: string
                           },
"mark_chat_read":
{ Args: { "p_match_id": string,"p_user_id": string }; Returns: undefined
                           },
"mark_matches_seen":
{ Args: { "p_match_id"?: string,"p_user_id": string }; Returns: undefined
                           },
"mark_notices_seen":
{ Args: { "p_ids": (string)[],"p_user_id": string }; Returns: undefined
                           },
"member_chats":
{ Args: { "p_user_id": string }; Returns: {
              "first_name": string,"is_new": boolean,"is_verified": boolean,"last_at": string,"last_body": string,"last_is_mine": boolean,"match_id": string,"matched_at": string,"member_id": string,"photo_path": string,"unread": number
            }[]
                           },
"member_matches":
{ Args: { "p_user_id": string }; Returns: {
              "first_name": string,"is_new": boolean,"is_verified": boolean,"match_id": string,"matched_at": string,"member_id": string,"photo_path": string
            }[]
                           },
"member_profile":
{ Args: { "p_member_id": string,"p_viewer_id": string }; Returns: {
              "age": number,"bio": string,"county": string,"distance_km": number,"first_name": string,"gender": Database["public"]['Enums']["gender"],"gender_self_described": string,"id": string,"is_verified": boolean,"looking_for": (Database["public"]['Enums']["looking_for"])[],"photo_paths": (string)[],"town": string
            }[]
                           },
"move_photo_earlier":
{ Args: { "p_photo_id": string,"p_user_id": string }; Returns: undefined
                           },
"nairobi_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"notify_member":
{ Args: { "p_about"?: string,"p_category"?: string,"p_kind": string,"p_user_id": string }; Returns: undefined
                           },
"open_to_meet":
{ Args: { "p_member_id": string,"p_viewer_id": string }; Returns: boolean
                           },
"past_matches":
{ Args: { "p_user_id": string }; Returns: {
              "ended_at": string,"first_name": string,"member_id": string,"reported": boolean
            }[]
                           },
"people_who_like":
{ Args: { "p_limit": number,"p_user_id": string }; Returns: {
              "age": number,"first_name": string,"is_verified": boolean,"member_id": string,"photo_path": string,"town": string
            }[]
                           },
"purge_closed_cases":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"push_devices":
{ Args: { "p_user_id": string }; Returns: {
              "auth": string,"endpoint": string,"p256dh": string
            }[]
                           },
"record_verification_result":
{ Args: { "p_job_id": string,"p_provider": string,"p_reason": string,"p_status": Database["public"]['Enums']["verification_status"] }; Returns: boolean
                           },
"remind_premium_ending":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"report_member":
{ Args: { "p_block": boolean,"p_details": string,"p_member_id": string,"p_reason": Database["public"]['Enums']["report_reason"],"p_user_id": string }; Returns: string
                           },
"request_account_deletion":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"restore_account":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"save_basics":
{ Args: { "p_consent_version": string,"p_date_of_birth": string,"p_first_name": string,"p_gender": Database["public"]['Enums']["gender"],"p_gender_self_described": string,"p_invite_code"?: string,"p_looking_for": (Database["public"]['Enums']["looking_for"])[],"p_show_me": (Database["public"]['Enums']["gender"])[],"p_town_id": string,"p_user_id": string }; Returns: undefined
                           },
"save_filters":
{ Args: { "p_active_recently"?: boolean,"p_all_counties": boolean,"p_county_code": number,"p_looking_for"?: (Database["public"]['Enums']["looking_for"])[],"p_max_age": number,"p_max_distance_km"?: number,"p_min_age": number,"p_show_me": (Database["public"]['Enums']["gender"])[],"p_user_id": string,"p_verified_only": boolean }; Returns: undefined
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string,"p_user_id": string }; Returns: undefined
                           },
"selfies_to_delete":
{ Args: { "p_limit": number }; Returns: {
              "id": string,"job_id": string,"user_id": string
            }[]
                           },
"send_like":
{ Args: { "p_from_id": string,"p_to_id": string }; Returns: string
                           },
"send_message":
{ Args: { "p_body": string,"p_client_id": string,"p_match_id": string,"p_sender_id": string }; Returns: {
              "body": string,
"client_id": string,
"id": number,
"match_id": string,
"read_at": string | null,
"sender_id": string,
"sent_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"send_pass":
{ Args: { "p_from_id": string,"p_to_id": string }; Returns: undefined
                           },
"set_hide_distance":
{ Args: { "p_hide": boolean,"p_user_id": string }; Returns: undefined
                           },
"set_paused":
{ Args: { "p_paused": boolean,"p_user_id": string }; Returns: undefined
                           },
"settle_payment":
{ Args: { "p_paid": boolean,"p_payment_id": string,"p_reason"?: string,"p_receipt"?: string }; Returns: boolean
                           },
"shows_gender":
{ Args: { "p_gender": Database["public"]['Enums']["gender"],"p_show_me": (Database["public"]['Enums']["gender"])[] }; Returns: boolean
                           },
"signal_member":
{ Args: { "p_event": string,"p_match_id": string,"p_user_id": string }; Returns: undefined
                           },
"staff_check":
{ Args: { "p_admin"?: boolean,"p_staff_id": string }; Returns: {
              "created_at": string,
"name": string,
"role": Database["public"]['Enums']["staff_role"],
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "staff"
        isOneToOne: true
        isSetofReturn: false
      } },
"staff_decide_case":
{ Args: { "p_action": string,"p_case_id": string,"p_category": string,"p_kind": string,"p_reason": string,"p_staff_id": string }; Returns: undefined
                           },
"staff_decide_photo":
{ Args: { "p_approve": boolean,"p_photo_id": string,"p_reason": string,"p_staff_id": string }; Returns: string
                           },
"staff_decide_selfie":
{ Args: { "p_pass": boolean,"p_reason": string,"p_staff_id": string,"p_verification_id": string }; Returns: undefined
                           },
"staff_find_members":
{ Args: { "p_email": string,"p_id": string,"p_name": string,"p_staff_id": string }; Returns: {
              "deleted": boolean,"email": string,"first_name": string,"id": string,"is_verified": boolean,"joined_at": string,"status": Database["public"]['Enums']["member_status"],"town": string
            }[]
                           },
"staff_grant_premium":
{ Args: { "p_days": number,"p_member_id": string,"p_reason": string,"p_staff_id": string }; Returns: undefined
                           },
"staff_log_code_reset":
{ Args: { "p_staff_id": string,"p_user_id": string }; Returns: undefined
                           },
"staff_log_payment_check":
{ Args: { "p_payment_id": string,"p_staff_id": string }; Returns: undefined
                           },
"staff_match_payment":
{ Args: { "p_payment_id": string,"p_reason": string,"p_receipt": string,"p_staff_id": string }; Returns: boolean
                           },
"staff_member_record":
{ Args: { "p_member_id": string,"p_staff_id": string }; Returns: Json
                           },
"staff_moderate":
{ Args: { "p_action": string,"p_category": string,"p_member_id": string,"p_reason": string,"p_staff_id": string }; Returns: undefined
                           },
"staff_overview":
{ Args: { "p_staff_id": string }; Returns: Json
                           },
"staff_refund":
{ Args: { "p_payment_id": string,"p_reason": string,"p_refund_receipt": string,"p_staff_id": string }; Returns: undefined
                           },
"staff_remove_bio":
{ Args: { "p_member_id": string,"p_reason": string,"p_staff_id": string }; Returns: undefined
                           },
"staff_save_plan":
{ Args: { "p_active": boolean,"p_days": number,"p_name": string,"p_plan_id": string,"p_price": number,"p_sort": number,"p_staff_id": string }; Returns: undefined
                           },
"staff_save_settings":
{ Args: { "p_free_daily_likes": number,"p_invite_code": string,"p_reminder_days": (number)[],"p_staff_id": string }; Returns: undefined
                           },
"staff_save_team":
{ Args: { "p_name": string,"p_role": Database["public"]['Enums']["staff_role"],"p_staff_id": string,"p_user_id": string }; Returns: undefined
                           },
"staff_save_term":
{ Args: { "p_active": boolean,"p_kind": Database["public"]['Enums']["banned_term_kind"],"p_staff_id": string,"p_term": string }; Returns: undefined
                           },
"start_payment":
{ Args: { "p_phone": string,"p_plan_id": string,"p_provider": string,"p_shown_price": number,"p_user_id": string }; Returns: string
                           },
"start_staff_check":
{ Args: { "p_consent_version": string,"p_job_id": string,"p_photo_id": string,"p_pose": string,"p_user_id": string }; Returns: string
                           },
"start_verification":
{ Args: { "p_consent_version": string,"p_job_id": string,"p_photo_id": string,"p_provider": string,"p_user_id": string }; Returns: string
                           },
"text_rule_break":
{ Args: { "p_text": string }; Returns: Database["public"]['Enums']["banned_term_kind"]
                           },
"text_rule_breaks":
{ Args: { "p_text": string }; Returns: (Database["public"]['Enums']["banned_term_kind"])[]
                           },
"touch_member":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"unblock_member":
{ Args: { "p_member_id": string,"p_user_id": string }; Returns: undefined
                           },
"undo_pass":
{ Args: { "p_member_id": string,"p_user_id": string }; Returns: boolean
                           },
"unmatch":
{ Args: { "p_match_id": string,"p_user_id": string }; Returns: undefined
                           },
"unused_logins":
{ Args: { "p_limit": number }; Returns: {
              "user_id": string
            }[]
                           },
"update_profile":
{ Args: { "p_bio": string,"p_first_name": string,"p_gender": Database["public"]['Enums']["gender"],"p_gender_self_described": string,"p_looking_for": (Database["public"]['Enums']["looking_for"])[],"p_show_me": (Database["public"]['Enums']["gender"])[],"p_town_id": string,"p_user_id": string }; Returns: undefined
                           },
"verification_blocker":
{ Args: { "p_user_id": string }; Returns: string
                           },
"waiting_likes":
{ Args: { "p_user_id": string }; Returns: {
              "from_id": string,"liked_at": string
            }[]
                           },
"waiting_likes_count":
{ Args: { "p_user_id": string }; Returns: number
                           }
          }
          Enums: {
            "banned_term_kind": "contact"|"money"|"sale","case_status": "open"|"closed","consent_kind": "sensitive_data"|"community_rules"|"biometric","gender": "woman"|"man"|"trans_woman"|"trans_man"|"non_binary"|"self_described","looking_for": "relationship"|"casual_dating"|"friendship","member_status": "onboarding"|"active"|"paused"|"suspended"|"banned","payment_status": "pending"|"paid"|"failed"|"unconfirmed","photo_status": "pending"|"approved"|"rejected","report_reason": "under_18"|"selling"|"scam"|"threats"|"harassment"|"explicit"|"other","staff_role": "owner"|"admin"|"moderator","verification_status": "submitted"|"passed"|"review"|"refused"|"error"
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
            "banned_term_kind": ["contact", "money", "sale"],"case_status": ["open", "closed"],"consent_kind": ["sensitive_data", "community_rules", "biometric"],"gender": ["woman", "man", "trans_woman", "trans_man", "non_binary", "self_described"],"looking_for": ["relationship", "casual_dating", "friendship"],"member_status": ["onboarding", "active", "paused", "suspended", "banned"],"payment_status": ["pending", "paid", "failed", "unconfirmed"],"photo_status": ["pending", "approved", "rejected"],"report_reason": ["under_18", "selling", "scam", "threats", "harassment", "explicit", "other"],"staff_role": ["owner", "admin", "moderator"],"verification_status": ["submitted", "passed", "review", "refused", "error"]
          }
        }
} as const
