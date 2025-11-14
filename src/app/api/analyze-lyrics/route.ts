import { NextRequest, NextResponse } from 'next/server'

interface WordToken {
  word: string
  reading?: string
  pos?: string
  meaning?: string
  level: 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'UNKNOWN'
  isNewWord: boolean // 是否为生词
  startIndex: number
  endIndex: number
  lineIndex?: number
}

interface AnalysisResult {
  tokens: WordToken[]
  newWords: WordToken[] // 生词列表（已过滤常见词）
  summary: {
    totalWords: number
    newWordsCount: number
    levelDistribution: Record<string, number>
  }
}

/**
 * 使用大模型分析整个歌词
 */
async function analyzeLyricsWithLLM(
  lyrics: string,
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
): Promise<AnalysisResult> {
  // 智谱AI API 配置
  const apiUrl = process.env.LLM_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
  const apiKey = process.env.LLM_API_KEY

  if (!apiKey) {
    throw new Error('LLM API key not configured')
  }
  
  // 验证输入
  if (!lyrics || lyrics.trim().length === 0) {
    console.error('⚠️ Empty lyrics provided to LLM analysis')
    throw new Error('Lyrics text is empty')
  }
  
  // 清理歌词：移除中文元数据行（包含 : 的行）
  const cleanedLyrics = lyrics
    .split('\n')
    .filter(line => {
      const trimmed = line.trim()
      // 保留非空行，但过滤掉包含中文冒号或英文冒号+中文的行
      return trimmed.length > 0 && !trimmed.match(/^[^：:]*[：:]/)
    })
    .join('\n')
    .trim()
  
  if (!cleanedLyrics || cleanedLyrics.length === 0) {
    console.error('⚠️ After cleaning, lyrics is empty')
    throw new Error('Lyrics text is empty after cleaning')
  }
  
  console.log('📝 Analyzing lyrics with LLM:')
  console.log('  - Original length:', lyrics.length)
  console.log('  - Cleaned length:', cleanedLyrics.length)
  console.log('  - Cleaned preview:', cleanedLyrics.substring(0, 200))
  console.log('  - Cleaned full text:', cleanedLyrics) // 输出完整清理后的文本
  console.log('  - User level:', userLevel || 'not specified')
  
  // 调试：检查清理后的歌词是否为空
  if (cleanedLyrics.length === 0) {
    console.error('❌ 清理后的歌词为空！')
    console.error('原始歌词:', lyrics)
    throw new Error('Cleaned lyrics is empty')
  }

  const systemPrompt = `你是一个日语分词工具。你的任务是对输入的日语文本进行分词，返回 JSON 格式的结果。

**核心任务：**
1. 对输入的日语文本进行逐词分词
2. 为每个词提供完整信息：word（词本身）、reading（假名读音）、pos（词性）、meaning（含义）、level（难度级别）、isNewWord（是否生词）、startIndex（起始位置）、endIndex（结束位置）
3. 将所有词放入 tokens 数组中
4. **tokens 数组必须包含所有分词结果，绝对不能为空！**

**重要规则：**
- 必须实际进行分词，不能返回空的 tokens 数组
- 如果文本很长，也要分析所有词，不能省略
- startIndex 和 endIndex 是词在原文中的字符位置（从0开始）
- 常见助词（を、が、に、で、は、も、の等）的 isNewWord 应该为 false
- 难度级别可以是：N1, N2, N3, N4, N5, BEGINNER, INTERMEDIATE, ADVANCED, UNKNOWN`

  const userPrompt = `请对以下日语文本进行分词。文本可能较长，请逐词分析，将所有词都添加到 tokens 数组中。

${cleanedLyrics}

**要求：**
1. 逐词分词，每个词都要添加到 tokens 数组中
2. 为每个词提供：word, reading, pos, meaning, level, isNewWord, startIndex, endIndex
3. startIndex 和 endIndex 是词在原文中的位置（字符索引，从0开始）
4. tokens 数组必须包含所有分词结果，不能为空！
5. 只返回 JSON 格式

**示例格式（输入："言葉足らずの愛を"）：**
{
  "tokens": [
    {"word": "言葉足らず", "reading": "ことばたらず", "pos": "名詞", "meaning": "词不达意", "level": "N2", "isNewWord": true, "startIndex": 0, "endIndex": 5},
    {"word": "の", "reading": "の", "pos": "助詞", "meaning": "的", "level": "N5", "isNewWord": false, "startIndex": 5, "endIndex": 6},
    {"word": "愛", "reading": "あい", "pos": "名詞", "meaning": "爱", "level": "N5", "isNewWord": false, "startIndex": 6, "endIndex": 7},
    {"word": "を", "reading": "を", "pos": "助詞", "meaning": "", "level": "N5", "isNewWord": false, "startIndex": 7, "endIndex": 8}
  ],
  "newWords": [
    {"word": "言葉足らず", "reading": "ことばたらず", "pos": "名詞", "meaning": "词不达意", "level": "N2", "isNewWord": true, "startIndex": 0, "endIndex": 5}
  ],
  "summary": {
    "totalWords": 4,
    "newWordsCount": 1,
    "levelDistribution": {"N2": 1, "N5": 3}
  }
}

**重要：请实际分析上面的文本，返回包含所有分词结果的 JSON。tokens 数组不能为空！**

现在开始分析并返回 JSON 结果：`

  // 调试：输出实际发送的 prompt
  console.log('\n📤 发送给 LLM 的内容:')
  console.log('System prompt length:', systemPrompt.length)
  console.log('User prompt length:', userPrompt.length)
  console.log('Cleaned lyrics length:', cleanedLyrics.length)
  console.log('User prompt (完整):', userPrompt)
  console.log('System prompt (完整):', systemPrompt)
  
  try {
    const requestBody = {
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
      max_tokens: 8192, // 增加 token 限制
      temperature: 0.1,
      // 注意：某些 API 可能不支持 response_format，先注释掉
      // response_format: { type: "json_object" },
    }
    
    console.log('Request body (without Authorization):', JSON.stringify({
      ...requestBody,
      messages: requestBody.messages.map(m => ({
        ...m,
        content: m.content.substring(0, 200) + '...'
      }))
    }, null, 2))
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`LLM API failed: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    console.log('📥 LLM API 响应:')
    console.log('  - Response keys:', Object.keys(data))
    console.log('  - Choices count:', data.choices?.length || 0)
    console.log('  - Full response (first 2000 chars):', JSON.stringify(data, null, 2).substring(0, 2000))
    
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      console.error('❌ LLM API returned empty content')
      console.error('  - Full response:', JSON.stringify(data, null, 2))
      console.error('  - Choices structure:', data.choices)
      throw new Error('LLM API returned empty content')
    }
    
    // 检查 content 是否为空字符串
    if (content.trim().length === 0) {
      console.error('❌ LLM API returned empty string content')
      console.error('  - Content length:', content.length)
      console.error('  - Full response:', JSON.stringify(data, null, 2))
      throw new Error('LLM API returned empty string content')
    }

    console.log('✅ LLM API returned content')
    console.log('  - Content length:', content.length)
    console.log('  - Full content:', content) // 输出完整内容
    console.log('  - Content preview (first 2000 chars):', content.substring(0, 2000))
    
    // 检查是否包含 markdown 代码块
    const hasCodeBlock = content.includes('```')
    console.log('  - Contains markdown code block:', hasCodeBlock)
    if (hasCodeBlock) {
      const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
      if (codeBlockMatch) {
        console.log('  - Found code block, extracted content:', codeBlockMatch[1].substring(0, 500))
      }
    }
    
    // 检查是否是纯 JSON
    const isPureJson = content.trim().startsWith('{') && content.trim().endsWith('}')
    console.log('  - Is pure JSON:', isPureJson)

    // 解析 JSON 响应
    let result: AnalysisResult | null = null
    let parseMethod = 'unknown'
    
    // 先尝试提取 markdown 代码块中的 JSON
    const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
    if (codeBlockMatch) {
      const jsonStr = codeBlockMatch[1].trim()
      console.log('📦 Found markdown code block, extracting JSON...')
      console.log('  - Extracted JSON length:', jsonStr.length)
      console.log('  - Extracted JSON preview:', jsonStr.substring(0, 500))
      try {
        result = JSON.parse(jsonStr)
        parseMethod = 'code-block'
        console.log('✅ Successfully parsed JSON from code block')
      } catch (codeBlockError) {
        console.warn('⚠️ Failed to parse JSON from code block:', codeBlockError)
        console.warn('  - Extracted JSON:', jsonStr)
        // 继续尝试其他方法
      }
    }
    
    // 如果没有从代码块解析成功，尝试直接解析
    if (!result) {
      console.log('📝 Trying to parse as pure JSON...')
      try {
        result = JSON.parse(content.trim())
        parseMethod = 'direct'
        console.log('✅ Successfully parsed JSON directly')
      } catch (directError) {
        console.warn('⚠️ Direct JSON parse failed:', directError)
        // 尝试提取 JSON 对象
        const jsonObjectMatch = content.match(/\{[\s\S]*\}/)
        if (jsonObjectMatch) {
          const jsonStr = jsonObjectMatch[0]
          console.log('📦 Found JSON object in content, extracting...')
          console.log('  - Extracted JSON:', jsonStr.substring(0, 500))
          try {
            result = JSON.parse(jsonStr)
            parseMethod = 'extracted-object'
            console.log('✅ Successfully parsed extracted JSON object')
          } catch (extractError) {
            console.error('❌ Failed to parse extracted JSON object:', extractError)
            console.error('  - Full content:', content)
            throw new Error(`Failed to parse LLM response as JSON: ${extractError}`)
          }
        } else {
          console.error('❌ No JSON found in response')
          console.error('  - Full content:', content)
          throw new Error('Failed to parse LLM response as JSON: No JSON found')
        }
      }
    }
    
    if (!result) {
      console.error('❌ All JSON parsing methods failed')
      console.error('  - Full content:', content)
      throw new Error('Failed to parse LLM response as JSON: All methods failed')
    }
    
    console.log(`✅ JSON parsed successfully using method: ${parseMethod}`)
    
    console.log('Parsed result:', {
      tokensCount: result.tokens?.length || 0,
      newWordsCount: result.newWords?.length || 0,
      hasSummary: !!result.summary,
    })

    // 验证和修正结果
    if (!result.tokens || !Array.isArray(result.tokens)) {
      console.error('Invalid response structure:', {
        hasTokens: !!result.tokens,
        tokensType: typeof result.tokens,
        tokensIsArray: Array.isArray(result.tokens),
        resultKeys: Object.keys(result),
      })
      throw new Error('Invalid response: tokens is not an array')
    }
    
    if (result.tokens.length === 0) {
      console.warn('⚠️ LLM returned empty tokens array!')
      console.warn('Input lyrics length:', lyrics.length)
      console.warn('Cleaned lyrics length:', cleanedLyrics.length)
      console.warn('Cleaned lyrics preview:', cleanedLyrics.substring(0, 200))
      console.warn('Full LLM response:', JSON.stringify(result, null, 2))
      console.warn('Raw content preview (first 2000 chars):', content.substring(0, 2000))
      console.warn('Raw content full length:', content.length)
      console.warn('Raw content (full):', content)
      console.warn('Parse method used:', parseMethod)
      
      // 如果返回空结果，尝试从原始内容中提取更多信息
      if (content && content.length > 0) {
        console.warn('Attempting to extract tokens from raw content...')
        // 检查是否是解析问题 - 尝试重新解析
        try {
          const reparseResult = JSON.parse(content.trim())
          console.warn('Reparse result:', {
            tokensCount: reparseResult.tokens?.length || 0,
            keys: Object.keys(reparseResult)
          })
        } catch (e) {
          console.warn('Reparse failed:', e)
        }
      }
      
      // 不抛出错误，返回空结果让前端处理
      // 前端会回退到本地分词器
    }

    // 确保 newWords 是从 tokens 中筛选出来的
    if (!result.newWords) {
      result.newWords = result.tokens.filter((t) => t.isNewWord === true)
    }

    // 确保 summary 存在
    if (!result.summary) {
      result.summary = {
        totalWords: result.tokens.length,
        newWordsCount: result.newWords.length,
        levelDistribution: {},
      }
      
      // 计算级别分布
      result.tokens.forEach((token) => {
        const level = token.level || 'UNKNOWN'
        result.summary.levelDistribution[level] = (result.summary.levelDistribution[level] || 0) + 1
      })
    }

    // 修正位置信息（如果缺失）- 使用清理后的歌词
    result.tokens.forEach((token, index) => {
      if (token.startIndex === undefined || token.endIndex === undefined) {
        // 尝试在清理后的歌词中查找
        const wordIndex = cleanedLyrics.indexOf(token.word, index > 0 ? result.tokens[index - 1].endIndex || 0 : 0)
        if (wordIndex !== -1) {
          token.startIndex = wordIndex
          token.endIndex = wordIndex + token.word.length
        } else {
          // 如果找不到，使用估算位置
          const estimatedStart = index > 0 ? (result.tokens[index - 1].endIndex || 0) : 0
          token.startIndex = estimatedStart
          token.endIndex = estimatedStart + token.word.length
        }
      }
    })

    return result
  } catch (error) {
    console.error('LLM lyrics analysis failed:', error)
    throw error
  }
}

export async function POST(request: NextRequest) {
  try {
    const { lyrics, userLevel } = await request.json()

    if (!lyrics || typeof lyrics !== 'string') {
      return NextResponse.json(
        { error: 'Invalid input: lyrics is required' },
        { status: 400 }
      )
    }

    // 使用 LLM 分析整个歌词
    try {
      const result = await analyzeLyricsWithLLM(lyrics, userLevel)
      
      // 如果返回空结果，记录警告但不抛出错误
      if (result.tokens.length === 0) {
        console.warn('⚠️ LLM returned empty result, but returning it anyway for frontend fallback')
        console.warn('Input lyrics:', lyrics.substring(0, 100))
      }
      
      return NextResponse.json({
        ...result,
        method: 'llm',
      })
    } catch (llmError) {
      console.error('LLM analysis failed:', llmError)
      console.error('Error details:', {
        message: llmError instanceof Error ? llmError.message : String(llmError),
        stack: llmError instanceof Error ? llmError.stack : undefined,
      })
      return NextResponse.json(
        {
          error: 'LLM analysis unavailable',
          details: llmError instanceof Error ? llmError.message : String(llmError),
          tokens: [], // 返回空数组，让前端知道需要回退
          newWords: [],
          summary: {
            totalWords: 0,
            newWordsCount: 0,
            levelDistribution: {},
          },
        },
        { status: 503 }
      )
    }
  } catch (error) {
    console.error('Lyrics analysis error:', error)
    return NextResponse.json(
      {
        error: 'Failed to analyze lyrics',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

