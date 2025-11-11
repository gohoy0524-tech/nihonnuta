/**
 * 网易云音乐API客户端
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

export interface Song {
  id: number
  name: string
  artist: string
  album?: string
  duration?: number
  audioUrl?: string  // 音频URL
}

export interface LyricData {
  song: Song
  lyric: string
  tlyric?: string  // 翻译歌词
  klyric?: string  // 音译歌词
  audioUrl?: string  // 音频URL
}

export interface SearchResult {
  songs: Song[]
  songCount: number
}

/**
 * 搜索歌曲
 */
export async function searchSongs(keywords: string, limit: number = 10): Promise<SearchResult | null> {
  try {
    const url = `${API_BASE_URL}/search`
    const params = new URLSearchParams({
      keywords,
      type: '1', // 1: 单曲
      limit: limit.toString(),
    })

    const response = await fetch(`${url}?${params}`)
    
    if (!response.ok) {
      throw new Error(`搜索失败: ${response.statusText}`)
    }

    const data = await response.json()
    
    if (data.code !== 200) {
      throw new Error(data.msg || '搜索失败')
    }

    const result = data.result || {}
    const songs: Song[] = (result.songs || []).map((song: any) => ({
      id: song.id,
      name: song.name,
      artist: song.ar?.map((ar: any) => ar.name).join(', ') || '未知',
      album: song.al?.name,
      duration: song.dt,
    }))

    return {
      songs,
      songCount: result.songCount || 0,
    }
  } catch (error) {
    console.error('搜索歌曲失败:', error)
    return null
  }
}


/**
 * 获取歌曲播放URL（服务器端使用）
 * 注意：前端应使用 getSongUrlDirect 直接调用3000
 */
export async function getSongUrl(songId: number): Promise<string | null> {
  try {
    const url = `${API_BASE_URL}/song/url?id=${songId}&timestamp=${Date.now()}`
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    if (!response.ok) {
      return null
    }

    const data = await response.json()
    
    if (data.code === 200) {
      let songData = null
      if (data.data && Array.isArray(data.data) && data.data.length > 0) {
        songData = data.data[0]
      } else if (data.data && !Array.isArray(data.data)) {
        songData = data.data
      }
      
      if (songData && songData.url && songData.url !== 'null' && songData.url.length > 0) {
        return songData.url
      }
    }
  } catch (error) {
    console.error('获取音频URL异常:', error)
  }
  
  return null
}


/**
 * 根据歌曲ID获取歌词
 */
export async function getLyric(songId: number): Promise<LyricData | null> {
  try {
    const url = `${API_BASE_URL}/lyric`
    const params = new URLSearchParams({
      id: songId.toString(),
    })

    const response = await fetch(`${url}?${params}`)
    
    if (!response.ok) {
      throw new Error(`获取歌词失败: ${response.statusText}`)
    }

    const data = await response.json()
    
    if (data.code !== 200) {
      throw new Error(data.msg || '获取歌词失败')
    }

    // 需要先获取歌曲信息
    const songInfo = await getSongDetail(songId)
    if (!songInfo) {
      throw new Error('获取歌曲信息失败')
    }

    // 获取音频URL（服务器端调用，不携带cookie）
    // 注意：前端应直接调用3000，浏览器自动携带cookie
    const audioUrl = await getSongUrl(songId)

    return {
      song: {
        ...songInfo,
        audioUrl: audioUrl || undefined,
      },
      lyric: data.lrc?.lyric || '',
      tlyric: data.tlyric?.lyric || '',
      klyric: data.klyric?.lyric || '',
      audioUrl: audioUrl || undefined,
    }
  } catch (error) {
    console.error('获取歌词失败:', error)
    return null
  }
}

/**
 * 获取歌曲详情
 */
async function getSongDetail(songId: number): Promise<Song | null> {
  try {
    const url = `${API_BASE_URL}/song/detail`
    const params = new URLSearchParams({
      ids: songId.toString(),
    })

    const response = await fetch(`${url}?${params}`)
    
    if (!response.ok) {
      throw new Error(`获取歌曲详情失败: ${response.statusText}`)
    }

    const data = await response.json()
    
    if (data.code !== 200 || !data.songs || data.songs.length === 0) {
      return null
    }

    const song = data.songs[0]
    return {
      id: song.id,
      name: song.name,
      artist: song.ar?.map((ar: any) => ar.name).join(', ') || '未知',
      album: song.al?.name,
      duration: song.dt,
    }
  } catch (error) {
    console.error('获取歌曲详情失败:', error)
    return null
  }
}

/**
 * 根据歌曲名称获取歌词（完整流程）
 */
export async function getLyricByName(
  songName: string,
  artistName?: string
): Promise<LyricData | null> {
  // 先搜索歌曲
  const searchResult = await searchSongs(songName, 20)
  
  if (!searchResult || searchResult.songs.length === 0) {
    return null
  }

  // 如果提供了歌手名称，尝试精确匹配
  let selectedSong: Song | null = null
  
  if (artistName) {
    selectedSong = searchResult.songs.find(song => 
      song.artist.toLowerCase().includes(artistName.toLowerCase()) ||
      artistName.toLowerCase().includes(song.artist.toLowerCase())
    ) || null
  }

  // 如果没有匹配到或未提供歌手名称，使用第一个结果
  if (!selectedSong) {
    selectedSong = searchResult.songs[0]
  }

  // 获取歌词
  return await getLyric(selectedSong.id)
}
