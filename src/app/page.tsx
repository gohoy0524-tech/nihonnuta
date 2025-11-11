import { LyricSearch } from '@/components/features/lyric-search'
import { UserAvatar } from '@/components/features/user-avatar'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <div className="container mx-auto px-4 py-10">
        {/* 顶部导航栏 */}
        <div className="flex justify-between items-center mb-10">
          <div className="text-center flex-1">
            <h1 className="text-4xl font-bold mb-2">歌词搜索工具</h1>
            <p className="text-muted-foreground">
              快速搜索和查看你喜欢的歌曲歌词
            </p>
          </div>
          <div className="flex-shrink-0">
            <UserAvatar />
          </div>
        </div>
        <LyricSearch />
      </div>
    </main>
  )
}

