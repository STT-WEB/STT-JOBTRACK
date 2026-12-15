@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo    FIX LOCK + Update Web
echo ============================================
echo.
echo [0/3] Remove stale git lock (if any) ...
if exist ".git\index.lock" del /f /q ".git\index.lock"
echo.
echo [1/3] Pull latest ...
git pull --no-edit
echo.
echo [2/3] Copy web file (src -^> root) ...
copy /Y "src\job_checkin_app.html" "job_checkin_app.html" >nul
copy /Y "src\callback.html" "callback.html" >nul
echo.
echo [3/3] Commit + Push to GitHub Pages ...
git add -A
git commit -m "update web %date% %time%"
git push
echo.
echo ============================================
echo    DONE! Wait 1-2 min, then open the app
echo    on the phone and hard-refresh.
echo ============================================
echo.
pause
