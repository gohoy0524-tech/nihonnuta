/**
 * 直接访问网易云API（前端直接调用，浏览器自动处理cookie）
 * 这种方式不需要在3001保存cookie，浏览器会自动管理
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

/**
 * 直接调用网易云API（浏览器自动携带cookie）
 */
export async function fetchNeteaseDirect(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const url = `${API_BASE_URL}${path}`
  
  return fetch(url, {
    ...options,
    credentials: 'include', // 关键：允许跨域携带cookie
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
}

/**
 * 检查登录状态（直接调用3000）
 */
export async function checkLoginStatusDirect(): Promise<any> {
  const response = await fetchNeteaseDirect(
    `/login/status?timestamp=${Date.now()}`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  )
  return response.json()
}

/**
 * 获取歌曲URL（直接调用3000，浏览器自动携带cookie）
 * 使用 br=999000 参数获取最大码率，或使用 /song/url/v1 接口
 * 前端调用时浏览器会自动携带cookie，可以获取完整音频而非试听版本
 */
export async function getSongUrlDirect(songId: number, useV1: boolean = false): Promise<string | null> {
  try {
    // 优先使用 v1 接口，支持更高质量
    let url: string
    if (useV1) {
      // 使用 v1 接口，level=exhigh 表示极高音质
      url = `/song/url/v1?id=${songId}&level=exhigh&timestamp=${Date.now()}`
    } else {
      // 使用原接口，br=999000 表示最大码率
      url = `/song/url?id=${songId}&br=999000&timestamp=${Date.now()}`
    }
    
    const response = await fetchNeteaseDirect(url)
    
    if (!response.ok) {
      console.error(`获取音频URL失败: HTTP ${response.status}`)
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
        console.log('成功获取音频URL:', {
          songId,
          url: songData.url.substring(0, 100) + '...',
          size: songData.size,
          br: songData.br,
          level: songData.level,
        })
        return songData.url
      } else {
        console.warn('音频URL为空，可能是试听版本或需要VIP权限:', {
          songId,
          code: data.code,
          msg: data.msg,
        })
      }
    } else {
      console.error(`获取音频URL失败: code=${data.code}, msg=${data.msg}`)
    }
  } catch (error) {
    console.error('获取音频URL异常:', error)
  }

  return null
}

/**
 * 搜索歌曲（直接调用3000）
 */
export async function searchSongDirect(keyword: string): Promise<any> {
  const response = await fetchNeteaseDirect(
    `/cloudsearch?keywords=${encodeURIComponent(keyword)}&timestamp=${Date.now()}`
  )
  return response.json()
}

/**
 * 获取歌词（直接调用3000）
 */
export async function getLyricDirect(songId: number): Promise<any> {
  const response = await fetchNeteaseDirect(
    `/lyric?id=${songId}&timestamp=${Date.now()}`
  )
  return response.json()
}

