@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
node server.mjs --lan-voice --open
if errorlevel 1 pause
