@echo off
setlocal
cd /d "%~dp0"
if not exist "site\index.html" (
 echo Extract the entire ZIP first.
 pause
 exit /b 1
)
".\node.exe" ".\server.mjs"
if errorlevel 1 pause
