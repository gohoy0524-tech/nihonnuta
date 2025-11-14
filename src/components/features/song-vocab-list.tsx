'use client'

import { useState, useMemo, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Download, X, BookOpen } from 'lucide-react'
import { WordInfo, PhraseInfo, JLPTLevel } from '@/lib/utils/jlpt-analyzer'
import { VocabStorage } from '@/lib/utils/vocab-storage'
import { normalizeReading } from '@/lib/utils/japanese-utils'
import { translateWord } from '@/lib/utils/translation'

interface SongVocabListProps {
  song: {
    id: number
    name: string
    artist: string
  }
  words: WordInfo[]
  phrases: PhraseInfo[]
  onClose?: () => void
}

interface WordWithTranslation extends WordInfo {
  katakanaReading?: string
  meaning?: string
  kanaReadings?: string[] // 从 Supabase 获取的假名读音数组
  translating?: boolean
}

export function SongVocabList({ song, words, phrases, onClose }: SongVocabListProps) {
  const [storage] = useState(() => new VocabStorage())
  const [wordsWithTranslation, setWordsWithTranslation] = useState<Map<string, WordWithTranslation>>(new Map())
  const [translating, setTranslating] = useState(false)

  // 合并单词和词组，去重，优先显示生词
  const allItems = useMemo(() => {
    const wordMap = new Map<string, WordInfo>()
    
    // 添加所有单词
    words.forEach(word => {
      const key = word.word
      if (!wordMap.has(key)) {
        wordMap.set(key, word)
      }
    })
    
    // 添加词组中的单词
    phrases.forEach(phrase => {
      phrase.words.forEach(word => {
        const key = word.word
        if (!wordMap.has(key)) {
          wordMap.set(key, word)
        }
      })
    })
    
    // 排序：生词优先，然后按难度级别，最后按字母顺序
    const levelOrder: Record<string, number> = {
      'N1': 1,
      'N2': 2,
      'N3': 3,
      'N4': 4,
      'N5': 5,
      'ADVANCED': 1,
      'INTERMEDIATE': 3,
      'BEGINNER': 5,
      'UNKNOWN': 6,
    }
    
    return Array.from(wordMap.values()).sort((a, b) => {
      // 生词优先
      if (a.isNewWord !== b.isNewWord) {
        return a.isNewWord ? -1 : 1
      }
      // 按难度级别排序
      const aLevel = levelOrder[a.level] || 6
      const bLevel = levelOrder[b.level] || 6
      if (aLevel !== bLevel) {
        return aLevel - bLevel
      }
      // 最后按字母顺序
      return a.word.localeCompare(b.word)
    })
  }, [words, phrases])
  
  // 分离生词和常见词
  const newWords = useMemo(() => allItems.filter(w => w.isNewWord), [allItems])
  const commonWords = useMemo(() => allItems.filter(w => !w.isNewWord), [allItems])

  // 初始化单词数据（添加片假名读音）
  useEffect(() => {
    const initialMap = new Map<string, WordWithTranslation>()
    
    allItems.forEach(word => {
      const katakanaReading = normalizeReading(word.reading)
      initialMap.set(word.word, {
        ...word,
        katakanaReading,
        meaning: word.meaning,
        translating: false,
      })
    })
    
    setWordsWithTranslation(initialMap)
  }, [allItems])

  // 批量翻译单词
  useEffect(() => {
    let cancelled = false
    
    const translateAll = async () => {
      if (allItems.length === 0) return
      
      setTranslating(true)
      
      // 分批翻译，避免请求过多
      const batchSize = 5 // 减小批次大小，避免请求过快
      for (let i = 0; i < allItems.length; i += batchSize) {
        if (cancelled) break
        
        const batch = allItems.slice(i, i + batchSize)
        
        await Promise.all(
          batch.map(async (word) => {
            if (cancelled) return
            
            // 检查是否已有翻译
            setWordsWithTranslation(prev => {
              const existing = prev.get(word.word)
              if (existing?.meaning) return prev // 已有翻译，跳过
              
              const newMap = new Map(prev)
              const wordData = existing || { ...word, katakanaReading: normalizeReading(word.reading) }
              newMap.set(word.word, { ...wordData, translating: true })
              return newMap
            })
            
            // 翻译（同时获取翻译和假名读音）
            const result = await translateWord(word.word, word.reading)
            
            if (cancelled) return
            
            // 更新翻译结果
            setWordsWithTranslation(prev => {
              const newMap = new Map(prev)
              const existing = newMap.get(word.word) || { ...word, katakanaReading: normalizeReading(word.reading) }
              
              // 优先使用从 Supabase 获取的假名读音，如果没有则使用分词结果
              // 确保显示为平假名
              let katakanaReading = existing.katakanaReading
              if (result.kana && result.kana.length > 0) {
                // 使用第一个假名读音，确保是平假名
                katakanaReading = normalizeReading(result.kana[0])
              }
              
              newMap.set(word.word, { 
                ...existing, 
                meaning: result.meaning,
                kanaReadings: result.kana,
                katakanaReading,
                translating: false 
              })
              return newMap
            })
            
            // 延迟以避免请求过快
            await new Promise(resolve => setTimeout(resolve, 200))
          })
        )
      }
      
      if (!cancelled) {
        setTranslating(false)
      }
    }
    
    translateAll()
    
    return () => {
      cancelled = true
    }
  }, [allItems]) // 当单词列表变化时重新翻译

  // 导出为CSV
  const handleExportCSV = () => {
    const csvHeader = '单词,片假名读音,翻译,词性,级别\n'
    const escapeCSV = (str: string) => {
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`
      }
      return str
    }
    
    const csvRows = allItems.map(item => {
      const wordData = wordsWithTranslation.get(item.word) || {
        ...item,
        katakanaReading: normalizeReading(item.reading),
      }
      const word = item.word
      const katakanaReading = wordData.katakanaReading || ''
      const meaning = wordData.meaning || ''
      const pos = item.pos || ''
      const level = item.level || 'UNKNOWN'
      
      return `${escapeCSV(word)},${escapeCSV(katakanaReading)},${escapeCSV(meaning)},${escapeCSV(pos)},${escapeCSV(level)}`
    }).join('\n')
    
    const csv = csvHeader + csvRows
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }) // BOM for Excel
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${song.name}-单词列表-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  // 导出到Anki
  const handleExportToAnki = async () => {
    const items = allItems.map(word => ({
      word: word.word,
      reading: word.reading,
      level: word.level,
      meaning: word.meaning,
      pos: word.pos,
      isPhrase: false,
      addedAt: Date.now(),
      reviewCount: 0,
      mastery: 'new' as const,
    }))
    
    const success = await storage.addToAnki(items, `${song.name} - 单词列表`)
    if (success) {
      alert('成功添加到Anki！')
    } else {
      alert('添加失败。请确保AnkiConnect已安装并运行在 http://localhost:8765')
    }
  }

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle>单词列表 - {song.name}</CardTitle>
            <p className="text-sm text-muted-foreground">{song.artist}</p>
            <p className="text-xs text-muted-foreground mt-1">
              共 {allItems.length} 个单词，{newWords.length} 个生词 ⭐，{phrases.length} 个词组
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
            >
              <Download className="h-4 w-4 mr-2" />
              导出CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportToAnki}
            >
              <BookOpen className="h-4 w-4 mr-2" />
              导出到Anki
            </Button>
            {onClose && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {allItems.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              暂无单词
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {allItems.map((item, index) => {
                const wordData = wordsWithTranslation.get(item.word) || {
                  ...item,
                  katakanaReading: normalizeReading(item.reading),
                }
                
                // 难度级别颜色
                const levelColors: Partial<Record<JLPTLevel, string>> = {
                  'N1': 'bg-red-100 border-red-300 text-red-800',
                  'N2': 'bg-orange-100 border-orange-300 text-orange-800',
                  'N3': 'bg-yellow-100 border-yellow-300 text-yellow-800',
                  'N4': 'bg-green-100 border-green-300 text-green-800',
                  'N5': 'bg-blue-100 border-blue-300 text-blue-800',
                  'BEGINNER': 'bg-blue-100 border-blue-300 text-blue-800',
                  'INTERMEDIATE': 'bg-yellow-100 border-yellow-300 text-yellow-800',
                  'ADVANCED': 'bg-red-100 border-red-300 text-red-800',
                  'UNKNOWN': 'bg-gray-100 border-gray-300 text-gray-800',
                }
                
                const levelColor = levelColors[item.level] || levelColors['UNKNOWN']
                const isNewWord = item.isNewWord || false
                
                return (
                  <div
                    key={`${item.word}-${index}`}
                    className={`p-3 rounded border-2 transition-colors ${
                      isNewWord 
                        ? `${levelColor} font-semibold` 
                        : `bg-card border-gray-200 hover:bg-accent`
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="font-medium text-lg">{item.word}</div>
                      <div className="flex items-center gap-1">
                        {isNewWord && (
                          <span className="text-xs">⭐</span>
                        )}
                        <span className={`text-xs px-1.5 py-0.5 rounded ${levelColor}`}>
                          {item.level}
                        </span>
                      </div>
                    </div>
                    {wordData.katakanaReading && (
                      <div className="text-sm text-muted-foreground mb-1">
                        {wordData.katakanaReading}
                      </div>
                    )}
                    {wordData.meaning ? (
                      <div className="text-sm text-foreground font-medium mb-1">
                        {wordData.meaning}
                      </div>
                    ) : wordData.translating ? (
                      <div className="text-xs text-muted-foreground italic">
                        翻译中...
                      </div>
                    ) : null}
                    {item.pos && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {item.pos}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

