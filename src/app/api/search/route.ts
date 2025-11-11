import { NextRequest, NextResponse } from 'next/server'
import { searchSongs } from '@/lib/api/netease'

/**
 * GET /api/search
 * 搜索歌曲
 * 
 * 查询参数:
 * - keywords: 搜索关键词（必需）
 * - limit: 返回结果数量限制（可选，默认10）
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const keywords = searchParams.get('keywords')
  const limit = parseInt(searchParams.get('limit') || '10', 10)

  if (!keywords) {
    return NextResponse.json(
      { error: '请提供搜索关键词(keywords)' },
      { status: 400 }
    )
  }

  try {
    const result = await searchSongs(keywords, limit)
    
    if (!result) {
      return NextResponse.json(
        { error: '搜索失败' },
        { status: 500 }
      )
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('搜索错误:', error)
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}

