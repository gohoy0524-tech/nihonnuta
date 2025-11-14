# 歌词搜索工具

基于 Next.js 14 + Supabase 的歌词搜索和播放应用。

## 架构说明

- **3000端口**：网易云音乐API封装服务（neteasecloudmusicapi）
- **3001端口**：我们的Next.js应用
- **调用方式**：前端通过3001的API路由代理到3000，通过返回值判断登录状态

## 功能特性

- 🔍 歌曲搜索：根据歌曲名称搜索歌词
- 🎵 音频播放：支持完整音频播放（需登录）
- 📝 歌词同步：歌词与音频同步显示
- 💾 缓存机制：歌词和音频缓存到 Supabase
- 🔐 登录功能：支持验证码和二维码登录
- 📚 词汇学习：LLM 自动分词、生词识别、难度标注、Anki卡片制作

## 技术栈

- **前端**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + Shadcn UI
- **后端**: Next.js API Routes（代理到3000端口）
- **数据库**: Supabase (PostgreSQL)
- **存储**: Supabase Storage
- **API**: 本地网易云音乐 API 服务 (localhost:3000)

## 快速开始

### 方式一：一键启动（推荐）

**Linux/macOS:**
```bash
./start.sh
```

**Windows:**
```cmd
start.bat
```

一键启动脚本会自动：
- 检查并安装依赖
- 创建 `.env.local` 文件（如果不存在）
- 同时启动网易云API服务（3000端口）和Next.js应用（3001端口）

### 方式二：手动启动

#### 1. 安装依赖

```bash
npm install
cd neteasecloudmusicapi && npm install && cd ..
```

#### 2. 配置环境变量

复制 `.env.example` 到 `.env.local` 并填写 Supabase 配置：

```bash
cp env.example .env.local
```

#### 3. 启动网易云 API 服务

确保网易云 API 服务运行在 `localhost:3000`：

```bash
cd neteasecloudmusicapi
export CORS_ALLOW_ORIGIN=http://localhost:3001
node app.js
```

#### 4. 启动开发服务器

在另一个终端窗口：

```bash
npm run dev
```

应用将在 `http://localhost:3001` 启动。

## 登录说明

### 架构设计

- 前端调用3001的API路由（如 `/api/proxy/login/status`）
- 3001的API路由代理到3000
- 3000返回的响应（包括Set-Cookie）会被转发到浏览器
- **通过返回值判断登录状态**，不需要手动管理cookie

### 使用方式

1. **登录**：点击右上角"手动登录"按钮
   - 支持验证码登录
   - 支持二维码登录

2. **检查登录状态**：
   - 调用 `/api/proxy/login/status`
   - 通过返回值中的 `data.account` 或 `data.profile` 判断是否登录
   - 右上角显示用户头像表示已登录

3. **获取音频**：调用 `/api/audio?songId=xxx`，服务器端代理到3000获取音频URL

## API 接口

### 代理接口（推荐）

所有3000的接口都可以通过 `/api/proxy/[...path]` 代理访问：

- `POST /api/proxy/login/status` - 检查登录状态
- `GET /api/proxy/song/url?id=xxx` - 获取歌曲 URL
- `GET /api/proxy/lyric?id=xxx` - 获取歌词
- `GET /api/proxy/cloudsearch?keywords=xxx` - 搜索歌曲

### 业务接口

- `GET /api/lyrics?song=xxx` - 搜索并获取歌词（带缓存）
- `GET /api/audio?songId=xxx` - 获取音频 URL（服务器端代理到3000）

## 词汇学习功能

项目集成了日语词汇学习和记忆卡片制作功能：

- **自动分词**：使用 LLM 对歌词进行自动分词
- **生词识别**：自动识别生词并标注难度级别
- **翻译功能**：使用 LLM 进行单词翻译
- **词汇收藏**：点击单词旁的⭐按钮收藏词汇
- **Anki集成**：支持导出到Anki制作记忆卡片
- **CSV导出**：支持导出为CSV格式

详细使用说明请参考 [LLM_TOKENIZATION.md](./LLM_TOKENIZATION.md)

## 项目结构

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API 路由
│   │   ├── proxy/         # 代理路由（转发到3000）
│   │   ├── audio/         # 音频接口
│   │   └── lyrics/        # 歌词接口
│   └── page.tsx           # 首页
├── components/
│   ├── features/          # 功能组件
│   │   ├── login-dialog-direct.tsx  # 登录对话框
│   │   ├── user-avatar.tsx          # 用户头像
│   │   ├── lyric-search.tsx         # 歌词搜索
│   │   ├── lyric-player.tsx         # 歌词播放器
│   │   └── vocab-collector.tsx      # 词汇收藏器
│   └── ui/                # UI 组件
└── lib/
    ├── api/
    │   └── netease.ts     # 服务器端API客户端
    ├── db/                 # 数据库操作
    ├── storage/            # 存储操作
    └── utils/
        ├── jlpt-analyzer.ts    # 词汇分析器
        └── vocab-storage.ts    # 词汇存储
public/
├── data/                   # 词汇数据
│   ├── jlpt-vocab.json
│   └── jlpt-phrases.json
```

## 注意事项

1. **CORS 配置**：确保网易云 API 服务设置了 `CORS_ALLOW_ORIGIN=http://localhost:3001`
2. **登录状态判断**：通过调用 `/api/proxy/login/status` 的返回值判断，不需要手动管理cookie
3. **Cookie 处理**：代理路由会自动转发Set-Cookie头，浏览器会自动处理

## 开发

```bash
# 开发模式（需要先启动网易云API服务）
npm run dev

# 构建
npm run build

# 启动生产服务器
npm start
```

## 项目说明

### 网易云API子模块

`neteasecloudmusicapi` 目录是一个独立的 git 仓库，包含网易云音乐 API 的封装服务。

如果要将此项目作为 git 子模块使用：

```bash
git submodule add <neteasecloudmusicapi-repo-url> neteasecloudmusicapi
```

或者直接克隆包含子模块的项目：

```bash
git clone --recurse-submodules <repo-url>
```

### LLM 分词和翻译

项目使用大模型（LLM）进行日语分词和翻译，提供更准确的结果：

1. **配置环境变量**：在 `.env.local` 中设置 `LLM_API_KEY`
2. **自动分词**：歌词加载后自动进行分词和生词识别
3. **翻译功能**：点击单词可查看翻译

详细说明请参考 [LLM_TOKENIZATION.md](./LLM_TOKENIZATION.md)
