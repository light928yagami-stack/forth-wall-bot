@echo off
REM THE FORTH WALL Bot - Auto-Start Script (Windows Startup)
REM Ye script PC boot hote hi bot ko automatically start karegi

REM Wait for network to be ready (15 sec)
timeout /t 15 /nobreak >nul

REM Go to bot directory
cd /d "C:\Users\harsh\freebuff-project\THE FORTH WALL bot"

REM Start the bot with PM2
pm2 resurrect
pm2 start index.js --name forth-wall-bot --update-env

exit
