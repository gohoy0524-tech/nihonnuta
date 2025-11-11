import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export function createServerClient() {
  // 如果环境变量未配置，返回null而不是抛出错误
  // 这样可以让API在没有Supabase的情况下也能工作（只是不使用缓存）
  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('Supabase环境变量未配置，缓存功能将被禁用')
    return null
  }
  
  return createClient(supabaseUrl, supabaseAnonKey)
}

