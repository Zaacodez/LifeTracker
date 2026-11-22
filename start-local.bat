@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   LifeTracker - Local Development Launcher
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found on PATH. Install Node.js 24+ first.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo [INFO] Starting LifeTracker on http://localhost:3000
echo [INFO] Demo Account: demo@lifetracker.app / LifeTrackerDemo!2026
echo [INFO] Press Ctrl+C to stop the server.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
call npm run dev

if errorlevel 1 (
  echo.
  echo [ERROR] Server exited with an error.
  pause
)
