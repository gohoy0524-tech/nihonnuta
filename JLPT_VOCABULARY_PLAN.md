# 日语歌词单词分级方案

## 方案概述

为歌词中的日语单词自动标注JLPT等级（N1-N5），帮助不同水平的学习者学习。

## 推荐方案

### 方案一：使用 kuromoji.js + 本地词汇数据库（推荐）

**优点：**
- 纯前端实现，无需后端API
- 速度快，响应及时
- 数据可控，可自定义词汇库

**技术栈：**
- `kuromoji` - 日语分词库（纯JavaScript）
- 本地JLPT词汇数据库（JSON格式）

**实现步骤：**
1. 安装 kuromoji
2. 准备JLPT词汇数据库
3. 分词并匹配词汇级别
4. UI显示分级信息

### 方案二：使用外部API服务

**优点：**
- 无需维护词汇数据库
- 可能有更准确的词义和例句

**缺点：**
- 需要网络请求
- 可能有API限制和费用
- 响应速度较慢

**可选API：**
- Jisho.org API（免费，但有限制）
- 自建API服务

## 详细实现方案（方案一）

### 1. 安装依赖

```bash
npm install kuromoji
npm install --save-dev @types/kuromoji
```

### 2. JLPT词汇数据库

需要准备包含以下信息的词汇数据库：
- 单词（假名/汉字）
- JLPT级别（N1-N5）
- 词性
- 读音

**数据来源：**
1. 开源JLPT词汇表（GitHub上有多个项目）
2. 手动整理（从官方词汇表）
3. 使用现有数据库（如 `jlpt-vocab` npm包）

**推荐数据源：**
- https://github.com/scriptin/jmdict-simplified
- https://github.com/scriptin/jlpt-vocab
- https://github.com/scriptin/jlpt-kanji

### 3. 实现架构

```
歌词文本
  ↓
kuromoji分词
  ↓
提取单词（去除助词、助动词等）
  ↓
匹配JLPT词汇数据库
  ↓
生成分级信息
  ↓
UI显示（颜色标记、悬浮提示等）
```

### 4. 数据结构

```typescript
interface WordLevel {
  word: string        // 单词
  reading?: string    // 读音
  level: 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'UNKNOWN'
  pos?: string        // 词性
  meaning?: string    // 含义
}

interface LyricWord extends WordLevel {
  startIndex: number  // 在歌词中的起始位置
  endIndex: number    // 在歌词中的结束位置
}
```

## 技术细节

### kuromoji 使用示例

```typescript
import kuromoji from 'kuromoji'

// 初始化分词器
const tokenizer = kuromoji.builder({
  dicPath: '/node_modules/kuromoji/dict'
}).build()

// 分词
const tokens = tokenizer.tokenize('今日は良い天気ですね')
// 输出: [
//   { surface_form: '今日', pos: '名詞', reading: 'キョウ' },
//   { surface_form: 'は', pos: '助詞', reading: 'ハ' },
//   ...
// ]
```

### 词汇匹配策略

1. **精确匹配**：直接匹配单词
2. **变形匹配**：处理动词变形、形容词变形等
3. **假名匹配**：同时匹配平假名和片假名
4. **汉字匹配**：匹配汉字的不同读音

### UI显示方案

1. **颜色标记**：
   - N1: 红色（最难）
   - N2: 橙色
   - N3: 黄色
   - N4: 绿色
   - N5: 蓝色（最简单）
   - 未知: 灰色

2. **悬浮提示**：显示单词的读音、含义、级别

3. **筛选功能**：按级别筛选显示（如"只显示N2及以上"）

## 备选方案

### 方案三：使用 MeCab（服务器端）

如果需要在服务器端处理，可以使用 MeCab：
- 更准确的分词
- 需要服务器环境
- 需要安装 MeCab 和词典

### 方案四：混合方案

- 前端使用 kuromoji 快速分词
- 后端使用 MeCab 进行更精确的分析
- 词汇数据库存储在 Supabase

## 推荐实施步骤

1. **第一阶段**：基础实现
   - 安装 kuromoji
   - 准备基础词汇数据库（N1-N5各1000词）
   - 实现基本的分词和匹配
   - 在歌词中高亮显示不同级别

2. **第二阶段**：优化
   - 扩充词汇数据库
   - 处理单词变形
   - 添加读音和含义显示
   - 优化UI体验

3. **第三阶段**：高级功能
   - 单词收藏功能
   - 学习进度跟踪
   - 生成单词列表导出
   - 统计功能（各级别单词数量）

## 相关资源

### 开源项目
- https://github.com/scriptin/jlpt-vocab - JLPT词汇数据
- https://github.com/takuyaa/kuromoji.js - kuromoji分词库
- https://github.com/scriptin/jmdict-simplified - 日英词典

### 文档
- kuromoji文档：https://github.com/takuyaa/kuromoji.js
- JLPT官方：https://www.jlpt.jp/

## 注意事项

1. **版权问题**：确保词汇数据库的使用符合版权要求
2. **性能优化**：词汇数据库可能很大，需要考虑懒加载和缓存
3. **准确性**：自动分级的准确性可能不如人工标注，需要持续优化
4. **多义词**：同一个词可能有多个级别，需要选择合适的策略

