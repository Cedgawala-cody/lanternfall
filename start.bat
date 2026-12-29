@echo off
title Lanternfall
cd /d "%~dp0"
where py >nul 2>nul && (py serve.py & goto end)
where python >nul 2>nul && (python serve.py & goto end)
where npx >nul 2>nul && (start "" http://localhost:8137 & npx --yes serve -l 8137 & goto end)
echo Lanternfall needs Python to run. Install it from https://www.python.org/downloads/
echo then double-click start.bat again.
:end
pause
