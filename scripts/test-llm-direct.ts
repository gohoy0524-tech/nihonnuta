/**
 * 直接测试 LLM API，不通过 Next.js API 路由
 */

import * as dotenv from 'dotenv'
import { resolve } from 'path'

// 加载环境变量
const envPath = resolve(process.cwd(), '.env.local')
dotenv.config({ path: envPath })

const testLyricsForLLMDirect = `ショーケースの中過ごしていた
誰もかれもが過ぎ去っていた
怖かったんだ　あの日君に
連れられるまでは`

const systemPrompt = `你是一个日语分词工具。你的任务是对输入的日语文本进行分词，返回 JSON 格式的结果。

**任务：**
1. 对输入的日语文本进行分词
2. 为每个词提供：word（词本身）、reading（假名读音）、pos（词性）、meaning（含义）、level（难度级别）、isNewWord（是否生词）、startIndex（起始位置）、endIndex（结束位置）
3. 将所有词放入 tokens 数组中
4. tokens 数组必须包含所有分词结果，不能为空！

**重要：你必须实际进行分词，不能返回空的 tokens 数组！**

**分词步骤：**
1. 仔细阅读歌词文本
2. 按照日语语法规则逐词进行分词
3. 对于每个词，确定其在原文中的位置（startIndex 和 endIndex）
4. 为每个词提供完整信息：word、reading、pos、meaning、level、isNewWord
5. 将所有词添加到 tokens 数组中

**分词规则：**
- 按照日语语法规则进行分词
- 对于复合词（如"言葉足らず"），尽量保持作为一个整体
- 每个词都要包含在 tokens 数组中，包括助词和助动词
- 必须为每个词提供完整信息

**生词识别规则：**
- isNewWord: true 表示是生词（需要学习的词，如"言葉足らず"、"誘う"等）
- isNewWord: false 表示是常见词（基础词汇、助词、助动词等）
- 常见助词（isNewWord: false）：を、が、に、で、は、も、と、から、まで、の、へ等
- 常见助动词（isNewWord: false）：だ、た、です、ます、である、だろ、だろう等
- 常见基础词汇（isNewWord: false）：愛、私、君、今、日、年等

**难度级别标注：**
- N1-N5: JLPT级别（N5最简单，N1最难）
- BEGINNER: 初学者级别（比N5更基础）
- INTERMEDIATE: 中级（介于N3-N2之间）
- ADVANCED: 高级（N1及以上）
- UNKNOWN: 无法确定级别

**返回格式示例：**
输入："言葉足らずの愛を"
输出：
{
  "tokens": [
    {"word": "言葉足らず", "reading": "ことばたらず", "pos": "名詞", "meaning": "词不达意", "level": "N2", "isNewWord": true, "startIndex": 0, "endIndex": 5},
    {"word": "の", "reading": "の", "pos": "助詞", "meaning": "的", "level": "N5", "isNewWord": false, "startIndex": 5, "endIndex": 6},
    {"word": "愛", "reading": "あい", "pos": "名詞", "meaning": "爱", "level": "N5", "isNewWord": false, "startIndex": 6, "endIndex": 7},
    {"word": "を", "reading": "を", "pos": "助詞", "meaning": "（宾格助词）", "level": "N5", "isNewWord": false, "startIndex": 7, "endIndex": 8}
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

**⚠️ 重要规则：**
1. startIndex 和 endIndex 是词在原文中的位置（字符索引，从0开始），必须准确计算
2. 所有词都要包含在 tokens 中，包括助词和助动词
3. 助词和助动词的 isNewWord 必须为 false
4. 必须返回纯 JSON 格式，不要包含任何其他文字说明、markdown 代码块标记或解释
5. **tokens 数组必须包含所有分词结果，绝对不能为空！**
6. 根据用户水平（未指定）调整生词识别标准
7. 如果歌词很长，必须分析所有词，不能省略`

const userPrompt = `请对以下日语文本进行分词：

${testLyricsForLLMDirect}

要求：
1. 逐词分词，每个词都要添加到 tokens 数组中
2. 为每个词提供：word, reading, pos, meaning, level, isNewWord, startIndex, endIndex
3. tokens 数组不能为空！
4. 只返回 JSON 格式

示例（输入："言葉足らずの愛を"）：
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

现在请对上面的文本进行分词，返回 JSON 结果：`

async function testLLMDirect() {
  const apiUrl = process.env.LLM_API_URL || 'https://maas.devops.xiaohongshu.com/v1/chat/completions'
  const apiKey = process.env.LLM_API_KEY
  const model = process.env.LLM_MODEL || 'qwen3-vl-235b-a22b-instruct'

  if (!apiKey) {
    console.error('❌ LLM_API_KEY not configured')
    console.error('Please set LLM_API_KEY in .env.local')
    process.exit(1)
  }

  console.log('🧪 直接测试 LLM API')
  console.log('='.repeat(70))
  console.log(`API URL: ${apiUrl}`)
  console.log(`Model: ${model}`)
  console.log(`API Key: ${apiKey.substring(0, 10)}...`)
  console.log('='.repeat(70))
  console.log(`\n测试歌词:\n${testLyricsForLLMDirect}`)
  console.log(`歌词长度: ${testLyricsForLLMDirect.length} 字符`)
  console.log('\n发送请求到 LLM API...\n')

  try {
    const startTime = Date.now()
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        model,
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
        max_tokens: 8192,
        temperature: 0.1,
      }),
    })

    const elapsedTime = Date.now() - startTime
    console.log(`✅ 收到响应 (耗时: ${elapsedTime}ms)`)
    console.log(`状态码: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ API 请求失败')
      console.error(`错误: ${errorText}`)
      process.exit(1)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      console.error('❌ LLM 返回空内容')
      console.error('完整响应:', JSON.stringify(data, null, 2))
      process.exit(1)
    }

    console.log('\n📝 LLM 原始响应:')
    console.log('='.repeat(70))
    console.log(`内容长度: ${content.length} 字符`)
    console.log(`完整内容:\n${content}`)
    console.log('='.repeat(70))

    // 尝试解析 JSON
    let result: any = null
    let parseMethod = 'unknown'

    // 检查是否包含 markdown 代码块
    const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
    if (codeBlockMatch) {
      const jsonStr = codeBlockMatch[1].trim()
      console.log('\n📦 发现 markdown 代码块，提取 JSON...')
      try {
        result = JSON.parse(jsonStr)
        parseMethod = 'code-block'
        console.log('✅ 从代码块成功解析 JSON')
      } catch (error) {
        console.warn('⚠️ 从代码块解析失败:', error)
      }
    }

    // 如果没有从代码块解析成功，尝试直接解析
    if (!result) {
      console.log('\n📝 尝试直接解析为 JSON...')
      try {
        result = JSON.parse(content.trim())
        parseMethod = 'direct'
        console.log('✅ 直接解析成功')
      } catch (error) {
        console.warn('⚠️ 直接解析失败:', error)
        // 尝试提取 JSON 对象
        const jsonObjectMatch = content.match(/\{[\s\S]*\}/)
        if (jsonObjectMatch) {
          const jsonStr = jsonObjectMatch[0]
          console.log('\n📦 发现 JSON 对象，提取...')
          try {
            result = JSON.parse(jsonStr)
            parseMethod = 'extracted-object'
            console.log('✅ 提取并解析成功')
          } catch (extractError) {
            console.error('❌ 提取后解析失败:', extractError)
            process.exit(1)
          }
        } else {
          console.error('❌ 未找到 JSON 内容')
          process.exit(1)
        }
      }
    }

    console.log(`\n✅ JSON 解析成功 (方法: ${parseMethod})`)
    console.log('\n📊 解析结果:')
    console.log('='.repeat(70))
    console.log(`tokens 数量: ${result.tokens?.length || 0}`)
    console.log(`生词数量: ${result.newWords?.length || 0}`)
    console.log(`是否有 summary: ${!!result.summary}`)

    if (result.tokens && result.tokens.length > 0) {
      console.log('\n✅ 成功！tokens 数组不为空')
      console.log('\n前10个 tokens:')
      result.tokens.slice(0, 10).forEach((token: any, index: number) => {
        console.log(`  [${index + 1}] ${token.word} (${token.level || 'UNKNOWN'}, 生词: ${token.isNewWord || false})`)
        if (token.reading) {
          console.log(`      読み: ${token.reading}`)
        }
        if (token.meaning) {
          console.log(`      意味: ${token.meaning}`)
        }
      })
    } else {
      console.warn('\n⚠️ tokens 数组为空！')
      console.warn('这可能表示：')
      console.warn('  1. LLM 没有理解任务要求')
      console.warn('  2. Prompt 需要进一步优化')
      console.warn('  3. LLM 模型能力不足')
    }

    if (result.summary) {
      console.log('\n📈 统计信息:')
      console.log(`  总词数: ${result.summary.totalWords}`)
      console.log(`  生词数: ${result.summary.newWordsCount}`)
      console.log(`  级别分布:`, result.summary.levelDistribution)
    }

    console.log('\n' + '='.repeat(70))
    console.log('测试完成')
    console.log('='.repeat(70))
  } catch (error) {
    console.error('❌ 测试失败:', error)
    if (error instanceof Error) {
      console.error('错误信息:', error.message)
      console.error('错误堆栈:', error.stack)
    }
    process.exit(1)
  }
}

testLLMDirect()

