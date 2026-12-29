@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel% equ 0 (
  start "" http://localhost:8765
  py -m http.server 8765 --bind 127.0.0.1
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Instala Python 3 o usa otro servidor HTTP local.
    pause
    exit /b 1
  )
  start "" http://localhost:8765
  python -m http.server 8765 --bind 127.0.0.1
)
pause
