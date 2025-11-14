/**
 * 测试歌词分析 API
 */

const testLyricsForAnalyze = `言葉足らず愛を
生まれた星もと違く偶然夏魔法力で`

async function testAnalyzeLyrics() {
  try {
    console.log('🧪 测试歌词分析 API...')
    console.log('测试歌词:', testLyricsForAnalyze)
    console.log('歌词长度:', testLyricsForAnalyze.length)
    
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001'
    const response = await fetch(`${baseUrl}/api/analyze-lyrics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        lyrics: testLyricsForAnalyze,
      }),
    })
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      console.error('❌ API 请求失败:', response.status)
      console.error('错误信息:', error)
      return
    }
    
    const data = await response.json()
    console.log('\n✅ API 响应成功')
    console.log('响应数据:', JSON.stringify(data, null, 2))
    console.log('\n📊 统计信息:')
    console.log('  - tokens 数量:', data.tokens?.length || 0)
    console.log('  - 生词数量:', data.newWords?.length || 0)
    console.log('  - 使用方法:', data.method)
    
    if (data.tokens && data.tokens.length > 0) {
      console.log('\n📝 前5个 tokens:')
      data.tokens.slice(0, 5).forEach((token: any, index: number) => {
        console.log(`  [${index + 1}] ${token.word} (${token.level}, 生词: ${token.isNewWord})`)
      })
    } else {
      console.warn('\n⚠️ tokens 数组为空！')
      console.warn('这可能表示：')
      console.warn('  1. LLM 返回的格式不正确')
      console.warn('  2. Prompt 需要调整')
      console.warn('  3. LLM API 配置有问题')
    }
    
    if (data.summary) {
      console.log('\n📈 级别分布:')
      Object.entries(data.summary.levelDistribution || {}).forEach(([level, count]) => {
        console.log(`  - ${level}: ${count}`)
      })
    }
  } catch (error) {
    console.error('❌ 测试失败:', error)
  }
}

testAnalyzeLyrics()

