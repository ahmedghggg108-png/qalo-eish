@echo off
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed or VS Code was not restarted.
  echo Install it from nodejs.org, then double-click this file again.
  pause
  exit /b
)

echo Checking packages...
call npm install

start "" cmd /c "timeout /t 3 >nul && start http://localhost:3000"
echo.
echo Game is running. Keep this window open while you play.
echo.
node --watch server.js
pause