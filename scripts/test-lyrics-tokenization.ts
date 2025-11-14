/**
 * 测试歌词分词功能
 * 使用实际的歌词文本测试
 */

const testLyricsForTokenize = `作词 : あいみょん

作曲 : あいみょん

言葉足らずの愛を

愛を貴方へ

私は決して今を

今を憎んではいない

歪んだ雲が空を

空を濁して

私の夢は全て

全て置いてきたの

命ある日々

静かに誰かを

愛した日々

空が晴れたら

愛を　愛を伝えて

涙は明日の為

新しい花の種

恋に焦がれた人は

人は　天の上

いつかあの場所で強く

強く手を結び抱いて

緑ゆれてる

貴方の声が聴こえた気がする

空が晴れたら

逢い`

interface Token {
  surface: string
  reading?: string
  pos?: string
  baseForm?: string
  startIndex: number
  endIndex: number
}

/**
 * 测试分词 API
 */
async function testTokenizeAPI(text: string): Promise<Token[]> {
  const ports = [3001, 3000]
  let lastError: Error | null = null

  for (const port of ports) {
    try {
      const baseUrl = `http://localhost:${port}`
      const response = await fetch(`${baseUrl}/api/tokenize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })

      if (response.ok) {
        const data = await response.json()
        return data.tokens || []
      } else {
        const error = await response.json().catch(() => ({}))
        lastError = new Error(`API failed: ${response.status} - ${JSON.stringify(error)}`)
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      continue
    }
  }

  throw lastError || new Error('API not available')
}

/**
 * 测试歌词分析 API
 */
async function testAnalyzeLyricsAPI(lyrics: string) {
  const ports = [3001, 3000]
  let lastError: Error | null = null

  for (const port of ports) {
    try {
      const baseUrl = `http://localhost:${port}`
      const response = await fetch(`${baseUrl}/api/analyze-lyrics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lyrics }),
      })

      if (response.ok) {
        const data = await response.json()
        return data
      } else {
        const error = await response.json().catch(() => ({}))
        lastError = new Error(`API failed: ${response.status} - ${JSON.stringify(error)}`)
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      continue
    }
  }

  throw lastError || new Error('API not available')
}

/**
 * 格式化输出分词结果
 */
function formatTokensForLyrics(tokens: Token[], label: string) {
  console.log(`\n${'='.repeat(70)}`)
  console.log(`${label}`)
  console.log(`${'='.repeat(70)}`)
  console.log(`分词数量: ${tokens.length}`)
  
  if (tokens.length === 0) {
    console.log('⚠️ 没有分词结果')
    return
  }
  
  console.log(`\n前20个分词结果:`)
  tokens.slice(0, 20).forEach((token, index) => {
    console.log(`  [${index + 1}] ${token.surface}`)
    if (token.reading) {
      console.log(`      読み: ${token.reading}`)
    }
    if (token.pos) {
      console.log(`      品詞: ${token.pos}`)
    }
    console.log(`      位置: [${token.startIndex}, ${token.endIndex})`)
  })
  
  if (tokens.length > 20) {
    console.log(`\n... 还有 ${tokens.length - 20} 个词`)
  }
  
  // 显示完整的分词结果（前100个词）
  const segments = tokens.slice(0, 100).map(t => t.surface).join(' | ')
  console.log(`\n分词结果（前100个）: ${segments}`)
}

/**
 * 主测试函数
 */
async function mainForLyricsTokenize() {
  console.log('🧪 开始测试歌词分词功能...')
  console.log(`测试歌词长度: ${testLyricsForTokenize.length} 字符`)
  console.log(`测试歌词前200字符:\n${testLyricsForTokenize.substring(0, 200)}`)
  
  // 清理歌词：移除元数据行
  const cleanedLyrics = testLyricsForTokenize
    .split('\n')
    .filter(line => {
      const trimmed = line.trim()
      // 过滤掉空行和元数据行（包含 : 的行）
      return trimmed.length > 0 && !trimmed.includes(':')
    })
    .join('\n')
  
  console.log(`\n清理后歌词长度: ${cleanedLyrics.length} 字符`)
  console.log(`清理后歌词:\n${cleanedLyrics.substring(0, 300)}`)
  
  // 测试1: 基础分词 API
  console.log(`\n${'='.repeat(70)}`)
  console.log('测试1: 基础分词 API (/api/tokenize)')
  console.log(`${'='.repeat(70)}`)
  
  try {
    // 测试第一行歌词
    const firstLine = cleanedLyrics.split('\n')[0] || cleanedLyrics.substring(0, 50)
    console.log(`\n测试文本: "${firstLine}"`)
    
    const tokens = await testTokenizeAPI(firstLine)
    formatTokensForLyrics(tokens, '基础分词结果')
  } catch (error) {
    console.error('❌ 基础分词测试失败:', error)
  }
  
  // 测试2: 歌词分析 API
  console.log(`\n${'='.repeat(70)}`)
  console.log('测试2: 歌词分析 API (/api/analyze-lyrics)')
  console.log(`${'='.repeat(70)}`)
  
  try {
    console.log(`\n测试完整歌词（清理后）...`)
    const result = await testAnalyzeLyricsAPI(cleanedLyrics)
    
    console.log(`\n✅ 分析成功`)
    console.log(`  - tokens 数量: ${result.tokens?.length || 0}`)
    console.log(`  - 生词数量: ${result.newWords?.length || 0}`)
    console.log(`  - 使用方法: ${result.method}`)
    
    if (result.tokens && result.tokens.length > 0) {
      console.log(`\n前10个 tokens:`)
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
      console.warn(`\n⚠️ tokens 数组为空！`)
      console.warn(`这可能表示 LLM 返回了空结果或格式不正确`)
    }
    
    if (result.summary) {
      console.log(`\n📊 统计信息:`)
      console.log(`  - 总词数: ${result.summary.totalWords}`)
      console.log(`  - 生词数: ${result.summary.newWordsCount}`)
      console.log(`  - 级别分布:`, result.summary.levelDistribution)
    }
  } catch (error) {
    console.error('❌ 歌词分析测试失败:', error)
  }
  
  console.log(`\n${'='.repeat(70)}`)
  console.log('测试完成')
  console.log(`${'='.repeat(70)}`)
}

// 运行测试
mainForLyricsTokenize().catch((error) => {
  console.error('测试执行失败:', error)
  process.exit(1)
})

