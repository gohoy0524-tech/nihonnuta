#!/bin/bash

# GitHub 仓库设置脚本
# 使用 GitHub CLI 或手动设置

set -e

GITHUB_USERNAME="gaohongyu1"
REPO_NAME="nihonnuta"
REPO_DESCRIPTION="基于 Next.js 14 + Supabase 的歌词搜索和播放应用，集成网易云音乐API"

echo "=========================================="
echo "  设置 GitHub 仓库"
echo "=========================================="

# 检查是否已安装 GitHub CLI
if command -v gh &> /dev/null; then
    echo "检测到 GitHub CLI，使用 gh 创建仓库..."
    
    # 检查是否已登录
    if gh auth status &> /dev/null; then
        echo "GitHub CLI 已登录"
        
        # 创建仓库
        if gh repo create "$REPO_NAME" \
            --public \
            --description "$REPO_DESCRIPTION" \
            --source=. \
            --remote=origin \
            --push; then
            echo "✅ 仓库创建并推送成功！"
            echo "仓库地址: https://github.com/$GITHUB_USERNAME/$REPO_NAME"
            exit 0
        else
            echo "❌ 使用 GitHub CLI 创建仓库失败"
        fi
    else
        echo "⚠️  GitHub CLI 未登录，请运行: gh auth login"
    fi
fi

# 如果没有 GitHub CLI 或创建失败，提供手动步骤
echo ""
echo "=========================================="
echo "  手动设置步骤"
echo "=========================================="
echo ""
echo "1. 访问 https://github.com/new 创建新仓库"
echo "   仓库名称: $REPO_NAME"
echo "   描述: $REPO_DESCRIPTION"
echo "   选择 Public"
echo "   不要初始化任何文件"
echo ""
echo "2. 创建仓库后，运行以下命令："
echo ""
echo "   git remote add origin https://github.com/$GITHUB_USERNAME/$REPO_NAME.git"
echo "   git branch -M main"
echo "   git push -u origin main"
echo ""
echo "或者使用 SSH（如果配置了 SSH key）："
echo ""
echo "   git remote add origin git@github.com:$GITHUB_USERNAME/$REPO_NAME.git"
echo "   git branch -M main"
echo "   git push -u origin main"
echo ""

