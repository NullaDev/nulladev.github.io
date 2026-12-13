@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:5081/ in your browser. Press Ctrl+C to stop.
python -m http.server 5081 --bind 127.0.0.1
if errorlevel 1 pause
