'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { LoginDialogDirect } from './login-dialog-direct'
import { User, LogOut } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

interface UserInfo {
  account?: {
    id: number
    userName: string
    nickname?: string
    avatarUrl?: string
  }
  profile?: {
    userId: number
    nickname: string
    avatarUrl?: string
    signature?: string
  }
}

export function UserAvatar() {
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [loginKey, setLoginKey] = useState(0)

  // 检查登录状态（直接调用3000，浏览器自动携带cookie）
  const checkLoginStatus = async () => {
    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'
      const response = await fetch(
        `${API_BASE_URL}/login/status?timestamp=${Date.now()}`,
        {
          method: 'POST',
          credentials: 'include', // 关键：允许跨域携带cookie
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        }
      )
      const data = await response.json()
      
      // 通过返回值判断登录状态
      if (data.data?.account || data.data?.profile) {
        setUserInfo(data.data)
      } else {
        setUserInfo(null)
      }
    } catch (error) {
      console.error('检查登录状态失败:', error)
      setUserInfo(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkLoginStatus()
    // 每30秒检查一次登录状态
    const interval = setInterval(checkLoginStatus, 30000)
    return () => clearInterval(interval)
  }, [loginKey])

  const handleLogout = async () => {
    try {
      // 清除cookie（通过调用登出接口或清除cookie）
      // 注意：由于cookie存储在3000域名下，我们需要清除3000的cookie
      // 可以通过设置过期时间来实现，或者调用登出接口
      const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'
      // 尝试调用登出接口（如果存在）
      try {
        await fetch(`${API_BASE_URL}/logout?timestamp=${Date.now()}`, {
          method: 'POST',
          credentials: 'include',
        })
      } catch (e) {
        // 如果登出接口不存在，忽略错误
      }
      
      // 清除本地状态
      setUserInfo(null)
      setLoginKey(prev => prev + 1)
    } catch (error) {
      console.error('登出失败:', error)
    }
  }

  if (loading) {
    return (
      <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
    )
  }

  if (userInfo) {
    const account = userInfo.account
    const profile = userInfo.profile
    const nickname = profile?.nickname || account?.nickname || account?.userName || '用户'
    const avatarUrl = profile?.avatarUrl || account?.avatarUrl
    const userId = profile?.userId || account?.id

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-10 w-10 rounded-full">
            {avatarUrl ? (
              <Avatar className="h-10 w-10">
                <AvatarImage src={avatarUrl} alt={nickname} />
                <AvatarFallback>
                  <User className="h-5 w-5" />
                </AvatarFallback>
              </Avatar>
            ) : (
              <Avatar className="h-10 w-10">
                <AvatarFallback className="bg-primary/10">
                  <User className="h-5 w-5 text-primary" />
                </AvatarFallback>
              </Avatar>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium">{nickname}</p>
              {profile?.signature && (
                <p className="text-xs text-muted-foreground truncate">
                  {profile.signature}
                </p>
              )}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>退出登录</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <LoginDialogDirect
      key={loginKey}
      onLoginSuccess={() => {
        setLoginKey(prev => prev + 1)
        checkLoginStatus()
      }}
    />
  )
}

