/**
 * 歌词数据库操作
 */

import { createServerClient } from '@/lib/supabase/server'
import type { LyricData } from '@/lib/api/netease'

export interface LyricCache {
  id: string
  song_id: number
  song_name: string
  artist: string
  lyric: string
  tlyric: string | null
  klyric: string | null
  audio_url: string | null
  audio_storage_path: string | null
  created_at: string
  updated_at: string
}

/**
 * 从缓存中获取歌词
 */
export async function getLyricFromCache(songId: number): Promise<LyricData | null> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      return null
    }
    
    const { data, error } = await supabase
      .from('lyrics_cache')
      .select('*')
      .eq('song_id', songId)
      .single()

    if (error || !data) {
      return null
    }

    return {
      song: {
        id: data.song_id,
        name: data.song_name,
        artist: data.artist,
        audioUrl: data.audio_url || undefined,
      },
      lyric: data.lyric || '',
      tlyric: data.tlyric || undefined,
      klyric: data.klyric || undefined,
      audioUrl: data.audio_url || undefined,
    }
  } catch (error) {
    console.error('从缓存获取歌词失败:', error)
    return null
  }
}

/**
 * 保存歌词到缓存
 */
export async function saveLyricToCache(lyricData: LyricData): Promise<boolean> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      return false
    }
    
    const { error } = await supabase
      .from('lyrics_cache')
      .upsert({
        song_id: lyricData.song.id,
        song_name: lyricData.song.name,
        artist: lyricData.song.artist,
        lyric: lyricData.lyric || '',
        tlyric: lyricData.tlyric || null,
        klyric: lyricData.klyric || null,
        audio_url: lyricData.audioUrl || null,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'song_id',
      })

    if (error) {
      console.error('保存歌词到缓存失败:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('保存歌词到缓存失败:', error)
    return false
  }
}

/**
 * 更新音频URL
 */
export async function updateAudioUrl(
  songId: number,
  audioUrl: string,
  storagePath?: string
): Promise<boolean> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      return false
    }
    
    const { error } = await supabase
      .from('lyrics_cache')
      .update({
        audio_url: audioUrl,
        audio_storage_path: storagePath || null,
        updated_at: new Date().toISOString(),
      })
      .eq('song_id', songId)

    if (error) {
      console.error('更新音频URL失败:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('更新音频URL失败:', error)
    return false
  }
}

/**
 * 根据歌曲名称从缓存中搜索
 */
export async function searchLyricFromCache(
  songName: string,
  artistName?: string
): Promise<LyricData | null> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      return null
    }
    
    let query = supabase
      .from('lyrics_cache')
      .select('*')
      .ilike('song_name', `%${songName}%`)

    if (artistName) {
      query = query.ilike('artist', `%${artistName}%`)
    }

    const { data, error } = await query.limit(1).single()

    if (error || !data) {
      return null
    }

    return {
      song: {
        id: data.song_id,
        name: data.song_name,
        artist: data.artist,
        audioUrl: data.audio_url || undefined,
      },
      lyric: data.lyric || '',
      tlyric: data.tlyric || undefined,
      klyric: data.klyric || undefined,
      audioUrl: data.audio_url || undefined,
    }
  } catch (error) {
    console.error('从缓存搜索歌词失败:', error)
    return null
  }
}
