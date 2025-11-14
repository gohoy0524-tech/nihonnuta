'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BookOpen, Download, Trash2, Star, StarOff } from 'lucide-react'
import { VocabStorage, VocabItem } from '@/lib/utils/vocab-storage'
import { JLPTLevel } from '@/lib/utils/jlpt-analyzer'

interface VocabCollectorProps {
  word?: string
  reading?: string
  level: JLPTLevel
  meaning?: string
  pos?: string
  isPhrase?: boolean
  phraseWords?: string[]
  onCollect?: () => void
}

export function VocabCollector({
  word = '',
  reading,
  level,
  meaning,
  pos,
  isPhrase = false,
  phraseWords,
  onCollect,
}: VocabCollectorProps) {
  const [isCollected, setIsCollected] = useState(false)
  const [storage] = useState(() => new VocabStorage())

  useEffect(() => {
    const items = storage.getAllWords()
    const exists = items.some(
      item => item.word === word && item.isPhrase === isPhrase
    )
    setIsCollected(exists)
  }, [word, isPhrase, storage])

  const handleToggle = () => {
    if (isCollected) {
      storage.removeWord(word, isPhrase)
      setIsCollected(false)
    } else {
      storage.addWord({
        word,
        reading,
        level,
        meaning,
        pos,
        startIndex: 0,
        endIndex: word.length,
        isPhrase,
        phraseWords,
      })
      setIsCollected(true)
      onCollect?.()
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleToggle}
      className="h-6 w-6 p-0"
      title={isCollected ? '取消收藏' : '收藏单词'}
    >
      {isCollected ? (
        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
      ) : (
        <StarOff className="h-4 w-4" />
      )}
    </Button>
  )
}

interface VocabManagerProps {
  onClose?: () => void
}

export function VocabManager({ onClose }: VocabManagerProps) {
  const [storage] = useState(() => new VocabStorage())
  const [words, setWords] = useState<VocabItem[]>([])
  const [filterLevel, setFilterLevel] = useState<JLPTLevel | 'ALL'>('ALL')
  const [stats, setStats] = useState(storage.getStats())

  useEffect(() => {
    loadWords()
  }, [filterLevel])

  const loadWords = () => {
    const items = storage.getWordsByLevel(filterLevel)
    setWords(items)
    setStats(storage.getStats())
  }

  const handleRemove = (word: string, isPhrase: boolean) => {
    storage.removeWord(word, isPhrase)
    loadWords()
  }

  const handleExportCSV = () => {
    const csv = storage.exportToCSV()
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `nihonnuta-vocab-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  const handleExportToAnki = async () => {
    const items = storage.getAllWords()
    const success = await storage.addToAnki(items)
    if (success) {
      alert('成功添加到Anki！')
    } else {
      alert('添加失败。请确保AnkiConnect已安装并运行在 http://localhost:8765')
    }
  }

  const levelColors: Partial<Record<JLPTLevel, string>> = {
    N1: 'bg-red-100 text-red-800 border-red-300',
    N2: 'bg-orange-100 text-orange-800 border-orange-300',
    N3: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    N4: 'bg-green-100 text-green-800 border-green-300',
    N5: 'bg-blue-100 text-blue-800 border-blue-300',
    BEGINNER: 'bg-purple-100 text-purple-800 border-purple-300',
    INTERMEDIATE: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    ADVANCED: 'bg-pink-100 text-pink-800 border-pink-300',
    UNKNOWN: 'bg-gray-100 text-gray-800 border-gray-300',
  }

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            词汇收藏 ({stats.total})
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4 mr-2" />
              导出CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportToAnki}>
              <Download className="h-4 w-4 mr-2" />
              导出到Anki
            </Button>
            {onClose && (
              <Button variant="ghost" size="sm" onClick={onClose}>
                关闭
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* 统计信息 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-sm text-muted-foreground">总计</div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-2xl font-bold">{stats.words}</div>
            <div className="text-sm text-muted-foreground">单词</div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-2xl font-bold">{stats.phrases}</div>
            <div className="text-sm text-muted-foreground">词组</div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-2xl font-bold">{stats.byMastery.mastered}</div>
            <div className="text-sm text-muted-foreground">已掌握</div>
          </div>
        </div>

        {/* 筛选 */}
        <div className="flex gap-2 mb-4 flex-wrap">
          <Button
            variant={filterLevel === 'ALL' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilterLevel('ALL')}
          >
            全部
          </Button>
          {(['N1', 'N2', 'N3', 'N4', 'N5'] as JLPTLevel[]).map(level => (
            <Button
              key={level}
              variant={filterLevel === level ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilterLevel(level)}
              className={levelColors[level]}
            >
              {level} ({stats.byLevel[level]})
            </Button>
          ))}
        </div>

        {/* 词汇列表 */}
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {words.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              暂无收藏的词汇
            </div>
          ) : (
            words.map((item, index) => (
              <div
                key={`${item.word}-${index}`}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{item.word}</span>
                    {item.reading && (
                      <span className="text-sm text-muted-foreground">
                        ({item.reading})
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 text-xs rounded border ${levelColors[item.level]}`}
                    >
                      {item.level}
                    </span>
                    {item.isPhrase && (
                      <span className="px-2 py-0.5 text-xs bg-purple-100 text-purple-800 rounded">
                        词组
                      </span>
                    )}
                  </div>
                  {item.meaning && (
                    <div className="text-sm text-muted-foreground mt-1">
                      {item.meaning}
                    </div>
                  )}
                  {item.phraseWords && (
                    <div className="text-xs text-muted-foreground mt-1">
                      包含: {item.phraseWords.join(' + ')}
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemove(item.word, item.isPhrase)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}

