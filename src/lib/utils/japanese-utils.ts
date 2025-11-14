/**
 * 日语工具函数
 */

/**
 * 将平假名转换为片假名
 */
export function hiraganaToKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (match) => {
    const char = match.charCodeAt(0)
    return String.fromCharCode(char + 0x60) // 平假名到片假名的偏移量
  })
}

/**
 * 检查字符串是否包含平假名
 */
export function hasHiragana(text: string): boolean {
  return /[\u3041-\u3096]/.test(text)
}

/**
 * 检查字符串是否包含片假名
 */
export function hasKatakana(text: string): boolean {
  return /[\u30A1-\u30F6]/.test(text)
}

/**
 * 将片假名转换为平假名
 */
export function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (match) => {
    const char = match.charCodeAt(0)
    return String.fromCharCode(char - 0x60) // 片假名到平假名的偏移量
  })
}

/**
 * 标准化读音：确保返回平假名
 * 如果reading是片假名，转换为平假名；如果已经是平假名，保持不变
 */
export function normalizeReading(reading?: string): string | undefined {
  if (!reading) return undefined
  
  // 如果包含片假名，转换为平假名
  if (hasKatakana(reading)) {
    return katakanaToHiragana(reading)
  }
  
  // 如果已经是平假名，直接返回
  if (hasHiragana(reading)) {
    return reading
  }
  
  // 其他情况直接返回
  return reading
}

