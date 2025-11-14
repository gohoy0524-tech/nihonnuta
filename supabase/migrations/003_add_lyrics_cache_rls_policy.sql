-- 添加 RLS 策略以允许匿名用户写入 lyrics_cache 表
-- 这个策略允许使用 anon key 的客户端进行 INSERT 和 UPDATE 操作

CREATE POLICY IF NOT EXISTS "Allow anon insert and update" ON public.lyrics_cache
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

