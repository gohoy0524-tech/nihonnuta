import { NextRequest, NextResponse } from 'next/server'

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

/**
 * 代理所有请求到3000端口的网易云API
 * 路径: /api/proxy/[...path]
 * 示例: /api/proxy/login/status -> http://localhost:3000/login/status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return handleProxy(request, params, 'GET')
}

export async function POST(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return handleProxy(request, params, 'POST')
}

async function handleProxy(
  request: NextRequest,
  params: { path: string[] },
  method: 'GET' | 'POST'
) {
  try {
    const path = params.path.join('/')
    const url = new URL(`${API_BASE_URL}/${path}`)
    
    // 复制查询参数
    request.nextUrl.searchParams.forEach((value, key) => {
      url.searchParams.append(key, value)
    })

    // 从请求中提取cookie
    const cookie = request.headers.get('cookie') || ''

    // 构建请求选项
    const options: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(cookie && { 'Cookie': cookie }), // 转发cookie
      },
    }

    // 如果是POST请求，复制请求体
    if (method === 'POST') {
      try {
        const body = await request.json()
        options.body = JSON.stringify(body)
      } catch {
        // 如果没有body，忽略
      }
    }

    // 转发请求到3000（携带cookie）
    const response = await fetch(url.toString(), options)
    const data = await response.json()

    // 构建响应头
    const responseHeaders = new Headers()
    
    // 转发所有Set-Cookie头（可能有多个）
    const setCookieHeaders = response.headers.getSetCookie()
    setCookieHeaders.forEach(cookie => {
      responseHeaders.append('Set-Cookie', cookie)
    })
    
    // 返回响应（浏览器会自动处理Set-Cookie）
    return NextResponse.json(data, {
      status: response.status,
      headers: responseHeaders,
    })
  } catch (error) {
    console.error('代理请求失败:', error)
    return NextResponse.json(
      { error: '代理请求失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    )
  }
}

