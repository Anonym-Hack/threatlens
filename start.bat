@echo off
title ThreatLens - Local Dev Server
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

echo Starting ThreatLens backend API...
start "ThreatLens API" /min cmd /c "node server.mjs"

echo Starting ThreatLens frontend...
start "" http://127.0.0.1:5173
call npm run dev
pause
