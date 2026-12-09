@echo off
cd /d "%~dp0.."
"C:\Program Files\nodejs\node.exe" --env-file=.env --experimental-strip-types scripts\full-backup.mjs
exit /b %errorlevel%
