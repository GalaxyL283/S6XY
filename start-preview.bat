@echo off
cd /d "%~dp0"
echo Starting SEXYSIX design preview...
start "SEXYSIX Preview" http://localhost:8000
python -m http.server 8000
pause
