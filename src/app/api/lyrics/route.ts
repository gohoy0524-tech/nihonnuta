import { NextRequest, NextResponse } from 'next/server'
import { 
  getLyricFromCache, 
  saveLyricToCache, 
  searchLyricFromCache 
} from '@/lib/db/lyrics'

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

/**
 * GET /api/lyrics
 * 根据歌曲名称获取歌词（集成 Supabase 缓存）
 * 
 * 查询参数:
 * - song: 歌曲名称（必需）
 * - artist: 歌手名称（可选）
 * - songId: 歌曲ID（可选，如果提供则直接获取歌词）
 * - useCache: 是否使用缓存（默认 true）
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const songName = searchParams.get('song')
  const artistName = searchParams.get('artist')
  const songIdParam = searchParams.get('songId')
  const useCache = searchParams.get('useCache') !== 'false'

  try {
    // 如果提供了songId，直接获取歌词
    if (songIdParam) {
      const songIdNum = Number(songIdParam)
      
      // 尝试从缓存获取
      if (useCache) {
        const cachedLyric = await getLyricFromCache(songIdNum)
        if (cachedLyric) {
          return NextResponse.json({
            ...cachedLyric,
            cached: true,
          })
        }
      }

      // 从3000 API获取歌词
      const lyricResponse = await fetch(`${API_BASE_URL}/lyric?id=${songIdNum}`)
      const lyricResult = await lyricResponse.json()
      
      if (lyricResult.code !== 200) {
        return NextResponse.json(
          { error: lyricResult.msg || '获取歌词失败' },
          { status: 404 }
        )
      }

      // 获取歌曲详情
      const detailResponse = await fetch(`${API_BASE_URL}/song/detail?ids=${songIdNum}`)
      const detailResult = await detailResponse.json()
      
      if (detailResult.code !== 200 || !detailResult.songs || detailResult.songs.length === 0) {
        return NextResponse.json(
          { error: '获取歌曲信息失败' },
          { status: 404 }
        )
      }

      const song = detailResult.songs[0]
      
      // 注意：不在服务器端获取音频URL，因为服务器端无法携带浏览器cookie
      // 音频URL由前端直接调用3000端口获取，浏览器会自动携带cookie
      const lyricData = {
        song: {
          id: song.id,
          name: song.name,
          artist: song.ar?.map((ar: any) => ar.name).join(', ') || '未知',
          album: song.al?.name,
          duration: song.dt,
        },
        lyric: lyricResult.lrc?.lyric || '',
        tlyric: lyricResult.tlyric?.lyric || '',
        klyric: lyricResult.klyric?.lyric || '',
        // audioUrl 由前端获取，不在这里设置
      }

      // 保存到缓存
      if (useCache) {
        await saveLyricToCache(lyricData)
      }

      return NextResponse.json({
        ...lyricData,
        cached: false,
      })
    }

    // 如果提供了歌曲名称，搜索并获取歌词
    if (songName) {
      // 尝试从缓存搜索
      if (useCache) {
        const cachedLyric = await searchLyricFromCache(
          songName, 
          artistName || undefined
        )
        if (cachedLyric) {
          return NextResponse.json({
            ...cachedLyric,
            cached: true,
          })
        }
      }

      // 从3000 API搜索歌曲
      const searchResponse = await fetch(
        `${API_BASE_URL}/cloudsearch?keywords=${encodeURIComponent(songName)}&type=1&limit=20`
      )
      const searchResult = await searchResponse.json()
      
      if (searchResult.code !== 200 || !searchResult.result?.songs || searchResult.result.songs.length === 0) {
        return NextResponse.json(
          { error: '未找到歌曲' },
          { status: 404 }
        )
      }

      // 如果提供了歌手名称，尝试精确匹配
      let selectedSong = searchResult.result.songs[0]
      if (artistName) {
        const matched = searchResult.result.songs.find((song: any) => {
          const artists = song.ar?.map((ar: any) => ar.name).join(', ') || ''
          return artists.toLowerCase().includes(artistName.toLowerCase()) ||
                 artistName.toLowerCase().includes(artists.toLowerCase())
        })
        if (matched) selectedSong = matched
      }

      const songId = selectedSong.id

      // 获取歌词
      const lyricResponse = await fetch(`${API_BASE_URL}/lyric?id=${songId}`)
      const lyricResult = await lyricResponse.json()
      
      if (lyricResult.code !== 200) {
        return NextResponse.json(
          { error: lyricResult.msg || '获取歌词失败' },
          { status: 404 }
        )
      }

      // 注意：不在服务器端获取音频URL，因为服务器端无法携带浏览器cookie
      // 音频URL由前端直接调用3000端口获取，浏览器会自动携带cookie
      const lyricData = {
        song: {
          id: selectedSong.id,
          name: selectedSong.name,
          artist: selectedSong.ar?.map((ar: any) => ar.name).join(', ') || '未知',
          album: selectedSong.al?.name,
          duration: selectedSong.dt,
        },
        lyric: lyricResult.lrc?.lyric || '',
        tlyric: lyricResult.tlyric?.lyric || '',
        klyric: lyricResult.klyric?.lyric || '',
        // audioUrl 由前端获取，不在这里设置
      }

      // 注意：不再在服务器端尝试获取音频URL并上传
      // 音频URL由前端直接调用3000端口获取，浏览器会自动携带cookie

      // 保存到缓存
      if (useCache) {
        await saveLyricToCache(lyricData)
      }

      return NextResponse.json({
        ...lyricData,
        cached: false,
      })
    }

    return NextResponse.json(
      { error: '请提供歌曲名称(song)或歌曲ID(songId)' },
      { status: 400 }
    )
  } catch (error) {
    console.error('API错误:', error)
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}

