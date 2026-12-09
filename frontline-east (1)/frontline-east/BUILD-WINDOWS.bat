@echo off
REM Запасной способ: сборка на ПК (нужен Node.js только для сборки, не для игры)
call npm install && call npm run build:win
echo Готово: release\FRONTLINE-EAST-Setup.exe
pause
