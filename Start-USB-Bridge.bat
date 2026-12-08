@echo off
title SmartTrack USB Bridge
cd /d "%~dp0usb-bridge"
if not exist node_modules (
  echo Menginstal dependency USB Bridge...
  call npm.cmd install
)
echo Menjalankan USB Bridge. Colok ESP32 via USB.
echo Tutup jendela ini untuk menghentikan bridge.
node index.js
pause
