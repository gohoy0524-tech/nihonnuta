import { NextRequest, NextResponse } from 'next/server'

interface TranslationResult {
  meaning: string | null
  kana: string[] | null
}

/**
 * 使用 LLM 进行日语单词翻译
 */
async function translateWithLLM(word: string, reading?: string): Promise<TranslationResult> {
  // 智谱AI API 配置
  const apiUrl = process.env.LLM_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
  const apiKey = process.env.LLM_API_KEY

  if (!apiKey) {
    throw new Error('LLM API key not configured')
  }

  const systemPrompt = `你是一个日语翻译助手。请为输入的日语单词提供简洁的中文翻译和假名读音。

要求：
1. 如果提供了假名读音（reading），请使用它；否则根据单词推测读音
2. 提供简洁的中文翻译（1-3个常用含义）
3. 返回 JSON 格式：{"meaning": "翻译", "kana": ["假名1", "假名2"]}
4. 如果无法翻译，返回 {"meaning": null, "kana": null}`

  const userPrompt = `请翻译以下日语单词：
单词: ${word}
${reading ? `读音: ${reading}` : ''}

只返回 JSON 格式，不要包含其他文字。`

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || 'glm-4.6',
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
          {
            role: 'user',
            content: userPrompt,
          },
        ],
        stream: false,
        max_tokens: 256,
        temperature: 0.3,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`LLM API failed: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      return { meaning: null, kana: null }
    }

    // 解析 JSON 响应
    let result: TranslationResult
    try {
      result = JSON.parse(content.trim())
    } catch {
      // 尝试提取 JSON 对象
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0])
      } else {
        return { meaning: null, kana: null }
      }
    }

    return {
      meaning: result.meaning || null,
      kana: result.kana || null,
    }
  } catch (error) {
    console.warn('LLM translation failed:', error)
    return { meaning: null, kana: null }
  }
}

export async function POST(request: NextRequest) {
  try {
    const { word, reading } = await request.json()

    if (!word || typeof word !== 'string') {
      return NextResponse.json(
        { error: 'Invalid input: word is required' },
        { status: 400 }
      )
    }

    // 使用 LLM 进行翻译
    const result = await translateWithLLM(word, reading)

    return NextResponse.json({ 
      meaning: result.meaning,
      kana: result.kana,
    })
  } catch (error) {
    console.error('Translation error:', error)
    return NextResponse.json(
      { error: 'Failed to translate word', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}
