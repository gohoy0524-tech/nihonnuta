@echo off
REM 一键启动脚本 (Windows)
REM 同时启动网易云API服务（3000端口）和Next.js应用（3001端口）

echo ========================================
echo   启动 Nihonnuta 项目
echo ========================================

REM 检查是否在项目根目录
if not exist "package.json" (
    echo 错误: 请在项目根目录运行此脚本
    exit /b 1
)

REM 检查 .env.local 文件
if not exist ".env.local" (
    echo 警告: .env.local 文件不存在，从 env.example 复制...
    if exist "env.example" (
        copy env.example .env.local
        echo 已创建 .env.local，请根据需要修改配置
    ) else (
        echo 错误: env.example 文件不存在
        exit /b 1
    )
)

REM 检查并安装主项目依赖
if not exist "node_modules" (
    echo 安装主项目依赖...
    call npm install
)

REM 检查并安装网易云API依赖
if not exist "neteasecloudmusicapi\node_modules" (
    echo 安装网易云API依赖...
    cd neteasecloudmusicapi
    call npm install
    cd ..
)

REM 设置CORS环境变量
set CORS_ALLOW_ORIGIN=http://localhost:3001

REM 启动网易云API服务（3000端口）
echo 启动网易云API服务 (端口 3000)...
start "NeteaseCloudMusicAPI" cmd /k "cd neteasecloudmusicapi && node app.js"

REM 等待服务启动
timeout /t 3 /nobreak >nul

REM 启动Next.js开发服务器（3001端口）
echo 启动Next.js应用 (端口 3001)...
start "Next.js App" cmd /k "npm run dev"

echo ========================================
echo   服务已启动！
echo ========================================
echo 网易云API服务: http://localhost:3000
echo Next.js应用:   http://localhost:3001
echo 关闭窗口即可停止对应服务
echo ========================================

pause

