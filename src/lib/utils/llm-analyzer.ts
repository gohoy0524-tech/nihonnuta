/**
 * 前端直接调用 LLM API 进行歌词分析
 */

interface WordToken {
  word: string
  reading?: string
  pos?: string
  meaning?: string
  level: string
  isNewWord: boolean
  startIndex: number
  endIndex: number
}

interface AnalysisResult {
  tokens: WordToken[]
  newWords: WordToken[]
  summary: {
    totalWords: number
    newWordsCount: number
    levelDistribution: Record<string, number>
  }
}

/**
 * 清理歌词：移除元数据行（包含 : 的行）
 */
function cleanLyrics(lyrics: string): string {
  return lyrics
    .split('\n')
    .filter(line => {
      const trimmed = line.trim()
      // 保留非空行，但过滤掉包含中文冒号或英文冒号+中文的行
      return trimmed.length > 0 && !trimmed.match(/^[^：:]*[：:]/)
    })
    .join('\n')
    .trim()
}

/**
 * 直接调用 LLM API 分析歌词
 */
export async function analyzeLyricsWithLLM(
  lyrics: string,
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
): Promise<AnalysisResult & { cleanedLyrics: string }> {
  // 智谱AI API 配置
  const apiUrl = process.env.NEXT_PUBLIC_LLM_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
  const apiKey = process.env.NEXT_PUBLIC_LLM_API_KEY

  if (!apiKey) {
    throw new Error('LLM API key not configured. Please set NEXT_PUBLIC_LLM_API_KEY in .env.local')
  }

  // 验证输入
  if (!lyrics || lyrics.trim().length === 0) {
    throw new Error('Lyrics text is empty')
  }

  // 清理歌词
  const cleanedLyrics = cleanLyrics(lyrics)

  if (!cleanedLyrics || cleanedLyrics.length === 0) {
    throw new Error('Lyrics text is empty after cleaning')
  }

  console.log('📝 Analyzing lyrics with LLM (direct call):')
  console.log('  - Original length:', lyrics.length)
  console.log('  - Cleaned length:', cleanedLyrics.length)
  console.log('  - Cleaned preview:', cleanedLyrics.substring(0, 200))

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

  try {
    const requestBody = {
      model: process.env.NEXT_PUBLIC_LLM_MODEL || 'glm-4.6',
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
      max_tokens: 204800,
      temperature: 0.1,
    }

    console.log('📤 Sending request to 智谱AI API:', {
      url: apiUrl,
      model: requestBody.model,
      promptLength: userPrompt.length,
    })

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
      console.error('❌ LLM API failed:', response.status, errorText)
      throw new Error(`LLM API failed: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    console.log('📥 LLM API response received')
    console.log('  - Response keys:', Object.keys(data))
    console.log('  - Choices count:', data.choices?.length || 0)

    const content = data.choices?.[0]?.message?.content

    if (!content) {
      console.error('❌ LLM API returned empty content')
      console.error('  - Full response:', JSON.stringify(data, null, 2))
      throw new Error('LLM API returned empty content')
    }

    if (content.trim().length === 0) {
      console.error('❌ LLM API returned empty string content')
      throw new Error('LLM API returned empty string content')
    }

    console.log('✅ LLM API returned content')
    console.log('  - Content length:', content.length)
    console.log('  - Content preview (first 1000 chars):', content.substring(0, 1000))

    // 解析 JSON 响应
    let result: AnalysisResult | null = null
    let parseMethod = 'unknown'

    // 先尝试提取 markdown 代码块中的 JSON
    const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
    if (codeBlockMatch) {
      const jsonStr = codeBlockMatch[1].trim()
      console.log('📦 Found markdown code block, extracting JSON...')
      try {
        result = JSON.parse(jsonStr)
        parseMethod = 'code-block'
        console.log('✅ Successfully parsed JSON from code block')
      } catch (codeBlockError) {
        console.warn('⚠️ Failed to parse JSON from code block:', codeBlockError)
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
          try {
            result = JSON.parse(jsonStr)
            parseMethod = 'extracted-object'
            console.log('✅ Successfully parsed extracted JSON object')
          } catch (extractError) {
            console.error('❌ Failed to parse extracted JSON object:', extractError)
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
      console.warn('Raw content preview:', content.substring(0, 2000))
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
          const estimatedStart = index > 0 ? result.tokens[index - 1].endIndex || 0 : 0
          token.startIndex = estimatedStart
          token.endIndex = estimatedStart + token.word.length
        }
      }
    })

    return {
      ...result,
      cleanedLyrics, // 返回清理后的歌词，用于位置映射
    }
  } catch (error) {
    console.error('LLM lyrics analysis failed:', error)
    throw error
  }
}

