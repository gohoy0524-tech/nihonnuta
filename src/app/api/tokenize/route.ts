import { NextRequest, NextResponse } from 'next/server'

interface Token {
  surface: string
  reading?: string
  pos: string
  baseForm?: string
  startIndex: number
  endIndex: number
}

/**
 * 使用大模型进行日语分词
 */
async function tokenizeWithLLM(text: string): Promise<Token[]> {
  // 智谱AI API 配置
  const apiUrl = process.env.LLM_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
  const apiKey = process.env.LLM_API_KEY

  if (!apiKey) {
    throw new Error('LLM API key not configured')
  }

  try {
    // 构建 prompt，要求大模型进行日语分词
    const systemPrompt = `你是一个专业的日语分词助手。请将输入的日语文本进行分词，并返回 JSON 格式的结果。

要求：
1. 按照日语语法规则进行分词
2. 对于复合词（如"言葉足らず"），尽量保持作为一个整体
3. 对于助词和助动词，可以单独分词
4. 返回格式为 JSON 数组，每个元素包含：
   - surface: 表層形（实际文本）
   - reading: 読み（假名读音，如果有）
   - pos: 品詞（词性，如果有）
   - baseForm: 原形（基本形，如果有）

示例输入："言葉足らず愛を"
示例输出：
[
  {"surface": "言葉足らず", "reading": "ことばたらず", "pos": "名詞", "baseForm": "言葉足らず"},
  {"surface": "愛", "reading": "あい", "pos": "名詞", "baseForm": "愛"},
  {"surface": "を", "reading": "を", "pos": "助詞", "baseForm": "を"}
]

只返回 JSON 数组，不要包含其他文字说明。`

    const userPrompt = `请对以下日语文本进行分词：\n\n${text}`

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
        max_tokens: 2048,
        temperature: 0.3, // 降低温度以获得更稳定的分词结果
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`LLM API failed: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      throw new Error('LLM API returned empty content')
    }

    // 尝试解析 JSON（可能包含 markdown 代码块）
    let tokens: any[] = []
    try {
      // 尝试直接解析
      tokens = JSON.parse(content)
    } catch {
      // 如果失败，尝试提取 JSON 代码块
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || content.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const jsonStr = jsonMatch[1] || jsonMatch[0]
        tokens = JSON.parse(jsonStr)
      } else {
        throw new Error('Failed to parse LLM response as JSON')
      }
    }

    // 验证并转换格式
    if (!Array.isArray(tokens)) {
      throw new Error('LLM response is not an array')
    }

    // 计算每个 token 的位置
    let currentIndex = 0
    const result: Token[] = []

    for (const token of tokens) {
      if (!token.surface || typeof token.surface !== 'string') {
        continue
      }

      // 在原文中查找该 token 的位置
      const surfaceIndex = text.indexOf(token.surface, currentIndex)
      if (surfaceIndex === -1) {
        // 如果找不到，使用当前位置
        result.push({
          surface: token.surface,
          reading: token.reading,
          pos: token.pos || '未知',
          baseForm: token.baseForm || token.surface,
          startIndex: currentIndex,
          endIndex: currentIndex + token.surface.length,
        })
        currentIndex += token.surface.length
      } else {
        result.push({
          surface: token.surface,
          reading: token.reading,
          pos: token.pos || '未知',
          baseForm: token.baseForm || token.surface,
          startIndex: surfaceIndex,
          endIndex: surfaceIndex + token.surface.length,
        })
        currentIndex = surfaceIndex + token.surface.length
      }
    }

    return result
  } catch (error) {
    console.warn('LLM tokenization failed:', error)
    throw error
  }
}

export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json()
    
    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: 'Invalid input: text is required' },
        { status: 400 }
      )
    }

    // 只使用 LLM 进行分词
    try {
      const tokens = await tokenizeWithLLM(text)
      return NextResponse.json({
        tokens,
        count: tokens.length,
        method: 'llm',
      })
    } catch (llmError) {
      // LLM 不可用，返回错误
      console.error('LLM tokenization failed:', llmError)
      return NextResponse.json(
        { error: 'LLM tokenization unavailable', details: llmError instanceof Error ? llmError.message : String(llmError) },
        { status: 503 }
      )
    }
  } catch (error) {
    console.error('Tokenization error:', error)
    return NextResponse.json(
      { error: 'Failed to tokenize text', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}

