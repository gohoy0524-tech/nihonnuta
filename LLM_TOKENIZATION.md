# LLM 分词和翻译功能

## 概述

本项目完全使用大模型（LLM）进行日语分词和翻译，提供更准确的分词结果和翻译，特别是对于复合词和固定表达。

## 配置

### 1. 环境变量设置

在 `.env.local` 文件中添加以下配置：

```env
# 大模型API配置（必需）
LLM_API_URL=https://maas.devops.xiaohongshu.com/v1/chat/completions
LLM_API_KEY=your-api-key-here
LLM_MODEL=qwen3-vl-235b-a22b-instruct
```

### 2. API 参数说明

- `LLM_API_URL`: 大模型 API 的端点地址（默认已配置）
- `LLM_API_KEY`: 你的 API Key（必需）
- `LLM_MODEL`: 使用的模型名称（默认：qwen3-vl-235b-a22b-instruct）

## 功能

### 1. 分词功能 (`/api/tokenize`)

对日语文本进行分词，返回每个词的详细信息：

```typescript
const response = await fetch('/api/tokenize', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    text: '言葉足らず愛を'
  }),
})

const data = await response.json()
// data.tokens: [{ surface, reading, pos, baseForm, startIndex, endIndex }]
```

### 2. 歌词分析功能 (`/api/analyze-lyrics`)

分析整个歌词，返回分词结果、生词识别和难度级别：

```typescript
const response = await fetch('/api/analyze-lyrics', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    lyrics: '歌词文本',
    userLevel: 'BEGINNER' // 可选：'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
  }),
})

const data = await response.json()
// data.tokens: 所有分词结果
// data.newWords: 生词列表
// data.summary: 统计信息
```

### 3. 翻译功能 (`/api/translate`)

使用 LLM 进行日语单词翻译：

```typescript
const response = await fetch('/api/translate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    word: '言葉',
    reading: 'ことば' // 可选
  }),
})

const data = await response.json()
// data.meaning: 中文翻译
// data.kana: 假名读音数组
```

## 测试

### 基础分词测试

```bash
npm run test:tokenize
```

### 详细分词测试

```bash
npm run test:tokenize:detailed
```

### 歌词分析测试

```bash
npm run test:analyze-lyrics
```

### 直接测试 LLM API

```bash
npm run test:llm-direct
```

### 长文本测试

```bash
npm run test:llm-long
```

## 分词结果示例

### 输入："言葉足らずの愛を"

### LLM 分词结果

```
[
  {"surface": "言葉足らず", "reading": "ことばたらず", "pos": "名詞"},
  {"surface": "の", "reading": "の", "pos": "助詞"},
  {"surface": "愛", "reading": "あい", "pos": "名詞"},
  {"surface": "を", "reading": "を", "pos": "助詞"}
]
```

LLM 可以更好地识别复合词和固定表达，将 "言葉足らず" 作为一个整体，更适合语言学习。

## 优势

1. **更准确的分词**：对于复合词和固定表达，LLM 可以给出更符合学习需求的分词结果
2. **上下文理解**：LLM 可以理解上下文，做出更合理的分词决策
3. **生词识别**：自动识别生词并标注难度级别
4. **翻译功能**：使用 LLM 进行翻译，无需维护字典

## 注意事项

1. **API 成本**：使用 LLM 会产生 API 调用成本
2. **响应时间**：LLM 的响应时间可能比传统分词器稍长
3. **API 限制**：注意 API 的速率限制和配额
4. **必需配置**：LLM API Key 是必需的，否则功能无法使用

## 故障排除

### LLM API 不可用

检查 `.env.local` 文件中的 `LLM_API_KEY` 是否正确配置。

### API Key 错误

确认 API Key 有效且有足够的配额。

### 响应格式错误

如果 LLM 返回的格式不正确，系统会尝试解析 JSON。如果持续失败，请检查 prompt 设置。
