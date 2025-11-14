/**
 * 测试 LLM 处理长文本的能力
 */

import * as dotenv from 'dotenv'
import { resolve } from 'path'

const envPath = resolve(process.cwd(), '.env.local')
dotenv.config({ path: envPath })

const longLyrics = `ショーケースの中過ごしていた
誰もかれもが過ぎ去っていた
怖かったんだ　あの日君に
連れられるまでは
僕と同じの小さな手
転げまわり　くすぐりあう僕ら
こんなに君の事好きになってた
どんなときでも傍に居て
君が言うなら　ああ
名前はレオ　名前呼んでよ
君がつけてくれた名前だから
嬉しい時も悲しい時も
傍に居ると決めた大事な人
君が大きくなるほどに
僕との時間は減るが道理
遠くに君の友達同士
仕方がないよなぁ
最近つけるその香水
鼻の利く僕にとっては辛いや
今日も帰りは遅くなるんだろうか
君が居ない部屋　夢を見る
あの日のこと　また
名前はレオ　名前呼んでよ
君がつけてくれた名前だから
寂しいけれど　悲しいけれど
傍に居ると決めた大事な人
君が誰かと暮らすことを
伝えに帰ってきた夜に
撫でてくれたね　きっとお別れだね
最後にさ　会えたから　ねぇ幸せだよ
名前はレオ　名前呼んでよ
君がつけてくれた名前だから
もう泣かないでよ　名前呼んでよ
あの日より大きな手で撫でてくれた
名前はレオ　名前呼んでよ
君がくれた名前で良かったよ
忘れないでよ　それでいいんだよ
新しい誰かにまた名前つけて`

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

${longLyrics}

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

async function testLongText() {
  const apiUrl = process.env.LLM_API_URL || 'https://maas.devops.xiaohongshu.com/v1/chat/completions'
  const apiKey = process.env.LLM_API_KEY
  const model = process.env.LLM_MODEL || 'qwen3-vl-235b-a22b-instruct'

  if (!apiKey) {
    console.error('❌ LLM_API_KEY not configured')
    process.exit(1)
  }

  console.log('🧪 测试 LLM 处理长文本')
  console.log('='.repeat(70))
  console.log(`文本长度: ${longLyrics.length} 字符`)
  console.log(`文本预览:\n${longLyrics.substring(0, 100)}...`)
  console.log('='.repeat(70))
  console.log('\n发送请求...\n')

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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        stream: false,
        max_tokens: 8192,
        temperature: 0.1,
      }),
    })

    const elapsedTime = Date.now() - startTime
    console.log(`✅ 收到响应 (耗时: ${elapsedTime}ms)`)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ API 请求失败:', errorText)
      process.exit(1)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      console.error('❌ LLM 返回空内容')
      process.exit(1)
    }

    console.log(`\n📝 LLM 响应长度: ${content.length} 字符`)
    console.log(`响应内容:\n${content.substring(0, 500)}...`)

    const result = JSON.parse(content.trim())
    console.log(`\n✅ 解析成功`)
    console.log(`tokens 数量: ${result.tokens?.length || 0}`)
    
    if (result.tokens && result.tokens.length > 0) {
      console.log(`\n✅ 成功！返回了 ${result.tokens.length} 个 tokens`)
      console.log(`前5个 tokens:`)
      result.tokens.slice(0, 5).forEach((t: any, i: number) => {
        console.log(`  [${i+1}] ${t.word} (${t.level})`)
      })
    } else {
      console.warn(`\n⚠️ tokens 数组为空！`)
    }
  } catch (error) {
    console.error('❌ 测试失败:', error)
    process.exit(1)
  }
}

testLongText()

