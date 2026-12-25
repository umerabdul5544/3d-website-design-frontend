@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
call npm run build
start "" /b cmd /c "timeout /t 2 >nul & start http://127.0.0.1:5600/"
call npm run preview
