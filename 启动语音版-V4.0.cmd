@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
where node >nul 2>nul || (echo Please install Node.js 24 LTS & pause & exit /b 1)
if not exist "node_modules\ws\package.json" call npm ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 (pause & exit /b 1)
set "FZU_HOST=0.0.0.0"
node server.mjs --voice --open
if errorlevel 1 pause
