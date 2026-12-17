@echo off
cd /d "%~dp0"
start "Astro Blog Preview (4321)" /min cmd /c "npm run dev"
start "Blog Studio (4399)" /min cmd /c "node tools/studio.mjs"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4399/"
