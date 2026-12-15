@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo    FORCE FIX LOCK + Push Web
echo ============================================
echo.
echo [0] Close stuck git + remove lock ...
taskkill /f /im git.exe >nul 2>&1
if exist ".git\index.lock" del /f /q ".git\index.lock"
if exist ".git\index.lock" (echo    *** LOCK STILL THERE - tell Candy *** & pause & exit /b 1)
echo    lock cleared.
echo.
echo [1] Copy web file (src -^> root) ...
copy /Y "src\job_checkin_app.html" "job_checkin_app.html" >nul
copy /Y "src\callback.html" "callback.html" >nul
echo.
echo [2] Commit ...
git add -A
git commit -m "update web %date% %time%"
echo.
echo [3] Push to GitHub ...
git push
echo.
echo ============================================
echo    CHECK ABOVE:
echo    SUCCESS = you see   master -^> master
echo    PROBLEM = you see   Everything up-to-date
echo             with no new commit  (tell Candy)
echo ============================================
echo.
pause
