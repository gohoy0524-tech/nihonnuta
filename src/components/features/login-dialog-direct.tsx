'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Loader2, Smartphone, QrCode, CheckCircle2, XCircle } from 'lucide-react'

const API_BASE_URL = process.env.NEXT_PUBLIC_NETEASE_API_URL || 'http://localhost:3000'

interface LoginDialogProps {
  onLoginSuccess?: () => void
}

/**
 * 直接登录对话框（前端直接调用3000，浏览器自动处理cookie）
 */
export function LoginDialogDirect({ onLoginSuccess }: LoginDialogProps) {
  const [loginMethod, setLoginMethod] = useState<'captcha' | 'qr'>('captcha')
  const [phone, setPhone] = useState('')
  const [captcha, setCaptcha] = useState('')
  const [sendingCaptcha, setSendingCaptcha] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [qrKey, setQrKey] = useState<string | null>(null)
  const [qrImage, setQrImage] = useState<string | null>(null)
  const [qrStatus, setQrStatus] = useState<'waiting' | 'scanned' | 'success' | 'expired'>('waiting')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // 发送验证码（直接调用3000）
  const handleSendCaptcha = async () => {
    if (!phone.trim()) {
      setMessage({ type: 'error', text: '请输入手机号' })
      return
    }

    setSendingCaptcha(true)
    setMessage(null)

    try {
      const response = await fetch(
        `${API_BASE_URL}/captcha/sent?phone=${phone}&timestamp=${Date.now()}`,
        {
          method: 'GET',
          credentials: 'include',
        }
      )

      const data = await response.json()

      if (data.code === 200) {
        setMessage({ type: 'success', text: '验证码已发送，请查收短信' })
      } else {
        setMessage({ type: 'error', text: data.msg || '发送验证码失败' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: '发送验证码失败' })
    } finally {
      setSendingCaptcha(false)
    }
  }

  // 验证码登录（直接调用3000）
  const handleCaptchaLogin = async () => {
    if (!phone.trim() || !captcha.trim()) {
      setMessage({ type: 'error', text: '请输入手机号和验证码' })
      return
    }

    setLoggingIn(true)
    setMessage(null)

    try {
      const response = await fetch(
        `${API_BASE_URL}/login/cellphone?phone=${phone}&captcha=${captcha}&timestamp=${Date.now()}`,
        {
          method: 'GET',
          credentials: 'include',
        }
      )

      const data = await response.json()

      if (data.code === 200) {
        setMessage({ type: 'success', text: '登录成功！' })
        setTimeout(() => {
          onLoginSuccess?.()
        }, 1000)
      } else if (data.code === -460) {
        setMessage({
          type: 'error',
          text: '验证码登录被限制（网络环境风险）。建议使用二维码登录方式。'
        })
      } else {
        setMessage({ type: 'error', text: data.msg || '登录失败' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: '登录失败' })
    } finally {
      setLoggingIn(false)
    }
  }

  // 获取二维码（直接调用3000）
  const handleGetQR = async () => {
    setQrStatus('waiting')
    setMessage(null)

    try {
      // 1. 获取key
      const keyResponse = await fetch(
        `${API_BASE_URL}/login/qr/key?timestamp=${Date.now()}`,
        {
          method: 'GET',
          credentials: 'include',
        }
      )
      const keyData = await keyResponse.json()

      if (keyData.code !== 200) {
        setMessage({ type: 'error', text: keyData.msg || '获取二维码key失败' })
        return
      }

      const key = keyData.data?.unikey || keyData.data?.data?.unikey
      if (!key) {
        setMessage({ type: 'error', text: '获取二维码key失败' })
        return
      }

      setQrKey(key)

      // 2. 创建二维码
      const createResponse = await fetch(
        `${API_BASE_URL}/login/qr/create?key=${key}&platform=web&qrimg=true&timestamp=${Date.now()}`,
        {
          method: 'GET',
          credentials: 'include',
        }
      )
      const createData = await createResponse.json()

      if (createData.code === 200) {
        const qrData = createData.data?.data || createData.data
        setQrImage(qrData?.qrimg || qrData?.qrurl)
        startQRCheck(key)
      } else {
        setMessage({ type: 'error', text: createData.msg || '创建二维码失败' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: '获取二维码失败' })
    }
  }

  // 检查二维码状态（直接调用3000）
  const startQRCheck = (key: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/login/qr/check?key=${key}&timestamp=${Date.now()}`,
          {
            method: 'GET',
            credentials: 'include',
          }
        )
        const data = await response.json()

        if (data.code === 800) {
          setQrStatus('expired')
          clearInterval(interval)
          setMessage({ type: 'error', text: '二维码已过期，请重新获取' })
        } else if (data.code === 803) {
          clearInterval(interval)
          setQrStatus('success')
          // 登录成功，cookie已经自动保存在浏览器中（针对3000域名）
          setMessage({ type: 'success', text: '授权登录成功！' })
          setTimeout(() => {
            onLoginSuccess?.()
          }, 1000)
        }
      } catch (error) {
        console.error('检查二维码状态失败:', error)
        clearInterval(interval)
      }
    }, 3000)

    setTimeout(() => {
      clearInterval(interval)
      if (qrStatus !== 'success') {
        setQrStatus('expired')
        setMessage({ type: 'error', text: '二维码已过期，请重新获取' })
      }
    }, 120000)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">手动登录</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>登录网易云账号</DialogTitle>
          <DialogDescription>
            登录后可以获取完整音频和更多功能
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* 登录方式选择 */}
          <div className="flex gap-2">
            <Button
              variant={loginMethod === 'captcha' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setLoginMethod('captcha')
                setMessage(null)
              }}
              className="flex-1"
            >
              <Smartphone className="mr-2 h-4 w-4" />
              验证码登录
            </Button>
            <Button
              variant={loginMethod === 'qr' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setLoginMethod('qr')
                setMessage(null)
              }}
              className="flex-1"
            >
              <QrCode className="mr-2 h-4 w-4" />
              二维码登录
            </Button>
          </div>

          {/* 验证码登录 */}
          {loginMethod === 'captcha' && (
            <div className="space-y-3">
              <Input
                placeholder="输入手机号"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={loggingIn}
              />
              <div className="flex gap-2">
                <Input
                  placeholder="输入验证码"
                  value={captcha}
                  onChange={(e) => setCaptcha(e.target.value)}
                  disabled={loggingIn || sendingCaptcha}
                />
                <Button
                  onClick={handleSendCaptcha}
                  disabled={sendingCaptcha || !phone.trim()}
                  variant="outline"
                >
                  {sendingCaptcha ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    '发送'
                  )}
                </Button>
              </div>
              <Button
                onClick={handleCaptchaLogin}
                disabled={loggingIn || !phone.trim() || !captcha.trim()}
                className="w-full"
              >
                {loggingIn ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    登录中...
                  </>
                ) : (
                  '登录'
                )}
              </Button>
            </div>
          )}

          {/* 二维码登录 */}
          {loginMethod === 'qr' && (
            <div className="space-y-3">
              {!qrImage ? (
                <Button onClick={handleGetQR} className="w-full">
                  <QrCode className="mr-2 h-4 w-4" />
                  获取二维码
                </Button>
              ) : (
                <div className="space-y-2 text-center">
                  <img
                    src={qrImage}
                    alt="登录二维码"
                    className="mx-auto border rounded"
                  />
                  {qrStatus === 'waiting' && (
                    <p className="text-sm text-muted-foreground">
                      请使用网易云音乐APP扫描二维码
                    </p>
                  )}
                  {qrStatus === 'scanned' && (
                    <p className="text-sm text-muted-foreground">
                      已扫描，请在手机上确认
                    </p>
                  )}
                  {qrStatus === 'success' && (
                    <div className="flex items-center justify-center gap-2 text-green-600">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm">登录成功</span>
                    </div>
                  )}
                  {qrStatus === 'expired' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-center gap-2 text-red-600">
                        <XCircle className="h-4 w-4" />
                        <span className="text-sm">二维码已过期</span>
                      </div>
                      <Button onClick={handleGetQR} size="sm" variant="outline">
                        重新获取
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 消息提示 */}
          {message && (
            <div
              className={`p-3 rounded-md text-sm ${
                message.type === 'success'
                  ? 'bg-green-50 text-green-800'
                  : 'bg-red-50 text-red-800'
              }`}
            >
              {message.text}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

