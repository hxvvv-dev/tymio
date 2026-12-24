@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Installez Node.js 22.13 ou plus recent, puis relancez Tempo.
  pause
  exit /b 1
)
if not exist node_modules call npm run install:ci
echo Tempo local : http://127.0.0.1:5173 - gardez cette fenetre ouverte.
call npm run dev -- --port 5173 --hostname 127.0.0.1
pause
