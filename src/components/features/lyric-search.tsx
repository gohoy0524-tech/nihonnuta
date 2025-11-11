'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Search, Loader2 } from 'lucide-react'
import { LyricPlayer } from './lyric-player'
import { checkLoginStatus } from '@/lib/utils/login-status'

interface LyricData {
  song: {
    id: number
    name: string
    artist: string
  }
  lyric: string
  tlyric?: string
  klyric?: string
  audioUrl?: string
}

export function LyricSearch() {
  const [songName, setSongName] = useState('')
  const [artist, setArtist] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<LyricData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [checkingLogin, setCheckingLogin] = useState(true)

  // 检查登录状态
  useEffect(() => {
    const checkStatus = async () => {
      const status = await checkLoginStatus()
      setIsLoggedIn(status.isLoggedIn)
      setCheckingLogin(false)
    }
    checkStatus()
  }, [])

  const handleSearch = async () => {
    if (!songName.trim()) {
      setError('请输入歌曲名称')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const params = new URLSearchParams({ song: songName.trim() })
      if (artist.trim()) {
        params.append('artist', artist.trim())
      }

      const response = await fetch(`/api/lyrics?${params}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || '获取歌词失败')
      }

      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取歌词失败')
      console.error('搜索失败:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleSearch()
    }
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>歌词搜索</CardTitle>
          <CardDescription>
            输入歌曲名称搜索歌词，可选择输入歌手名称进行精确匹配
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="输入歌曲名称"
              value={songName}
              onChange={(e) => setSongName(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              className="flex-1"
            />
            <Input
              placeholder="歌手名称（可选）"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              className="flex-1"
            />
            <Button 
              onClick={handleSearch} 
              disabled={loading}
              size="lg"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  搜索中...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  搜索
                </>
              )}
            </Button>
          </div>

          {error && (
            <div className="p-4 text-sm text-destructive bg-destructive/10 rounded-md">
              {error}
            </div>
          )}

          {!checkingLogin && !isLoggedIn && (
            <div className="p-4 text-sm text-amber-600 bg-amber-50 rounded-md border border-amber-200">
              <p className="font-medium">💡 提示</p>
              <p className="mt-1">当前未登录，部分歌曲可能只能获取试听版本。登录后可获取完整音频。</p>
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <LyricPlayer
          song={result.song}
          lyric={result.lyric}
          tlyric={result.tlyric}
          audioUrl={result.audioUrl}
        />
      )}
    </div>
  )
}

