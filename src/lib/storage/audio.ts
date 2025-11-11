/**
 * 音频存储操作（Supabase Storage）
 */

import { createServerClient } from '@/lib/supabase/server'

const BUCKET_NAME = 'audio-files'

/**
 * 上传音频到 Supabase Storage
 */
export async function uploadAudioToStorage(
  songId: number,
  audioUrl: string
): Promise<string | null> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      console.warn('Supabase未配置，无法上传音频')
      return null
    }

    // 从URL下载音频
    const audioResponse = await fetch(audioUrl)
    if (!audioResponse.ok) {
      throw new Error('下载音频失败')
    }

    const audioBlob = await audioResponse.blob()
    const audioBuffer = await audioBlob.arrayBuffer()

    // 生成存储路径
    const filePath = `${songId}.mp3`

    // 上传到 Supabase Storage
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, audioBuffer, {
        contentType: 'audio/mpeg',
        upsert: true, // 如果存在则覆盖
      })

    if (error) {
      console.error('上传音频失败:', error)
      return null
    }

    // 获取公共URL
    const { data: urlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath)

    return urlData.publicUrl
  } catch (error) {
    console.error('上传音频到Storage失败:', error)
    return null
  }
}

/**
 * 从 Supabase Storage 获取音频URL
 */
export async function getAudioUrlFromStorage(songId: number): Promise<string | null> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      return null
    }

    const filePath = `${songId}.mp3`

    // 检查文件是否存在
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .list('', {
        search: `${songId}.mp3`,
      })

    if (error || !data || data.length === 0) {
      return null
    }

    // 获取公共URL
    const { data: urlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath)

    return urlData.publicUrl
  } catch (error) {
    console.error('从Storage获取音频URL失败:', error)
    return null
  }
}

/**
 * 确保 Storage bucket 存在
 */
export async function ensureAudioBucket(): Promise<boolean> {
  try {
    const supabase = createServerClient()
    
    if (!supabase) {
      return false
    }

    // 检查bucket是否存在
    const { data: buckets, error: listError } = await supabase.storage.listBuckets()
    
    if (listError) {
      console.error('列出buckets失败:', listError)
      return false
    }

    const bucketExists = buckets?.some(bucket => bucket.name === BUCKET_NAME)
    
    if (!bucketExists) {
      // 创建bucket（需要管理员权限，通常通过Supabase Dashboard创建）
      console.warn(`Bucket ${BUCKET_NAME} 不存在，请在Supabase Dashboard中创建`)
      return false
    }

    return true
  } catch (error) {
    console.error('检查bucket失败:', error)
    return false
  }
}

