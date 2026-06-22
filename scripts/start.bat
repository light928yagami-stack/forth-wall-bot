@echo off
REM ============================================================
REM  THE FORTH WALL Bot — Windows Startup Script
REM  Ye script bot ko Windows startup pe auto-start karne ke liye hai
REM  Works on ANY machine — no hardcoded paths needed!
REM ============================================================
title 🔥 THE FORTH WALL Bot

REM Go to the script's own directory (works on any machine)
cd /d "%~dp0.."

REM Wait for network to be ready
echo ⏳ Waiting for network (10s)...
timeout /t 10 /nobreak >nul

REM Check if PM2 is installed
where pm2 >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️ PM2 not found! Starting with Node directly...
    start /B node index.js
    echo ✅ Bot started with Node.js
    exit
)

REM Start with PM2
echo 🚀 Starting bot with PM2...
pm2 resurrect
pm2 start index.js --name forth-wall-bot --update-env

echo ✅ Bot started successfully!
exit
