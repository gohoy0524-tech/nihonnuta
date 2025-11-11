import { NextRequest, NextResponse } from 'next/server'

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

/**
 * GET /api/auth/qr/key
 * 获取二维码登录key
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const action = searchParams.get('action')

  try {
    if (action === 'key') {
      // 获取二维码key
      const response = await fetch(`${API_BASE_URL}/login/qr/key?timestamp=${Date.now()}`, {
        method: 'GET',
      })

      const data = await response.json()

      if (data.code === 200) {
        return NextResponse.json({
          success: true,
          key: data.data?.unikey || data.data?.data?.unikey,
        })
      }

      return NextResponse.json(
        { error: data.msg || '获取二维码key失败' },
        { status: 400 }
      )
    } else if (action === 'create') {
      // 创建二维码
      const key = searchParams.get('key')
      if (!key) {
        return NextResponse.json(
          { error: '请提供key' },
          { status: 400 }
        )
      }

      const response = await fetch(
        `${API_BASE_URL}/login/qr/create?key=${key}&platform=web&qrimg=true&timestamp=${Date.now()}`,
        { method: 'GET' }
      )

      const data = await response.json()

      if (data.code === 200) {
        const qrData = data.data?.data || data.data
        return NextResponse.json({
          success: true,
          qrurl: qrData?.qrurl,
          qrimg: qrData?.qrimg, // base64图片
        })
      }

      return NextResponse.json(
        { error: data.msg || '创建二维码失败' },
        { status: 400 }
      )
    } else if (action === 'check') {
      // 检查二维码状态
      const key = searchParams.get('key')
      if (!key) {
        return NextResponse.json(
          { error: '请提供key' },
          { status: 400 }
        )
      }

      const response = await fetch(
        `${API_BASE_URL}/login/qr/check?key=${key}&timestamp=${Date.now()}`,
        { method: 'GET' }
      )

      const data = await response.json()

      // 处理不同的响应格式
      let cookie = data.cookie
      // 如果cookie在data.data中
      if (!cookie && data.data) {
        cookie = data.data.cookie || data.data
      }

      // 调试日志
      console.log('二维码状态检查响应:', {
        code: data.code,
        hasCookie: !!cookie,
        cookieLength: cookie?.length || 0,
        message: data.message || data.msg,
      })

      return NextResponse.json({
        code: data.code,
        message: data.message || data.msg,
        cookie: cookie,
        account: data.account || data.data?.account,
      })
    }

    return NextResponse.json(
      { error: '无效的action参数' },
      { status: 400 }
    )
  } catch (error) {
    console.error('二维码操作失败:', error)
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}

