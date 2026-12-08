@echo off
rem Duelo Lusitano: installs what it needs the first time, builds the game and opens it.
cd /d "%~dp0"
rem Node is sometimes installed but missing from PATH: look in its default folder too.
where npm >nul 2>nul
if errorlevel 1 if exist "C:\Program Files\nodejs\npm.cmd" set "PATH=C:\Program Files\nodejs;%PATH%"
where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing (first run only^)...
  call npm ci || (pause & exit /b 1)
)
call npm run build || (pause & exit /b 1)
echo.
echo Game running at http://localhost:4173  (close this window to stop it)
call npm run preview -- --open
