@echo off
cd /d "%~dp0packages\opencode"
bun run build:dev
pause