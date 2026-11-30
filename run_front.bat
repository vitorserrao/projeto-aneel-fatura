@echo off
cd /d "%~dp0frontend"
call npm install --no-audit --no-fund
call npm run dev -- --host 127.0.0.1 --port 5173
