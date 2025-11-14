/**
 * 翻译工具
 * 使用 LLM 进行日语单词翻译
 */

interface TranslationResult {
  meaning?: string
  kana?: string[]
  error?: string
}

/**
 * 使用 LLM 获取日语单词的翻译
 */
export async function translateWord(word: string, reading?: string): Promise<TranslationResult> {
  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ word, reading }),
    })

    if (!response.ok) {
      // API 错误时返回空结果（不报错）
      return {}
    }

    const data = await response.json()
    
    // 返回结果（可能为空）
    return { 
      meaning: data.meaning || undefined,
      kana: data.kana || undefined,
    }
  } catch (error) {
    // 网络错误时也返回空结果（不报错）
    console.warn('Translation request failed:', error)
    return {}
  }
}

/**
 * 批量翻译单词（带缓存）
 */
const translationCache = new Map<string, TranslationResult>()

export async function translateWordWithCache(word: string, reading?: string): Promise<TranslationResult | undefined> {
  const cacheKey = `${word}|${reading || ''}`
  
  // 检查缓存
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)
  }
  
  // 翻译
  const result = await translateWord(word, reading)
  
  if (result.meaning || result.kana) {
    translationCache.set(cacheKey, result)
    return result
  }
  
  return undefined
}
