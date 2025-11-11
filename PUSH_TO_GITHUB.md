# 推送到 GitHub 仓库

## 方式一：使用 GitHub CLI（推荐）

如果你已经安装了 GitHub CLI 并已登录：

```bash
# 创建仓库并推送
gh repo create nihonnuta --public --description "基于 Next.js 14 + Supabase 的歌词搜索和播放应用，集成网易云音乐API" --source=. --remote=origin --push
```

## 方式二：手动创建并推送

### 1. 在 GitHub 上创建新仓库

1. 访问 https://github.com/new
2. 仓库名称：`nihonnuta`
3. 描述：`基于 Next.js 14 + Supabase 的歌词搜索和播放应用，集成网易云音乐API`
4. 选择 Public 或 Private
5. **不要**初始化 README、.gitignore 或 license（我们已经有了）
6. 点击 "Create repository"

### 2. 添加远程仓库并推送

```bash
# 添加远程仓库（将 YOUR_USERNAME 替换为你的 GitHub 用户名）
git remote add origin https://github.com/YOUR_USERNAME/nihonnuta.git

# 或者使用 SSH（如果你配置了 SSH key）
# git remote add origin git@github.com:YOUR_USERNAME/nihonnuta.git

# 推送代码
git branch -M main
git push -u origin main
```

## 关于 neteasecloudmusicapi 子模块

当前 `neteasecloudmusicapi` 被识别为 git 子模块（显示为 `160000` 模式）。

如果你希望将其作为子模块管理：

```bash
# 移除当前添加
git rm --cached neteasecloudmusicapi

# 添加为子模块（需要知道原始仓库 URL）
git submodule add <neteasecloudmusicapi-repo-url> neteasecloudmusicapi
```

如果你希望直接包含代码（不作为子模块）：

```bash
# 移除 .git 目录
rm -rf neteasecloudmusicapi/.git

# 重新添加
git rm --cached neteasecloudmusicapi
git add neteasecloudmusicapi
git commit -m "Include neteasecloudmusicapi directly"
```

## 注意事项

1. **环境变量**：`.env.local` 文件已被 `.gitignore` 忽略，不会推送到 GitHub
2. **敏感信息**：确保 `env.example` 中没有敏感信息
3. **node_modules**：依赖不会被推送，克隆后需要运行 `npm install`

