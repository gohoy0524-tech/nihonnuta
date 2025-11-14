/**
 * 详细分词测试脚本
 * 可以测试多个文本，并显示详细的分词信息
 */

interface TestCase {
  text: string
  description: string
  expected?: string[] // 预期的分词结果（可选）
}

const testCases: TestCase[] = [
  {
    text: '言葉足らず愛を',
    description: '测试复合词 "言葉足らず" 的分词',
    expected: ['言葉', '足らず', '愛', 'を'], // 或者 ['言葉足らず', '愛', 'を']
  },
  {
    text: '言葉足らず',
    description: '单独测试复合词',
    expected: ['言葉足らず'], // 或者 ['言葉', '足らず']
  },
  {
    text: '足らず',
    description: '测试 "足らず" 本身',
    expected: ['足らず'],
  },
  {
    text: '愛を',
    description: '简单测试',
    expected: ['愛', 'を'],
  },
  {
    text: '生まれた星もと違く偶然夏魔法力で',
    description: '歌词片段测试',
  },
]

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
async function testTokenize(text: string): Promise<{ tokens: Token[]; method?: string }> {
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
        return { tokens: data.tokens || [], method: data.method }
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
 * 格式化输出单个测试用例的结果
 */
function formatTestCaseResult(testCase: TestCase, tokens: Token[], method?: string) {
  console.log(`\n${'='.repeat(70)}`)
  console.log(`测试: ${testCase.description}`)
  console.log(`${'='.repeat(70)}`)
  console.log(`原文: "${testCase.text}"`)
  console.log(`分词数量: ${tokens.length}`)
  if (method) {
    console.log(`分词方法: ${method}`)
  }
  
  if (testCase.expected) {
    const actualSegments = tokens.map(t => t.surface)
    const expectedStr = testCase.expected.join(' | ')
    const actualStr = actualSegments.join(' | ')
    
    console.log(`\n预期分词: ${expectedStr}`)
    console.log(`实际分词: ${actualStr}`)
    
    // 检查是否匹配
    const matches = JSON.stringify(actualSegments) === JSON.stringify(testCase.expected)
    if (matches) {
      console.log(`✅ 分词结果与预期一致`)
    } else {
      console.log(`⚠️  分词结果与预期不一致`)
      
      // 详细比较
      console.log(`\n详细比较:`)
      const maxLen = Math.max(testCase.expected.length, actualSegments.length)
      for (let i = 0; i < maxLen; i++) {
        const expected = testCase.expected[i] || '(无)'
        const actual = actualSegments[i] || '(无)'
        const match = expected === actual ? '✅' : '❌'
        console.log(`  [${i + 1}] ${match} 预期: "${expected}" | 实际: "${actual}"`)
      }
    }
  } else {
    const segments = tokens.map(t => t.surface).join(' | ')
    console.log(`分词结果: ${segments}`)
  }

  console.log(`\n详细分词信息:`)
  tokens.forEach((token, index) => {
    const segment = testCase.text.substring(token.startIndex, token.endIndex)
    console.log(`\n  [${index + 1}] "${segment}" (位置: [${token.startIndex}, ${token.endIndex}))`)
    console.log(`      表層形: ${token.surface}`)
    if (token.reading && token.reading !== token.surface) {
      console.log(`      読み: ${token.reading}`)
    }
    if (token.pos) {
      console.log(`      品詞: ${token.pos}`)
    }
    if (token.baseForm && token.baseForm !== token.surface) {
      console.log(`      原形: ${token.baseForm}`)
    }
  })
}

/**
 * 分析分词问题
 */
function analyzeTokenization(testCase: TestCase, tokens: Token[]) {
  if (!testCase.expected) return

  const actualSegments = tokens.map(t => t.surface)
  const issues: string[] = []

  // 检查是否过度分割
  if (actualSegments.length > testCase.expected.length) {
    issues.push(`⚠️  分词过于细致 (${actualSegments.length} vs ${testCase.expected.length})`)
    
    // 尝试找出可能应该合并的词
    for (let i = 0; i < actualSegments.length - 1; i++) {
      const combined = actualSegments[i] + actualSegments[i + 1]
      if (testCase.expected.includes(combined)) {
        issues.push(`   建议合并: "${actualSegments[i]}" + "${actualSegments[i + 1]}" → "${combined}"`)
      }
    }
  }

  // 检查是否分割不足
  if (actualSegments.length < testCase.expected.length) {
    issues.push(`⚠️  分词可能不够细致 (${actualSegments.length} vs ${testCase.expected.length})`)
  }

  // 检查特定问题：助词是否被正确识别
  const particles = ['を', 'が', 'に', 'で', 'は', 'も', 'と', 'から', 'まで']
  tokens.forEach((token, index) => {
    if (particles.includes(token.surface) && token.pos && !token.pos.includes('助詞')) {
      issues.push(`⚠️  "${token.surface}" 应该是助词，但品詞是: ${token.pos}`)
    }
  })

  if (issues.length > 0) {
    console.log(`\n问题分析:`)
    issues.forEach(issue => console.log(`  ${issue}`))
  }
}

/**
 * 主测试函数
 */
async function mainDetailed() {
  console.log('开始详细分词测试...')
  console.log(`测试用例数量: ${testCases.length}`)

  // 测试 LLM 分词
  console.log('\n' + '='.repeat(70))
  console.log('使用 LLM 进行分词测试')
  console.log('='.repeat(70))
  for (const testCase of testCases) {
    try {
      const { tokens, method } = await testTokenize(testCase.text)
      formatTestCaseResult(testCase, tokens, method)
      analyzeTokenization(testCase, tokens)
    } catch (error) {
      console.error(`\n❌ LLM 测试失败: ${testCase.text}`)
      console.error(`   错误: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  console.log(`\n${'='.repeat(70)}`)
  console.log('所有测试完成')
  console.log(`${'='.repeat(70)}`)
}

// 运行测试
mainDetailed().catch((error) => {
  console.error('测试执行失败:', error)
  process.exit(1)
})

