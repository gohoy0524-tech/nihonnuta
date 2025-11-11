import { NextRequest, NextResponse } from 'next/server'

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

/**
 * POST /api/auth/status
 * 检查登录状态（使用提供的cookie）
 * 注意：前端应直接调用 http://localhost:3000/login/status，浏览器自动携带cookie
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { cookie } = body
    
    if (!cookie) {
      return NextResponse.json({
        data: {
          code: 200,
          account: null,
          profile: null,
        },
        message: '未登录',
      })
    }
    
    // 调用网易云API的/login/status接口
    const response = await fetch(`${API_BASE_URL}/login/status?timestamp=${Date.now()}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
      body: JSON.stringify({ cookie }),
    })
    
    const data = await response.json()
    
    return NextResponse.json(data)
  } catch (error) {
    console.error('检查登录状态失败:', error)
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/auth/status
 * 检查登录状态（已废弃，前端应直接调用3000）
 * @deprecated 前端应直接调用 http://localhost:3000/login/status
 */
export async function GET() {
  return NextResponse.json({
    message: '此接口已废弃，前端应直接调用 http://localhost:3000/login/status',
    note: '浏览器会自动携带cookie，无需手动传递',
  })
}
