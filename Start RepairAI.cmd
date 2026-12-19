@echo off
setlocal
cd /d "%~dp0"
title RepairAI
set "APP_URL=http://127.0.0.1:33001"
set "REPAIR_API_URL=http://127.0.0.1:35001"
set "PORT=35001"
set "MONGODB_URI=mongodb://127.0.0.1:37017/repair_ai_local"
set "PATH=%CD%\.local;%PATH%"

curl.exe -fsS --max-time 2 "%REPAIR_API_URL%/health" >nul 2>&1 && (
  curl.exe -fsS --max-time 5 "%APP_URL%" >nul 2>&1 && (
    start "" "%APP_URL%"
    exit /b 0
  )
)
where mongod.exe >nul 2>&1 || (
  echo Install MongoDB Community Server and add its bin folder to PATH.
  pause
  exit /b 1
)
if not exist .local\data mkdir .local\data
for /f %%s in ('node -p "require('crypto').randomBytes(32).toString('hex')"') do set "JWT_SECRET=%%s"
echo Starting RepairAI at %APP_URL% - press Ctrl+C to stop.
start "" /b powershell.exe -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 60; $i++) { try { Invoke-WebRequest -UseBasicParsing $env:APP_URL -TimeoutSec 8 -ErrorAction Stop | Out-Null; Start-Process $env:APP_URL; break } catch { Start-Sleep 1 } }"
call node_modules\.bin\concurrently.cmd --kill-others "mongod --dbpath .local/data --bind_ip 127.0.0.1 --port 37017 --logpath .local/mongo.log --logappend" "npm run dev:backend" "npm run dev --prefix frontend -- --hostname 127.0.0.1 --port 33001"
if errorlevel 1 pause
