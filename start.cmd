@echo off
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to run the local server.
  echo Download it from https://nodejs.org and try again.
  start "" "https://nodejs.org"
  pause
  exit /b 1
)

start "Movie server" cmd /k node serve.js
timeout /t 1 /nobreak >nul
start "" "http://localhost:8000"
