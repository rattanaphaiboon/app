@echo off
chcp 65001 >nul
if not "%1"=="run" (start "Rattana RFM" /min cmd /c ""%~f0" run" & exit /b)
title Rattana RFM - close this window to stop
cd /d "%~dp0"
python app/rfm_server.py
if errorlevel 1 pause
