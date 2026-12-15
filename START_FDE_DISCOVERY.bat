@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================================
echo   FDE SAP Discovery Intelligence 1.0 - Arranque Local
echo ========================================================
echo.

if not exist "node_modules" (
  echo Instalando dependencias locales...
  call npm install
  if errorlevel 1 (
    echo [ERROR] No se pudieron instalar las dependencias.
    pause
    exit /b 1
  )
)

if not exist "dist-server\server\index.js" (
  echo Compilando aplicacion...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Fallo el build de la aplicacion.
    pause
    exit /b 1
  )
)

set PORT=3000
set HOST=127.0.0.1
set DB_PATH=./data/fde-discovery.db

echo Iniciando servidor local en http://127.0.0.1:3000 ...
start "FDE SAP Discovery Server" cmd /k "set PORT=3000&& set HOST=127.0.0.1&& set DB_PATH=./data/fde-discovery.db&& node --no-warnings --use-system-ca dist-server/server/index.js"

timeout /t 3 /nobreak >nul
echo Abriendo navegador en http://127.0.0.1:3000 ...
start "" "http://127.0.0.1:3000"

echo.
echo Aplicacion en ejecucion.
echo Para detener el servidor: cerra la ventana "FDE SAP Discovery Server" o presiona Ctrl+C en ella.
echo.
pause
