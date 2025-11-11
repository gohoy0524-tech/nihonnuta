/**
 * 登录状态检查工具
 */

export interface LoginStatus {
  isLoggedIn: boolean
  account?: any
  profile?: any
}

/**
 * 检查登录状态（直接调用3000，浏览器自动携带cookie）
 */
export async function checkLoginStatus(): Promise<LoginStatus> {
  try {
    const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'
    const response = await fetch(
      `${API_BASE_URL}/login/status?timestamp=${Date.now()}`,
      {
        method: 'POST',
        credentials: 'include', // 关键：允许跨域携带cookie
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }
    )
    const data = await response.json()
    
    // 通过返回值判断登录状态
    if (data.data?.account || data.data?.profile) {
      return {
        isLoggedIn: true,
        account: data.data.account,
        profile: data.data.profile,
      }
    }
    
    return {
      isLoggedIn: false,
    }
  } catch (error) {
    console.error('检查登录状态失败:', error)
    return {
      isLoggedIn: false,
    }
  }
}

