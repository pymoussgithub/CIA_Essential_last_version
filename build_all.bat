@echo off
REM Lance le script PowerShell de compilation complet (backend + frontend + Electron portable).
REM Double-cliquer ce fichier suffit pour tout compiler.

setlocal
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build_all.ps1" %*

set EXITCODE=%ERRORLEVEL%
echo.
pause
exit /b %EXITCODE%
