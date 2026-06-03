@echo off
chcp 65001 >nul
title ERPflash 制造ERP系统

cd /d "%~dp0"

echo ========================================
echo   ERPflash 制造ERP系统
echo   正在启动后端服务 (端口3000)...
echo ========================================

start "ERPflash-后端" cmd /c "npm run dev:server"

echo 后端启动中，等待5秒...
timeout /t 5 /nobreak >nul

echo.
echo ========================================
echo   正在启动前端服务 (端口5173)...
echo ========================================

start "ERPflash-前端" cmd /c "npm run dev:web"

echo.
echo 前端启动中，等待3秒...
timeout /t 3 /nobreak >nul

echo.
echo ========================================
echo   ✅ ERPflash 启动完成！
echo   前端: http://localhost:5173
echo   后端: http://localhost:3000
echo   登录: admin / admin123 / 公司代码: MAIN
echo ========================================
echo.
echo 按任意键打开浏览器...
pause >nul
start http://localhost:5173
