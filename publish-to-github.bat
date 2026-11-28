@echo off
setlocal
cd /d "%~dp0"
echo ============================================
echo  Live Bible Show: upload to GitHub
echo  Account: 051103-vito   Repository: live-bible-show
echo ============================================
where git >nul 2>nul
if errorlevel 1 (
  echo Git is not installed. Install it from https://git-scm.com/download/win and run this file again.
  pause
  exit /b 1
)
echo.
echo Step 1 of 4: putting your GitHub name into the two files...
powershell -NoProfile -Command "(Get-Content -Raw app-info.json) -replace 'YOUR-GITHUB-NAME','051103-vito' | Set-Content -NoNewline app-info.json"
powershell -NoProfile -Command "(Get-Content -Raw package.json) -replace 'YOUR-GITHUB-NAME','051103-vito' | Set-Content -NoNewline package.json"
echo Step 2 of 4: saving the files in Git...
if not exist .git git init
git config user.name >nul 2>nul || git config user.name "051103-vito"
git config user.email >nul 2>nul || git config user.email "051103-vito@users.noreply.github.com"
git add .
git commit -m "Live Bible Show 1.2.0"
git branch -M main
echo Step 3 of 4: pointing at your repository...
git remote remove origin >nul 2>nul
git remote add origin https://github.com/051103-vito/live-bible-show.git
git remote -v
echo Step 4 of 4: uploading. A GitHub sign-in window may open. Sign in and approve it.
git push -u origin main
echo.
if errorlevel 1 (
  echo THE UPLOAD FAILED. Copy the messages above and send them to me.
  echo Check that the repository live-bible-show exists on your GitHub account and is EMPTY.
) else (
  echo The upload worked.
  echo To build the installer, type these two lines, one after the other:
  echo     git tag v1.2.0
  echo     git push origin v1.2.0
)
echo.
pause
