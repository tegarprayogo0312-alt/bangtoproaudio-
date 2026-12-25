@echo off
title Build BPA Professional DAW Studio (.EXE)
echo ======================================================
echo   BPA PROFESSIONAL DAW STUDIO - Windows EXE Builder
echo   BANGTO PRO AUDIO (v2.4.0)
echo ======================================================
echo.
echo [1/4] Menginstall dependency aplikasi...
call npm install --legacy-peer-deps
if errorlevel 1 goto error

echo.
echo [2/4] Menginstall Electron dan Electron Builder...
call npm install -D --legacy-peer-deps electron electron-builder
if errorlevel 1 goto error

echo.
echo [3/4] Membangun bundle produksi Desktop...
set BUILD_TARGET=desktop
call npx vite build
if errorlevel 1 goto error

echo.
echo [4/4] Membungkus menjadi installer SETUP & PORTABLE .EXE...
call npx electron-builder --win --x64 --config electron-builder.json --publish never
if errorlevel 1 goto error

echo.
echo SELESAI! File .EXE siap digunakan di folder "release\".
explorer release
pause
exit /b 0

:error
echo.
echo TERJADI ERROR saat proses build. Pastikan Node.js 20+ dan koneksi internet aktif.
pause
exit /b 1
