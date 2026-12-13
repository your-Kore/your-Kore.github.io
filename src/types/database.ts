export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type ProfileVisibility = 'public' | 'private'

export interface ProfileRow {
  id: string
  username: string
  display_name: string
  bio: string
  avatar_path: string | null
  visibility: ProfileVisibility
  created_at: string
  updated_at: string
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow
        Insert: {
          id: string
          username: string
          display_name: string
          bio?: string
          avatar_path?: string | null
          visibility?: ProfileVisibility
        }
        Update: Partial<Pick<ProfileRow, 'username' | 'display_name' | 'bio' | 'avatar_path' | 'visibility'>>
        Relationships: []
      }
      user_roles: {
        Row: { user_id: string; role: 'member' | 'moderator' | 'admin'; created_at: string }
        Insert: { user_id: string; role?: 'member' | 'moderator' | 'admin' }
        Update: never
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      is_kore_moderator: { Args: Record<string, never>; Returns: boolean }
    }
    Enums: { profile_visibility: ProfileVisibility }
    CompositeTypes: Record<string, never>
  }
}
