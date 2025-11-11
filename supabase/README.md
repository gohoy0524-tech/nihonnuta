# Supabase 数据库设置

## 数据库迁移

### 1. 在 Supabase Dashboard 中执行 SQL

1. 登录 [Supabase Dashboard](https://app.supabase.com)
2. 选择你的项目
3. 进入 SQL Editor
4. 执行 `migrations/001_create_lyrics_cache.sql` 中的 SQL 语句

### 2. 使用 Supabase CLI（推荐）

```bash
# 安装 Supabase CLI
npm install -g supabase

# 登录
supabase login

# 链接项目
supabase link --project-ref your-project-ref

# 应用迁移
supabase db push
```

## 表结构

### lyrics_cache 表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| song_id | BIGINT | 网易云音乐歌曲ID（唯一） |
| song_name | TEXT | 歌曲名称 |
| artist | TEXT | 歌手名称 |
| lyric | TEXT | 原歌词 |
| tlyric | TEXT | 翻译歌词 |
| klyric | TEXT | 音译歌词 |
| created_at | TIMESTAMP | 创建时间 |
| updated_at | TIMESTAMP | 更新时间 |

## 索引

- `idx_lyrics_cache_song_id`: 歌曲ID索引（唯一）
- `idx_lyrics_cache_song_name`: 歌曲名称索引
- `idx_lyrics_cache_artist`: 歌手名称索引

## 环境变量

在 `.env.local` 中配置：

```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

## RLS (Row Level Security)

如果需要启用 RLS，可以添加以下策略：

```sql
-- 启用 RLS
ALTER TABLE lyrics_cache ENABLE ROW LEVEL SECURITY;

-- 允许所有人读取
CREATE POLICY "Allow public read access" ON lyrics_cache
  FOR SELECT USING (true);

-- 允许服务角色写入
CREATE POLICY "Allow service role write" ON lyrics_cache
  FOR ALL USING (auth.role() = 'service_role');
```

