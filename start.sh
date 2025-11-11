#!/bin/bash

# 一键启动脚本
# 同时启动网易云API服务（3000端口）和Next.js应用（3001端口）

set -e

# 颜色输出
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  启动 Nihonnuta 项目${NC}"
echo -e "${GREEN}========================================${NC}"

# 检查是否在项目根目录
if [ ! -f "package.json" ]; then
    echo -e "${RED}错误: 请在项目根目录运行此脚本${NC}"
    exit 1
fi

# 检查 .env.local 文件
if [ ! -f ".env.local" ]; then
    echo -e "${YELLOW}警告: .env.local 文件不存在，从 env.example 复制...${NC}"
    if [ -f "env.example" ]; then
        cp env.example .env.local
        echo -e "${GREEN}已创建 .env.local，请根据需要修改配置${NC}"
    else
        echo -e "${RED}错误: env.example 文件不存在${NC}"
        exit 1
    fi
fi

# 检查并安装主项目依赖
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}安装主项目依赖...${NC}"
    npm install
fi

# 检查并安装网易云API依赖
if [ ! -d "neteasecloudmusicapi/node_modules" ]; then
    echo -e "${YELLOW}安装网易云API依赖...${NC}"
    cd neteasecloudmusicapi
    npm install
    cd ..
fi

# 设置CORS环境变量
export CORS_ALLOW_ORIGIN=http://localhost:3001

# 清理函数
cleanup() {
    echo -e "\n${YELLOW}正在停止服务...${NC}"
    kill $NETEASE_PID $NEXT_PID 2>/dev/null || true
    exit 0
}

# 捕获退出信号
trap cleanup SIGINT SIGTERM

# 启动网易云API服务（3000端口）
echo -e "${GREEN}启动网易云API服务 (端口 3000)...${NC}"
cd neteasecloudmusicapi
node app.js &
NETEASE_PID=$!
cd ..

# 等待网易云API服务启动
sleep 3

# 检查3000端口是否启动成功
if ! curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${YELLOW}等待网易云API服务启动...${NC}"
    sleep 2
fi

# 启动Next.js开发服务器（3001端口）
echo -e "${GREEN}启动Next.js应用 (端口 3001)...${NC}"
npm run dev &
NEXT_PID=$!

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  服务已启动！${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}网易云API服务: http://localhost:3000${NC}"
echo -e "${GREEN}Next.js应用:   http://localhost:3001${NC}"
echo -e "${YELLOW}按 Ctrl+C 停止所有服务${NC}"
echo -e "${GREEN}========================================${NC}"

# 等待进程
wait

