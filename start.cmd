@echo off
cd /d "%~dp0"

rem Find Node.js in the default Windows install location first (Start-Process
rem resolves bare "node" unreliably), then fall back to PATH.
set "NODE_EXE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_EXE (
  where node >nul 2>nul
  if not errorlevel 1 set "NODE_EXE=node"
)

if not defined NODE_EXE (
  echo Node.js is required to run the local server.
  echo Download it from https://nodejs.org and try again.
  start "" "https://nodejs.org"
  pause
  exit /b 1
)

rem Reuse an already-running server instead of starting a second one. Otherwise
rem start the server in a hidden process so no terminal window stays open.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "if (-not (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath $env:NODE_EXE -ArgumentList 'serve.js' -WorkingDirectory '%~dp0' -WindowStyle Hidden }"

rem Wait until the server is actually accepting connections before opening the
rem browser, then exit this launcher window.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$deadline = (Get-Date).AddSeconds(10); while ((Get-Date) -lt $deadline) { try { $client = New-Object Net.Sockets.TcpClient; $client.Connect('127.0.0.1', 8000); $client.Close(); exit 0 } catch { Start-Sleep -Milliseconds 200 } }; exit 1"

if errorlevel 1 (
  echo Could not start the Movie server on http://localhost:8000.
  pause
  exit /b 1
)

start "" "http://localhost:8000"
exit /b 0
