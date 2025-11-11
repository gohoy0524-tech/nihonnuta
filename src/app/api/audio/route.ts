import { NextRequest, NextResponse } from 'next/server'
import { 
  getAudioUrlFromStorage,
  uploadAudioToStorage,
  ensureAudioBucket
} from '@/lib/storage/audio'
import { updateAudioUrl } from '@/lib/db/lyrics'

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

/**
 * GET /api/audio
 * 获取音频URL
 * 
 * 查询参数:
 * - songId: 歌曲ID（必需）
 * - upload: 是否上传到Storage（可选，默认false）
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const songIdParam = searchParams.get('songId')
  const shouldUpload = searchParams.get('upload') === 'true'

  if (!songIdParam) {
    return NextResponse.json(
      { error: '请提供歌曲ID(songId)' },
      { status: 400 }
    )
  }

  const songId = Number(songIdParam)

  try {
    // 先检查Storage中是否有
    const storageUrl = await getAudioUrlFromStorage(songId)
    if (storageUrl) {
      return NextResponse.json({
        url: storageUrl,
        source: 'storage',
      })
    }

    // 从3000 API获取音频URL
    const response = await fetch(`${API_BASE_URL}/song/url?id=${songId}&timestamp=${Date.now()}`)
    const data = await response.json()
    
    if (data.code !== 200) {
      return NextResponse.json(
        { 
          error: '获取音频URL失败',
          message: data.msg || '可能需要登录或该歌曲需要VIP权限',
          code: data.code,
        },
        { status: 404 }
      )
    }

    let songData = null
    if (data.data && Array.isArray(data.data) && data.data.length > 0) {
      songData = data.data[0]
    } else if (data.data && !Array.isArray(data.data)) {
      songData = data.data
    }

    const audioUrl = songData?.url
    if (!audioUrl || audioUrl === 'null' || audioUrl.length === 0) {
      // 检查登录状态
      const loginStatusResponse = await fetch(`${API_BASE_URL}/login/status?timestamp=${Date.now()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })
      const loginStatusData = await loginStatusResponse.json()
      const isLoggedIn = !!(loginStatusData.data?.account || loginStatusData.data?.profile)
      
      return NextResponse.json(
        { 
          error: '获取音频URL失败',
          message: isLoggedIn 
            ? '音频URL为空，该歌曲可能需要VIP权限或存在版权限制'
            : '音频URL为空，可能需要登录。请在前端登录后再试',
          isLoggedIn,
        },
        { status: 404 }
      )
    }

    // 注意：无法仅通过URL判断是否为试听版本
    // 前端会通过音频时长自动检测
    const isPreview = false // 由前端检测

    // 如果需要上传到Storage
    if (shouldUpload) {
      // 确保bucket存在
      await ensureAudioBucket()
      
      // 上传到Storage
      const uploadedUrl = await uploadAudioToStorage(songId, audioUrl)
      if (uploadedUrl) {
        // 更新数据库
        await updateAudioUrl(songId, uploadedUrl, `${songId}.mp3`)
        return NextResponse.json({
          url: uploadedUrl,
          source: 'storage',
          uploaded: true,
        })
      }
    }

    return NextResponse.json({
      url: audioUrl,
      source: 'netease',
      isPreview: isPreview,
      warning: isPreview ? '当前为试听版本，完整音频可能需要登录或VIP权限' : undefined,
    })
  } catch (error) {
    console.error('获取音频URL失败:', error)
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/audio
 * 上传音频到Storage
 */
export async function POST(request: NextRequest) {
  const body = await request.json()
  const { songId, audioUrl } = body

  if (!songId || !audioUrl) {
    return NextResponse.json(
      { error: '请提供songId和audioUrl' },
      { status: 400 }
    )
  }

  try {
    // 确保bucket存在
    await ensureAudioBucket()
    
    // 上传到Storage
    const uploadedUrl = await uploadAudioToStorage(songId, audioUrl)
    if (!uploadedUrl) {
      return NextResponse.json(
        { error: '上传音频失败' },
        { status: 500 }
      )
    }

    // 更新数据库
    await updateAudioUrl(songId, uploadedUrl, `${songId}.mp3`)

    return NextResponse.json({
      url: uploadedUrl,
      success: true,
    })
  } catch (error) {
    console.error('上传音频失败:', error)
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}

