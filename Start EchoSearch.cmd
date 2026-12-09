@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or later is required. Install Node.js, then reopen this launcher.
  if "%~1"=="" pause
  exit /b 1
)
if not "%~1"=="" goto arguments
node "%~dp0server.mjs" --open
if errorlevel 1 pause
exit /b %errorlevel%

:arguments
node "%~dp0server.mjs" %*
exit /b %errorlevel%
