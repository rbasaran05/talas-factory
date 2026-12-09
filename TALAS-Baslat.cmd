@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%LOCALAPPDATA%\Microsoft\WinGet\Links;%ProgramFiles%\WinGet\Links"
where node.exe >nul 2>&1 || goto eksik
where npm.cmd >nul 2>&1 || goto eksik
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" || goto eksik
if /i "%~1"=="--lan" (
  where caddy.exe >nul 2>&1 || goto caddy
  node -e "process.exit(Object.values(require('node:os').networkInterfaces()).flat().some(x=>x?.address==='192.168.1.104') ? 0 : 1)" || goto ip
)
if exist ".talas-build-7411-dashboard" if exist "dist\server\index.js" if exist "node_modules\vinext\dist\cli.js" goto baslat
echo Ilk kurulum: uygulama hazirlaniyor. Internet baglantisi gerekiyor.
call npm.cmd run install:ci
if errorlevel 1 goto hata
call npm.cmd run build:node
if errorlevel 1 goto hata
type nul > ".talas-build-7411-dashboard"
:baslat
node --experimental-strip-types ops\baslat-yerel.mjs %*
if errorlevel 1 goto hata
exit /b 0
:eksik
echo Node.js 24 LTS veya daha yeni bir surum gerekiyor. Komut Istemi'nde calistir:
echo winget install --id OpenJS.NodeJS.LTS -e --source winget
echo Kurulum bitince bu pencereyi kapatip TALAS-Baslat.cmd dosyasini tekrar ac.
goto bekle
:caddy
echo Ag modu icin Caddy gerekiyor:
echo winget install --id CaddyServer.Caddy -e --source winget
goto bekle
:ip
echo Eski ag modu bu bilgisayarda 192.168.1.104 adresini bulamadi.
echo Tek bilgisayarda kullanmak icin TALAS-Baslat.cmd dosyasini ac.
goto bekle
:hata
echo Baslatma durdu. Yardim isterken hata satirini paylas, parolani paylasma.
:bekle
pause
exit /b 1
