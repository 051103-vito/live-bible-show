@echo off
setlocal
cd /d "%~dp0"
echo ============================================
echo  Live Bible Show: send the new version to GitHub
echo ============================================
where git >nul 2>nul
if errorlevel 1 (
  echo Git is not installed. Install it from https://git-scm.com/download/win and run this file again.
  pause
  exit /b 1
)
echo Step 1 of 4: putting your GitHub name into the two files...
powershell -NoProfile -Command "(Get-Content -Raw app-info.json) -replace 'YOUR-GITHUB-NAME','051103-vito' | Set-Content -NoNewline app-info.json"
powershell -NoProfile -Command "(Get-Content -Raw package.json) -replace 'YOUR-GITHUB-NAME','051103-vito' | Set-Content -NoNewline package.json"
for /f %%v in ('powershell -NoProfile -Command "(Get-Content -Raw package.json | ConvertFrom-Json).version"') do set VER=%%v
echo This is version %VER%.
echo Step 2 of 4: saving the changes...
git add -A
git commit -m "Version %VER%"
echo Step 3 of 4: uploading...
git push origin main
if errorlevel 1 (
  echo THE UPLOAD FAILED. Copy the messages above and send them to me.
  pause
  exit /b 1
)
echo Step 4 of 4: building the installer on GitHub (tag v%VER%)...
git tag v%VER%
git push origin v%VER%
echo.
echo Done. Open https://github.com/051103-vito/live-bible-show/actions and wait for the green tick.
echo Then the installer is on https://github.com/051103-vito/live-bible-show/releases
echo.
pause
