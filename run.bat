@echo off
chcp 65001 >nul
cd /d "%~dp0"
python tools\serve.py --open
if errorlevel 1 pause
