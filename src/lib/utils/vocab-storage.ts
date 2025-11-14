/**
 * 词汇收藏和背诵功能
 * 支持本地存储和AnkiConnect集成
 */

import { WordInfo, PhraseInfo, JLPTLevel } from './jlpt-analyzer'

export interface VocabItem {
  word: string
  reading?: string
  level: JLPTLevel
  meaning?: string
  pos?: string
  isPhrase: boolean
  phraseWords?: string[]
  addedAt: number
  reviewCount: number
  lastReviewAt?: number
  mastery: 'new' | 'learning' | 'mastered' // 掌握程度
}

export interface AnkiNote {
  deckName: string
  modelName: string
  fields: {
    Word: string
    Reading?: string
    Meaning?: string
    Level: string
    POS?: string
  }
  tags: string[]
}

export class VocabStorage {
  private storageKey = 'nihonnuta_vocab'
  private ankiConnectUrl = 'http://localhost:8765'

  /**
   * 添加单词到收藏
   */
  addWord(word: WordInfo | PhraseInfo): void {
    const items = this.getAllWords()
    
    // 检查是否已存在
    const existing = items.find(item => {
      if ('word' in word) {
        return item.word === word.word && item.isPhrase === false
      } else {
        return item.word === word.phrase && item.isPhrase === true
      }
    })

    if (existing) {
      return // 已存在，不重复添加
    }

    const vocabItem: VocabItem = {
      word: 'word' in word ? word.word : word.phrase,
      reading: 'word' in word ? word.reading : undefined,
      level: word.level,
      meaning: 'word' in word ? word.meaning : undefined,
      pos: 'word' in word ? word.pos : undefined,
      isPhrase: !('word' in word),
      phraseWords: 'words' in word ? word.words.map(w => w.word) : undefined,
      addedAt: Date.now(),
      reviewCount: 0,
      mastery: 'new',
    }

    items.push(vocabItem)
    this.saveWords(items)
  }

  /**
   * 移除单词
   */
  removeWord(word: string, isPhrase: boolean = false): void {
    const items = this.getAllWords()
    const filtered = items.filter(item => 
      !(item.word === word && item.isPhrase === isPhrase)
    )
    this.saveWords(filtered)
  }

  /**
   * 获取所有收藏的单词
   */
  getAllWords(): VocabItem[] {
    if (typeof window === 'undefined') return []
    
    try {
      const data = localStorage.getItem(this.storageKey)
      return data ? JSON.parse(data) : []
    } catch (error) {
      console.error('Failed to load vocab from storage:', error)
      return []
    }
  }

  /**
   * 按级别筛选
   */
  getWordsByLevel(level: JLPTLevel | 'ALL'): VocabItem[] {
    const all = this.getAllWords()
    if (level === 'ALL') return all
    return all.filter(item => item.level === level)
  }

  /**
   * 保存单词列表
   */
  private saveWords(items: VocabItem[]): void {
    if (typeof window === 'undefined') return
    
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items))
    } catch (error) {
      console.error('Failed to save vocab to storage:', error)
    }
  }

  /**
   * 更新单词的复习状态
   */
  updateReview(word: string, isPhrase: boolean, mastery: VocabItem['mastery']): void {
    const items = this.getAllWords()
    const item = items.find(i => i.word === word && i.isPhrase === isPhrase)
    
    if (item) {
      item.reviewCount++
      item.lastReviewAt = Date.now()
      item.mastery = mastery
      this.saveWords(items)
    }
  }

  /**
   * 导出为Anki格式
   */
  exportToAnki(deckName: string = 'Nihonnuta Vocab'): AnkiNote[] {
    const items = this.getAllWords()
    return items.map(item => ({
      deckName,
      modelName: 'Japanese Vocab',
      fields: {
        Word: item.word,
        Reading: item.reading || '',
        Meaning: item.meaning || '',
        Level: item.level,
        POS: item.pos || '',
      },
      tags: [
        item.level,
        item.isPhrase ? 'phrase' : 'word',
        item.mastery,
      ],
    }))
  }

  /**
   * 通过AnkiConnect添加到Anki
   */
  async addToAnki(items: VocabItem[], deckName: string = 'Nihonnuta Vocab'): Promise<boolean> {
    try {
      // 检查AnkiConnect是否可用
      const versionResponse = await fetch(this.ankiConnectUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'version',
          version: 6,
        }),
      })

      if (!versionResponse.ok) {
        throw new Error('AnkiConnect not available')
      }

      // 确保牌组存在
      await fetch(this.ankiConnectUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createDeck',
          version: 6,
          params: { deck: deckName },
        }),
      })

      // 添加笔记 - 使用更适合日语学习的格式
      const notes = items.map(item => ({
        deckName,
        modelName: 'Basic',
        fields: {
          Front: item.word,
          Back: `${item.reading ? `読み: ${item.reading}\n` : ''}${item.meaning ? `意味: ${item.meaning}\n` : ''}${item.pos ? `品詞: ${item.pos}\n` : ''}レベル: ${item.level}${item.isPhrase ? '\n[词组]' : ''}`,
        },
        tags: [
          item.level,
          item.isPhrase ? 'phrase' : 'word',
          'nihonnuta',
          ...(item.pos ? [item.pos.split(',')[0].trim()] : []),
        ],
      }))

      const addResponse = await fetch(this.ankiConnectUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'addNotes',
          version: 6,
          params: { notes },
        }),
      })

      const result = await addResponse.json()
      return result.error === null
    } catch (error) {
      console.error('Failed to add to Anki:', error)
      return false
    }
  }

  /**
   * 导出为CSV格式
   */
  exportToCSV(): string {
    const items = this.getAllWords()
    const headers = ['Word', 'Reading', 'Level', 'Meaning', 'POS', 'IsPhrase', 'Mastery', 'ReviewCount']
    const rows = items.map(item => [
      item.word,
      item.reading || '',
      item.level,
      item.meaning || '',
      item.pos || '',
      item.isPhrase ? 'Yes' : 'No',
      item.mastery,
      item.reviewCount.toString(),
    ])

    return [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(',')),
    ].join('\n')
  }

  /**
   * 获取统计信息
   */
  getStats(): {
    total: number
    byLevel: Record<JLPTLevel, number>
    byMastery: Record<VocabItem['mastery'], number>
    phrases: number
    words: number
  } {
    const items = this.getAllWords()
    const stats = {
      total: items.length,
      byLevel: {
        N1: 0,
        N2: 0,
        N3: 0,
        N4: 0,
        N5: 0,
        UNKNOWN: 0,
      } as Record<JLPTLevel, number>,
      byMastery: {
        new: 0,
        learning: 0,
        mastered: 0,
      } as Record<VocabItem['mastery'], number>,
      phrases: 0,
      words: 0,
    }

    items.forEach(item => {
      stats.byLevel[item.level]++
      stats.byMastery[item.mastery]++
      if (item.isPhrase) {
        stats.phrases++
      } else {
        stats.words++
      }
    })

    return stats
  }
}

