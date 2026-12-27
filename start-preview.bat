@echo off
cd /d "%~dp0"
python -m http.server 8000
echo Open http://localhost:8000 in your browser.
pause
