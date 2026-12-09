@echo off
setlocal
chcp 65001 >nul
echo Bu ayar sadece guvenilen ozel yerel ag icin 192.168.1.104:443 portunu acar.
echo Yalnizca bu bilgisayarda kullanacaksan bunu calistirmana gerek yoktur.
choice /c EH /n /m "Devam edilsin mi? [E/H] "
if errorlevel 2 exit /b 0
netsh advfirewall firewall add rule name="TALAS HTTPS Yerel Ag" dir=in action=allow protocol=TCP localip=192.168.1.104 localport=443 remoteip=localsubnet profile=private
if errorlevel 1 (
  echo Bu dosyayi sag tiklayip Yonetici olarak calistir secenegiyle yeniden ac.
) else (
  echo Yerel ag izni verildi. Diger cihazlarda kok sertifika da gerekir.
)
pause
