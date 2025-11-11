/**
 * Supabase 数据库类型定义
 */

export interface Database {
  public: {
    Tables: {
      lyrics_cache: {
        Row: {
          id: string
          song_id: number
          song_name: string
          artist: string
          lyric: string | null
          tlyric: string | null
          klyric: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          song_id: number
          song_name: string
          artist: string
          lyric?: string | null
          tlyric?: string | null
          klyric?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          song_id?: number
          song_name?: string
          artist?: string
          lyric?: string | null
          tlyric?: string | null
          klyric?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
  }
}

