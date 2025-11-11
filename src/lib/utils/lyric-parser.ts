/**
 * LRC歌词解析器
 */

export interface LyricLine {
  time: number  // 时间（秒）
  text: string  // 歌词文本
}

/**
 * 解析LRC格式歌词
 */
export function parseLyric(lrcText: string): LyricLine[] {
  if (!lrcText) return []
  
  const lines = lrcText.split('\n')
  const lyrics: LyricLine[] = []

  for (const line of lines) {
    // 跳过空行和元数据行
    if (!line.trim() || line.startsWith('[') && !line.match(/\[\d{2}:\d{2}/)) {
      continue
    }

    // 匹配时间标签 [mm:ss.xxx] 或 [mm:ss]
    const timeRegex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]/g
    const text = line.replace(timeRegex, '').trim()

    if (!text) continue

    // 重置正则表达式
    timeRegex.lastIndex = 0
    let match
    while ((match = timeRegex.exec(line)) !== null) {
      const minutes = parseInt(match[1], 10)
      const seconds = parseInt(match[2], 10)
      const milliseconds = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0

      const time = minutes * 60 + seconds + milliseconds / 1000

      lyrics.push({
        time,
        text,
      })
    }
  }

  // 按时间排序
  lyrics.sort((a, b) => a.time - b.time)

  return lyrics
}

/**
 * 根据当前时间获取应该显示的歌词行索引
 */
export function getCurrentLyricIndex(lyrics: LyricLine[], currentTime: number): number {
  for (let i = lyrics.length - 1; i >= 0; i--) {
    if (currentTime >= lyrics[i].time) {
      return i
    }
  }
  return -1
}

