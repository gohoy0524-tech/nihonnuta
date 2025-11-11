# JLPT词汇分级实现方案

## 推荐技术栈

### 1. 日语分词：kuromoji.js
- **GitHub**: https://github.com/takuyaa/kuromoji.js
- **npm**: `kuromoji`
- **特点**: 纯JavaScript实现，无需服务器，支持浏览器和Node.js
- **词典大小**: ~25MB（需要下载到public目录）

### 2. JLPT词汇数据库

#### 选项A：使用开源数据（推荐）
- **jlpt-vocab**: https://github.com/scriptin/jlpt-vocab
- **jmdict-simplified**: https://github.com/scriptin/jmdict-simplified
- 包含N1-N5词汇，JSON格式，可直接使用

#### 选项B：自建数据库
- 从官方JLPT词汇表整理
- 存储在Supabase数据库中
- 便于更新和维护

## 快速开始

### 步骤1：安装依赖

```bash
npm install kuromoji
```

### 步骤2：准备词典文件

kuromoji需要词典文件，需要放在public目录：

```bash
# 创建词典目录
mkdir -p public/dict

# 下载kuromoji词典（或从node_modules复制）
# kuromoji的词典在 node_modules/kuromoji/dict/
cp -r node_modules/kuromoji/dict public/dict
```

### 步骤3：准备JLPT词汇数据

#### 方式1：使用GitHub上的数据

```bash
# 下载jlpt-vocab数据
# 或手动下载：https://github.com/scriptin/jlpt-vocab
```

#### 方式2：创建简化的词汇数据库

创建 `public/data/jlpt-vocab.json`:

```json
{
  "N5": ["私", "あなた", "今日", "明日", ...],
  "N4": ["勉強", "仕事", "学校", ...],
  "N3": ["経験", "準備", "確認", ...],
  "N2": ["改善", "検討", "実施", ...],
  "N1": ["抽象的", "具体的", "哲学的", ...]
}
```

### 步骤4：实现分词和分级功能

创建 `src/lib/utils/jlpt-analyzer.ts`:

```typescript
import kuromoji from 'kuromoji'

export interface WordInfo {
  word: string
  reading?: string
  level: 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'UNKNOWN'
  pos?: string
  startIndex: number
  endIndex: number
}

export class JLPTAnalyzer {
  private tokenizer: kuromoji.Tokenizer | null = null
  private vocabMap: Map<string, 'N1' | 'N2' | 'N3' | 'N4' | 'N5'> = new Map()

  async initialize() {
    // 初始化kuromoji
    this.tokenizer = await new Promise((resolve, reject) => {
      kuromoji.builder({ dicPath: '/dict' }).build((err, tokenizer) => {
        if (err) reject(err)
        else resolve(tokenizer)
      })
    })

    // 加载JLPT词汇数据
    await this.loadVocabData()
  }

  private async loadVocabData() {
    // 从public/data/jlpt-vocab.json加载
    const response = await fetch('/data/jlpt-vocab.json')
    const data = await response.json()
    
    // 构建词汇映射
    Object.entries(data).forEach(([level, words]: [string, string[]]) => {
      words.forEach(word => {
        this.vocabMap.set(word, level as any)
      })
    })
  }

  analyze(text: string): WordInfo[] {
    if (!this.tokenizer) {
      throw new Error('Analyzer not initialized')
    }

    const tokens = this.tokenizer.tokenize(text)
    const words: WordInfo[] = []
    let currentIndex = 0

    tokens.forEach(token => {
      const word = token.surface_form
      const reading = token.reading
      const pos = token.pos
      
      // 跳过助词、助动词等
      if (pos.includes('助詞') || pos.includes('助動詞') || pos.includes('記号')) {
        currentIndex += word.length
        return
      }

      // 查找JLPT级别
      let level: 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'UNKNOWN' = 'UNKNOWN'
      
      // 精确匹配
      if (this.vocabMap.has(word)) {
        level = this.vocabMap.get(word)!
      } else if (reading && this.vocabMap.has(reading)) {
        level = this.vocabMap.get(reading)!
      }

      words.push({
        word,
        reading,
        level,
        pos,
        startIndex: currentIndex,
        endIndex: currentIndex + word.length,
      })

      currentIndex += word.length
    })

    return words
  }
}
```

### 步骤5：在歌词组件中使用

修改 `src/components/features/lyric-player.tsx`:

```typescript
import { JLPTAnalyzer, WordInfo } from '@/lib/utils/jlpt-analyzer'

// 在组件中
const [wordLevels, setWordLevels] = useState<WordInfo[]>([])
const analyzerRef = useRef<JLPTAnalyzer | null>(null)

useEffect(() => {
  const initAnalyzer = async () => {
    const analyzer = new JLPTAnalyzer()
    await analyzer.initialize()
    analyzerRef.current = analyzer
    
    // 分析歌词
    if (lyric) {
      const words = analyzer.analyze(lyric)
      setWordLevels(words)
    }
  }
  initAnalyzer()
}, [lyric])

// 渲染歌词时高亮不同级别
const renderLyricWithLevels = (text: string) => {
  // 根据wordLevels高亮显示
  // ...
}
```

## UI显示方案

### 颜色方案

```typescript
const levelColors = {
  N1: 'text-red-600 bg-red-50',
  N2: 'text-orange-600 bg-orange-50',
  N3: 'text-yellow-600 bg-yellow-50',
  N4: 'text-green-600 bg-green-50',
  N5: 'text-blue-600 bg-blue-50',
  UNKNOWN: 'text-gray-600 bg-gray-50',
}
```

### 悬浮提示

使用 Tooltip 显示单词信息：
- 单词
- 读音
- JLPT级别
- 含义（如果有）

### 筛选功能

添加筛选按钮：
- "显示N1及以上"
- "显示N2及以上"
- "显示N3及以上"
- "显示所有"

## 数据来源推荐

### 1. scriptin/jlpt-vocab
- **URL**: https://github.com/scriptin/jlpt-vocab
- **格式**: JSON, CSV
- **内容**: N1-N5词汇列表
- **许可证**: MIT

### 2. scriptin/jmdict-simplified
- **URL**: https://github.com/scriptin/jmdict-simplified
- **格式**: JSON
- **内容**: 完整的日英词典，包含JLPT信息
- **大小**: 较大，但信息完整

### 3. 自建数据库（Supabase）

在Supabase中创建表：

```sql
CREATE TABLE jlpt_vocabulary (
  id SERIAL PRIMARY KEY,
  word TEXT NOT NULL,
  reading TEXT,
  level TEXT CHECK (level IN ('N1', 'N2', 'N3', 'N4', 'N5')),
  meaning TEXT,
  pos TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_word ON jlpt_vocabulary(word);
CREATE INDEX idx_level ON jlpt_vocabulary(level);
```

## 性能优化

1. **懒加载词典**: 只在需要时加载kuromoji词典
2. **缓存结果**: 缓存分析结果，避免重复分析
3. **增量加载**: 词汇数据库分块加载
4. **Web Worker**: 在Web Worker中运行分词，避免阻塞UI

## 注意事项

1. **词典大小**: kuromoji词典约25MB，首次加载需要时间
2. **浏览器兼容**: 确保支持Web Worker和Fetch API
3. **准确性**: 自动分级可能不如人工标注准确
4. **多义词**: 需要处理一词多义的情况

## 下一步

1. 安装kuromoji并测试分词
2. 准备JLPT词汇数据
3. 实现基础的分级功能
4. 在UI中显示分级信息
5. 添加筛选和统计功能

