-- 创建 jmdict_translations 表用于存储词典翻译数据
CREATE TABLE IF NOT EXISTS jmdict_translations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  jmdict_id TEXT NOT NULL UNIQUE,
  kanji TEXT[],
  kana TEXT[],
  meaning TEXT NOT NULL,
  part_of_speech TEXT[],
  common BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_jmdict_kanji ON jmdict_translations USING GIN (kanji);
CREATE INDEX IF NOT EXISTS idx_jmdict_kana ON jmdict_translations USING GIN (kana);
CREATE INDEX IF NOT EXISTS idx_jmdict_jmdict_id ON jmdict_translations (jmdict_id);
CREATE INDEX IF NOT EXISTS idx_jmdict_common ON jmdict_translations (common) WHERE common = true;

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_jmdict_translations_updated_at
  BEFORE UPDATE ON jmdict_translations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 启用 RLS（如果需要）
-- ALTER TABLE jmdict_translations ENABLE ROW LEVEL SECURITY;

-- 允许所有人读取（如果需要）
-- CREATE POLICY "Allow public read access" ON jmdict_translations
--   FOR SELECT USING (true);

