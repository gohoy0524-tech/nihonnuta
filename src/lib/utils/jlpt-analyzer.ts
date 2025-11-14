/**
 * 日语词汇分析器
 * 使用 LLM 进行日语分词和分析
 */

export type JLPTLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'UNKNOWN'

export interface WordInfo {
  word: string
  reading?: string
  level: JLPTLevel
  pos?: string
  meaning?: string
  startIndex: number
  endIndex: number
  isPhrase?: boolean // 是否为词组
  phraseWords?: string[] // 词组包含的单词
  lineIndex?: number // 行索引（用于匹配）
  isNewWord?: boolean // 是否为生词
}

export interface PhraseInfo {
  phrase: string
  words: WordInfo[]
  level: JLPTLevel
  startIndex: number
  endIndex: number
  lineIndex?: number // 行索引（用于匹配）
}

export class JLPTAnalyzer {
  private initialized = false

  /**
   * 初始化分析器
   */
  async initialize() {
    if (this.initialized) return

    // 测试 LLM API 是否可用
    try {
      const testResponse = await fetch('/api/tokenize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'テスト' }),
      })
      
      if (testResponse.ok) {
        console.log('LLM API 可用，使用 LLM 进行分词')
      } else {
        throw new Error('LLM API not available')
      }
    } catch (error) {
      console.error('LLM API 不可用:', error)
      throw new Error('LLM API is required but not available')
    }

    console.log('分词器初始化完成（使用 LLM 分词）')
    this.initialized = true
  }

  /**
   * 分析文本，提取单词和词组
   */
  async analyze(text: string): Promise<{ words: WordInfo[]; phrases: PhraseInfo[] }> {
    if (!this.initialized) {
      throw new Error('Analyzer not initialized. Call initialize() first.')
    }

    let tokens: Array<{
      surface: string
      reading?: string
      pos: string
      baseForm?: string
      startIndex: number
      endIndex: number
    }> = []

    // 使用 LLM API
    try {
      const response = await fetch('/api/tokenize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      
      if (response.ok) {
        const data = await response.json()
        tokens = data.tokens || []
        console.log(`LLM API 返回 ${tokens.length} 个token`)
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('LLM API 请求失败:', response.status, errorData)
        throw new Error('LLM API request failed')
      }
    } catch (error) {
      console.error('LLM API failed:', error)
      throw error
    }

    const words: WordInfo[] = []

    // 需要过滤的助词和助动词列表（不需要单独记忆）
    const particlesToFilter = new Set([
      // 助动词
      'だ', 'た', 'です', 'ます', 'である', 'だろ', 'だろう',
      // 常见助词
      'つ', 'で', 'に', 'を', 'が', 'の', 'は', 'も', 'と', 'から', 'まで',
      'て', 'へ', 'より', 'ので', 'のに', 'か', 'ね', 'よ', 'な', 'さ', 'わ', 'ぞ', 'ぜ',
      // 其他常见助词
      'や', 'か', 'かも', 'でも', 'ば', 'なら', 'たら', 'けれど', 'けど',
    ])

    // 处理分词结果 - 过滤掉助词和助动词
    console.log(`处理 ${tokens.length} 个token`)
    tokens.forEach((token, idx) => {
      const word = token.surface
      const reading = token.reading
      const pos = token.pos
      
      // 只跳过空字符
      if (word.trim().length === 0) {
        console.log(`跳过空token ${idx}`)
        return
      }
      
      // 跳过明显的标点符号
      if (pos && pos.includes('記号') && /[、。，．！？：；]/.test(word)) {
        console.log(`跳过标点符号: ${word} (pos: ${pos})`)
        return
      }

      // 跳过助词（助詞）
      if (pos && pos.includes('助詞')) {
        console.log(`跳过助词: ${word} (pos: ${pos})`)
        return
      }

      // 跳过助动词（助動詞），但保留一些有意义的助动词
      if (pos && pos.includes('助動詞')) {
        if (particlesToFilter.has(word)) {
          console.log(`跳过助动词: ${word} (pos: ${pos})`)
          return
        }
      }

      // 跳过常见的单字符助词（即使词性识别不准确）
      if (word.length === 1 && particlesToFilter.has(word)) {
        console.log(`跳过单字符助词: ${word}`)
        return
      }

      // 跳过接续助词（接続助詞）
      if (pos && pos.includes('接続助詞')) {
        console.log(`跳过接续助词: ${word} (pos: ${pos})`)
        return
      }

      // 跳过终助词（終助詞）
      if (pos && pos.includes('終助詞')) {
        console.log(`跳过终助词: ${word} (pos: ${pos})`)
        return
      }

      // 所有单词都标记为 UNKNOWN（不再进行JLPT匹配）
      words.push({
        word,
        reading: reading || undefined,
        level: 'UNKNOWN',
        pos,
        meaning: undefined,
        startIndex: token.startIndex,
        endIndex: token.endIndex,
      })
    })
    
    console.log(`处理后得到 ${words.length} 个单词`)

    // 识别词组
    const phrases = this.detectPhrases(text, words)

    return { words, phrases }
  }

  /**
   * 检测词组
   */
  private detectPhrases(text: string, words: WordInfo[]): PhraseInfo[] {
    const phrases: PhraseInfo[] = []
    
    // 滑动窗口检测词组（2-4个词）
    for (let i = 0; i < words.length - 1; i++) {
      for (let len = 2; len <= Math.min(4, words.length - i); len++) {
        const phraseWords = words.slice(i, i + len)
        const phrase = phraseWords.map(w => w.word).join('')
        
        // 识别连续的名词、动词等有意义词组
        if (len === 2 && phraseWords.every(w => 
          w.pos && (
            w.pos.includes('名詞') || 
            w.pos.includes('動詞') || 
            w.pos.includes('形容詞')
          )
        )) {
          const startIndex = phraseWords[0].startIndex
          const endIndex = phraseWords[phraseWords.length - 1].endIndex
          
          phrases.push({
            phrase,
            words: phraseWords,
            level: 'UNKNOWN',
            startIndex,
            endIndex,
          })
        }
      }
    }

    // 去重（保留最长的词组）
    return phrases.filter((phrase, index) => {
      return !phrases.some((other, otherIndex) => 
        otherIndex !== index &&
        other.startIndex <= phrase.startIndex &&
        other.endIndex >= phrase.endIndex &&
        other.phrase.length > phrase.phrase.length
      )
    })
  }

  /**
   * 获取单词的JLPT级别
   */
  getWordLevel(word: string): JLPTLevel {
    return 'UNKNOWN'
  }

  /**
   * 检查是否已初始化
   */
  isInitialized(): boolean {
    return this.initialized
  }
}
