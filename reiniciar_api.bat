@echo off
rem Reinicia a API: encerra qualquer uvicorn antigo e quem estiver na porta 8000, depois sobe de novo.
cd /d "%~dp0"
echo Encerrando processos antigos da API...
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*uvicorn*api.main*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8000 " ^| findstr "0.0.0.0:0"') do taskkill /PID %%p /F >nul 2>&1
timeout /t 2 >nul
echo Subindo a API com o codigo atual...
call run_api.bat
