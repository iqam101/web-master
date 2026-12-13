@echo off
rem Double-click to open Web Master.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing Web Master for the first time...
  call npm install
)
start "" /b cmd /c "npx electron ."
