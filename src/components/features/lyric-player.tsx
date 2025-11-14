'use client'

import { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AudioPlayer } from './audio-player'
import { parseLyric, getCurrentLyricIndex, type LyricLine } from '@/lib/utils/lyric-parser'
import { checkLoginStatus } from '@/lib/utils/login-status'
import { getSongUrlDirect } from '@/lib/api/netease-direct'
import { WordInfo, PhraseInfo, JLPTLevel } from '@/lib/utils/jlpt-analyzer'
import { SongVocabList } from './song-vocab-list'
import { FileText } from 'lucide-react'

interface LyricPlayerProps {
  song: {
    id: number
    name: string
    artist: string
  }
  lyric: string
  tlyric?: string
  audioUrl?: string
}

export function LyricPlayer({ song, lyric, tlyric, audioUrl: initialAudioUrl }: LyricPlayerProps) {
  const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([])
  const [currentTime, setCurrentTime] = useState(0)
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const lyricContainerRef = useRef<HTMLDivElement>(null)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | undefined>(initialAudioUrl)
  const [loadingAudio, setLoadingAudio] = useState(false)
  const [wordLevels, setWordLevels] = useState<WordInfo[]>([])
  const [phrases, setPhrases] = useState<PhraseInfo[]>([])
  const [showVocabList, setShowVocabList] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)

  // 检查登录状态并获取音频URL
  useEffect(() => {
    const checkStatusAndGetAudio = async () => {
      const status = await checkLoginStatus()
      setIsLoggedIn(status.isLoggedIn)
      
      // 如果初始没有audioUrl，或者需要重新获取（前端直接调用3000端口，浏览器自动携带cookie）
      // 注意：即使有 initialAudioUrl，也重新获取以确保获取完整版本（浏览器自动携带cookie）
      if (song.id) {
        setLoadingAudio(true)
        try {
          // 先尝试使用 v1 接口获取高质量音频
          let url = await getSongUrlDirect(song.id, true)
          // 如果 v1 接口失败，尝试原接口
          if (!url) {
            url = await getSongUrlDirect(song.id, false)
          }
          if (url) {
            setAudioUrl(url)
          } else if (initialAudioUrl) {
            // 如果获取失败但存在初始URL，使用初始URL（可能是缓存）
            setAudioUrl(initialAudioUrl)
          }
        } catch (error) {
          console.error('获取音频URL失败:', error)
          // 如果获取失败但存在初始URL，使用初始URL
          if (initialAudioUrl) {
            setAudioUrl(initialAudioUrl)
          }
        } finally {
          setLoadingAudio(false)
        }
      }
    }
    checkStatusAndGetAudio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id])

  useEffect(() => {
    if (lyric) {
      const parsed = parseLyric(lyric)
      setParsedLyrics(parsed)
    }
  }, [lyric])

  // 不再需要初始化分析器，直接使用 API

  // 使用 ref 来防止重复调用
  const analyzingRef = useRef(false)
  const lastLyricRef = useRef<string>('')

  // 使用大模型分析整个歌词
  useEffect(() => {
    const analyzeLyrics = async () => {
      // 防止重复调用
      if (analyzingRef.current) {
        console.log('⚠️ 分析正在进行中，跳过重复调用')
        return
      }

      // 检查歌词是否改变
      if (!lyric || parsedLyrics.length === 0) {
        return
      }

      // 检查是否与上次分析的歌词相同
      const fullText = parsedLyrics.map(line => line.text).join('\n')
      if (lastLyricRef.current === fullText) {
        console.log('⚠️ 歌词未改变，跳过重复分析')
        return
      }

      analyzingRef.current = true
      lastLyricRef.current = fullText
      setAnalyzing(true)
      
      try {
        console.log('开始使用大模型分析整个歌词...')
        console.log('歌词行数:', parsedLyrics.length)
        console.log('合并后文本长度:', fullText.length)
        console.log('合并后文本前200字符:', fullText.substring(0, 200))
        
        // 直接调用 LLM API，不通过 Next.js API 路由
        const { analyzeLyricsWithLLM } = await import('@/lib/utils/llm-analyzer')
        const data = await analyzeLyricsWithLLM(fullText)
        console.log('大模型分析结果:', data)
        console.log('tokens数量:', data.tokens?.length || 0)
        console.log('生词数量:', data.newWords?.length || 0)
        
        if (!data.tokens || data.tokens.length === 0) {
          console.warn('⚠️ 大模型返回了空的分词结果，可能的原因：')
          console.warn('1. 歌词文本为空或格式不正确')
          console.warn('2. LLM API 返回格式不正确')
          console.warn('3. 需要检查 LLM 的 prompt 设置')
          console.warn('4. LLM API Key 可能未配置（检查 NEXT_PUBLIC_LLM_API_KEY）')
          console.warn('原始歌词文本长度:', fullText.length)
          console.warn('原始歌词前100字符:', fullText.substring(0, 100))
        }
        
        // 将结果转换为 WordInfo 格式，并添加行索引
        const allWords: WordInfo[] = []
        
        // 使用清理后的歌词来映射位置
        const cleanedLyrics = data.cleanedLyrics || fullText
        
        // 构建清理后歌词的行索引映射
        const cleanedLines = cleanedLyrics.split('\n')
        const cleanedLineStarts: number[] = []
        let cleanedPos = 0
        cleanedLines.forEach((line) => {
          cleanedLineStarts.push(cleanedPos)
          cleanedPos += line.length + 1 // +1 for newline
        })
        
        // 为每个 token 分配行索引和相对位置
        data.tokens.forEach((token: any) => {
          // token 的 startIndex 和 endIndex 是基于清理后的歌词的
          const tokenStartInCleaned = token.startIndex
          
          // 查找 token 在清理后歌词中的行索引
          let cleanedLineIndex = 0
          for (let i = 0; i < cleanedLineStarts.length; i++) {
            const lineStart = cleanedLineStarts[i]
            const lineEnd = i < cleanedLineStarts.length - 1 
              ? cleanedLineStarts[i + 1] - 1 
              : cleanedLyrics.length
            
            if (tokenStartInCleaned >= lineStart && tokenStartInCleaned < lineEnd) {
              cleanedLineIndex = i
              break
            }
          }
          
          // 找到对应的原始歌词行（通过匹配文本内容）
          let originalLineIndex = 0
          const cleanedLineText = cleanedLines[cleanedLineIndex] || ''
          
          // 尝试在原始歌词中找到匹配的行
          for (let i = 0; i < parsedLyrics.length; i++) {
            const originalLine = parsedLyrics[i].text.trim()
            // 如果原始行包含清理后的行，或者清理后的行包含原始行，则匹配
            if (originalLine.includes(cleanedLineText) || cleanedLineText.includes(originalLine)) {
              originalLineIndex = i
              break
            }
          }
          
          // 计算在原始行中的相对位置
          const originalLine = parsedLyrics[originalLineIndex]?.text || ''
          const relativeStartInCleaned = tokenStartInCleaned - cleanedLineStarts[cleanedLineIndex]
          
          // 尝试在原始行中找到对应的位置
          let relativeStart = 0
          if (originalLine.includes(token.word)) {
            // 找到单词在原始行中的位置
            const wordIndex = originalLine.indexOf(token.word)
            relativeStart = wordIndex
          } else {
            // 如果找不到，使用估算位置
            relativeStart = Math.min(relativeStartInCleaned, Math.max(0, originalLine.length - token.word.length))
          }
          
          const relativeEnd = relativeStart + token.word.length
          
          allWords.push({
            word: token.word,
            reading: token.reading,
            level: (token.level || 'UNKNOWN') as JLPTLevel,
            pos: token.pos,
            meaning: token.meaning,
            startIndex: relativeStart,
            endIndex: relativeEnd,
            lineIndex: originalLineIndex,
            isNewWord: token.isNewWord || false,
          })
        })
        
        // 保存分析结果
        setWordLevels(allWords)
        setPhrases([]) // 新API不返回词组，只返回单词
        
        console.log(`分析完成: 找到 ${allWords.length} 个单词, ${data.newWords?.length || 0} 个生词`)
        console.log('级别分布:', data.summary?.levelDistribution)
        if (allWords.length > 0) {
          console.log('单词示例（前5个）:', allWords.slice(0, 5).map(w => `${w.word}(${w.level}, 生词:${w.isNewWord})`))
        }
      } catch (error) {
        console.error('Failed to analyze lyrics:', error)
        // 分析失败时，重置 ref，允许重试（但保留 lastLyricRef 避免立即重试）
        analyzingRef.current = false
        setWordLevels([])
        setPhrases([])
      } finally {
        analyzingRef.current = false
        setAnalyzing(false)
      }
    }
    
    analyzeLyrics()
  }, [lyric, parsedLyrics]) // 移除 analyzer 依赖，因为它不需要触发重新分析

  useEffect(() => {
    const index = getCurrentLyricIndex(parsedLyrics, currentTime)
    setCurrentIndex(index)
    setHighlightedIndex(index)

    // 自动滚动到当前歌词
    if (index >= 0 && lyricContainerRef.current) {
      const lyricElement = lyricContainerRef.current.children[index] as HTMLElement
      if (lyricElement) {
        const container = lyricContainerRef.current
        const containerRect = container.getBoundingClientRect()
        const elementRect = lyricElement.getBoundingClientRect()
        
        // 计算元素相对于容器的位置
        const elementTop = elementRect.top - containerRect.top + container.scrollTop
        const elementBottom = elementTop + elementRect.height
        const visibleTop = container.scrollTop
        const visibleBottom = visibleTop + container.clientHeight
        
        // 定义滚动边距（从容器顶部开始，留出一些空间）
        const scrollMargin = 30 // 距离容器顶部的边距
        
        // 如果元素不在可见区域内，或者太靠近顶部/底部，则滚动
        // 让当前歌词显示在容器的顶部区域，而不是中间，避免被页面其他元素遮挡
        const isAboveVisible = elementTop < visibleTop + scrollMargin
        const isBelowVisible = elementBottom > visibleBottom - scrollMargin
        
        if (isAboveVisible || isBelowVisible) {
          // 滚动到元素位置，让歌词显示在容器顶部附近（留出边距）
          // 使用 requestAnimationFrame 确保在 DOM 更新后滚动
          requestAnimationFrame(() => {
            container.scrollTo({
              top: elementTop - scrollMargin,
          behavior: 'smooth',
            })
        })
        }
      }
    }
  }, [currentTime, parsedLyrics])

  const handleTimeUpdate = (time: number) => {
    setCurrentTime(time)
  }

  const handleLyricClick = (lyricTime: number) => {
    // 点击歌词跳转到对应时间
    const audio = document.querySelector('audio') as HTMLAudioElement
    if (audio) {
      audio.currentTime = lyricTime
      setCurrentTime(lyricTime)
    }
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* 播放器 */}
      {loadingAudio ? (
        <Card className="w-full">
          <CardContent className="p-4 text-center text-muted-foreground">
            <p>正在获取音频...</p>
          </CardContent>
        </Card>
      ) : audioUrl ? (
        <AudioPlayer
          audioUrl={audioUrl}
          songName={song.name}
          artist={song.artist}
          onTimeUpdate={handleTimeUpdate}
        />
      ) : (
        <Card className="w-full">
          <CardContent className="p-4 text-center text-muted-foreground">
            <p>⚠️ 无法获取音频，但歌词功能正常</p>
            <p className="text-xs mt-2">
              {isLoggedIn 
                ? '提示：该歌曲可能需要VIP权限或存在版权限制'
                : '提示：完整音频需要登录网易云账号，请点击右上角登录'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 单词列表 */}
      {showVocabList && (
        <SongVocabList
          song={song}
          words={wordLevels}
          phrases={phrases}
          onClose={() => setShowVocabList(false)}
        />
      )}

      {/* 歌词显示 */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
          <CardTitle>{song.name}</CardTitle>
          <p className="text-sm text-muted-foreground">{song.artist}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowVocabList(true)}
              disabled={wordLevels.length === 0}
            >
              <FileText className="h-4 w-4 mr-2" />
              单词列表 ({wordLevels.length})
            </Button>
          </div>
          {analyzing && (
            <p className="text-xs text-muted-foreground mt-2">
              正在分析歌词中的单词...
            </p>
          )}
        </CardHeader>
        <CardContent className="p-4">
          {parsedLyrics.length > 0 ? (
            <div
              ref={lyricContainerRef}
              className="space-y-2 max-h-96 overflow-y-auto overflow-x-hidden px-4 py-2"
            >
              {parsedLyrics.map((line, index) => {
                // 渲染带分级的歌词
                const renderLyricWithLevels = (text: string) => {
                  // 找到属于当前行的单词和词组（使用lineIndex匹配）
                  const lineWords = wordLevels
                    .filter(w => w.lineIndex === index)
                    .map(w => ({ ...w }))
                  
                  const linePhrases = phrases
                    .filter(p => p.lineIndex === index)
                    .map(p => ({ ...p }))

                  // 按位置排序
                  let allItems: Array<(WordInfo & { type: 'word' }) | (PhraseInfo & { type: 'phrase' })> = [
                    ...lineWords.map(w => ({ ...w, type: 'word' as const })),
                    ...linePhrases.map(p => ({ ...p, type: 'phrase' as const })),
                  ].sort((a, b) => {
                    // 先按位置排序
                    if (a.startIndex !== b.startIndex) {
                      return a.startIndex - b.startIndex
                    }
                    // 如果位置相同，优先显示更长的（词组优先于单词）
                    return b.endIndex - a.endIndex
                  })

                  // 去重：移除重叠的单词，保留最长的
                  // 使用更简单的方法：按位置和长度排序后，移除重叠的
                  const uniqueItems: typeof allItems = []
                  for (const item of allItems) {
                    // 检查是否与已添加的项目重叠
                    const overlaps = uniqueItems.some(existing => {
                      // 检查是否有重叠
                      return !(
                        item.endIndex <= existing.startIndex || 
                        item.startIndex >= existing.endIndex
                      )
                    })
                    
                    if (!overlaps) {
                      uniqueItems.push(item)
                    } else {
                      // 如果重叠，检查是否应该替换已存在的项目
                      const overlapIndex = uniqueItems.findIndex(existing => {
                        return !(
                          item.endIndex <= existing.startIndex || 
                          item.startIndex >= existing.endIndex
                        )
                      })
                      
                      if (overlapIndex >= 0) {
                        const existing = uniqueItems[overlapIndex]
                        // 如果当前项目更长，替换已存在的
                        if (item.endIndex - item.startIndex > existing.endIndex - existing.startIndex) {
                          uniqueItems[overlapIndex] = item
                        }
                      }
                    }
                  }
                  allItems = uniqueItems

                  // 再次排序（去重后可能顺序改变）
                  allItems.sort((a, b) => a.startIndex - b.startIndex)

                  if (allItems.length === 0) {
                    return <span>{text}</span>
                  }

                  const elements: JSX.Element[] = []
                  let lastIndex = 0

                  allItems.forEach((item, itemIndex) => {
                    // 确保不重叠：如果当前项目在前一个项目之前或重叠，跳过
                    if (item.startIndex < lastIndex) {
                      return // 跳过重叠的项目
                    }

                    // 添加前面的文本
                    if (item.startIndex > lastIndex) {
                      elements.push(
                        <span key={`text-${itemIndex}`}>
                          {text.substring(lastIndex, item.startIndex)}
                        </span>
                      )
                    }

                    // 添加单词/词组，显示难度级别和生词标记
                    const wordText = item.type === 'word' ? item.word : item.phrase
                    const wordInfo = item.type === 'word' 
                      ? lineWords.find(w => w.word === wordText && w.startIndex === item.startIndex)
                      : undefined

                    // 根据难度级别和是否为生词设置样式
                    const isNewWord = wordInfo?.isNewWord || false
                    const level = wordInfo?.level || 'UNKNOWN'
                    
                    // 难度级别颜色映射
                    const levelColors: Record<string, { bg: string; text: string; border: string }> = {
                      'N1': { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-400' },
                      'N2': { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-400' },
                      'N3': { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-400' },
                      'N4': { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-400' },
                      'N5': { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-400' },
                      'BEGINNER': { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-400' },
                      'INTERMEDIATE': { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-400' },
                      'ADVANCED': { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-400' },
                      'UNKNOWN': { bg: 'bg-gray-100', text: 'text-gray-800', border: 'border-gray-400' },
                    }
                    
                    const colors = levelColors[level] || levelColors['UNKNOWN']
                    
                    // 生词使用更醒目的样式
                    const baseClasses = isNewWord
                      ? `inline-block px-1.5 py-0.5 rounded font-semibold border-2 ${colors.bg} ${colors.text} ${colors.border} hover:opacity-80 cursor-default`
                      : `inline-block px-1 rounded border ${colors.bg} ${colors.text} ${colors.border} hover:opacity-80 cursor-default`
                    
                    // 构建提示信息
                    const tooltipParts = [
                      wordText,
                      wordInfo?.reading && `読み: ${wordInfo.reading}`,
                      wordInfo?.meaning && `意味: ${wordInfo.meaning}`,
                      wordInfo?.pos && `品詞: ${wordInfo.pos}`,
                      `レベル: ${level}`,
                      isNewWord && '⭐ 生词',
                    ].filter(Boolean)
                    
                    elements.push(
                      <span
                        key={`word-${index}-${itemIndex}-${item.startIndex}`}
                        className={baseClasses}
                        title={tooltipParts.join('\n')}
                      >
                        {wordText}
                        {isNewWord && <span className="ml-1 text-xs">⭐</span>}
                        <span className="ml-1 text-xs opacity-70">{level}</span>
                      </span>
                    )

                    lastIndex = Math.max(lastIndex, item.endIndex)
                  })

                  // 添加剩余的文本
                  if (lastIndex < text.length) {
                    elements.push(
                      <span key="text-end">{text.substring(lastIndex)}</span>
                    )
                  }

                  return <>{elements}</>
                }

                return (
                <div
                  key={`${line.time}-${index}`}
                  onClick={() => handleLyricClick(line.time)}
                  className={`
                      p-3 rounded-md cursor-pointer transition-all
                    ${index === highlightedIndex
                        ? 'bg-primary text-primary-foreground font-semibold text-base'
                        : 'hover:bg-muted text-sm'
                    }
                  `}
                    style={{
                      wordBreak: 'break-word',
                      overflowWrap: 'break-word',
                      maxWidth: '100%',
                    }}
                >
                    <div className="break-words whitespace-normal">
                      {renderLyricWithLevels(line.text)}
                    </div>
                  {tlyric && (
                      <div className="opacity-75 mt-1 break-words whitespace-normal text-xs">
                      {parseLyric(tlyric).find(l => 
                        Math.abs(l.time - line.time) < 0.5
                      )?.text || ''}
                    </div>
                  )}
                </div>
                )
              })}
            </div>
          ) : (
            <div className="p-4 text-center text-muted-foreground">
              {lyric ? '歌词格式不正确' : '暂无歌词'}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

