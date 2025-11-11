-- 创建歌词缓存表
CREATE TABLE IF NOT EXISTS lyrics_cache (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  song_id BIGINT NOT NULL UNIQUE,
  song_name TEXT NOT NULL,
  artist TEXT NOT NULL,
  lyric TEXT,
  tlyric TEXT,
  klyric TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_lyrics_cache_song_id ON lyrics_cache(song_id);
CREATE INDEX IF NOT EXISTS idx_lyrics_cache_song_name ON lyrics_cache(song_name);
CREATE INDEX IF NOT EXISTS idx_lyrics_cache_artist ON lyrics_cache(artist);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_lyrics_cache_updated_at
  BEFORE UPDATE ON lyrics_cache
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 添加注释
COMMENT ON TABLE lyrics_cache IS '歌词缓存表，用于存储从网易云API获取的歌词';
COMMENT ON COLUMN lyrics_cache.song_id IS '网易云音乐歌曲ID';
COMMENT ON COLUMN lyrics_cache.song_name IS '歌曲名称';
COMMENT ON COLUMN lyrics_cache.artist IS '歌手名称';
COMMENT ON COLUMN lyrics_cache.lyric IS '原歌词';
COMMENT ON COLUMN lyrics_cache.tlyric IS '翻译歌词';
COMMENT ON COLUMN lyrics_cache.klyric IS '音译歌词';

