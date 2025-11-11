'use client'

import { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AudioPlayer } from './audio-player'
import { parseLyric, getCurrentLyricIndex, type LyricLine } from '@/lib/utils/lyric-parser'
import { checkLoginStatus } from '@/lib/utils/login-status'
import { getSongUrlDirect } from '@/lib/api/netease-direct'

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

  useEffect(() => {
    const index = getCurrentLyricIndex(parsedLyrics, currentTime)
    setCurrentIndex(index)
    setHighlightedIndex(index)

    // 自动滚动到当前歌词
    if (index >= 0 && lyricContainerRef.current) {
      const lyricElement = lyricContainerRef.current.children[index] as HTMLElement
      if (lyricElement) {
        const container = lyricContainerRef.current
        const containerTop = container.scrollTop
        const containerHeight = container.clientHeight
        const elementTop = lyricElement.offsetTop
        const elementHeight = lyricElement.offsetHeight
        
        // 计算元素在容器中的位置
        const elementBottom = elementTop + elementHeight
        const visibleTop = containerTop
        const visibleBottom = containerTop + containerHeight
        
        // 如果元素不在可见区域内，或者太靠近边缘，则滚动
        if (elementTop < visibleTop + 80 || elementBottom > visibleBottom - 80) {
          // 滚动到元素位置，留出足够的边距（80px）
          container.scrollTo({
            top: elementTop - containerHeight / 2 + elementHeight / 2,
            behavior: 'smooth',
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

      {/* 歌词显示 */}
      <Card>
        <CardHeader>
          <CardTitle>{song.name}</CardTitle>
          <p className="text-sm text-muted-foreground">{song.artist}</p>
        </CardHeader>
        <CardContent className="p-4">
          {parsedLyrics.length > 0 ? (
            <div
              ref={lyricContainerRef}
              className="space-y-2 max-h-96 overflow-y-auto overflow-x-hidden px-4 py-2"
            >
              {parsedLyrics.map((line, index) => (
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
                  <div className="break-words whitespace-normal">{line.text}</div>
                  {tlyric && (
                    <div className="opacity-75 mt-1 break-words whitespace-normal text-xs">
                      {parseLyric(tlyric).find(l => 
                        Math.abs(l.time - line.time) < 0.5
                      )?.text || ''}
                    </div>
                  )}
                </div>
              ))}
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

