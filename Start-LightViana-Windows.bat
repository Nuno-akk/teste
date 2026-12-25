@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>nul
cd /d "%~dp0"
title LightViana DMX - Host Wi-Fi ^& Consola

if not exist "%~dp0host-server.cjs" if not exist "%~dp0server.ts" (
  echo.
  echo [ERRO] Ficheiros da aplicacao nao encontrados nesta pasta.
  echo Se abriste este ficheiro diretamente dentro do ZIP, extrai primeiro toda a pasta!
  echo Clica com o botao direito no .zip -^> "Extrair Tudo..."
  echo.
  pause
  exit /b 1
)

call :find_node
if not defined NODE_EXE (
  echo.
  echo [LightViana DMX] Node.js nao encontrado neste PC.
  where winget >nul 2>nul
  if %errorlevel% equ 0 (
    echo A instalar Node.js LTS oficial atraves do Microsoft Winget...
    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
    call :find_node
  )
)

if not defined NODE_EXE (
  echo.
  echo ====================================================================
  echo   Node.js nao esta instalado neste PC.
  echo   Para usar o servidor Wi-Fi com o Tablet Android, instala o Node.js
  echo   oficial a partir de: https://nodejs.org
  echo ====================================================================
  echo.
  echo A abrir a consola em Modo Local Offline ^(sem ponte Wi-Fi para Tablet^)...
  if exist "%~dp0Open-LightViana-AppWindow.bat" (
    call "%~dp0Open-LightViana-AppWindow.bat"
  ) else if exist "%~dp0dist\index.html" (
    start "" "%~dp0dist\index.html"
  )
  pause
  exit /b 1
)

set "SERVER_ACTIVE=0"
where curl.exe >nul 2>nul && (
  curl.exe -sf http://127.0.0.1:3000/api/health >nul 2>nul && set "SERVER_ACTIVE=1"
)
if "%SERVER_ACTIVE%"=="0" (
  netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>nul && set "SERVER_ACTIVE=1"
)

if "%SERVER_ACTIVE%"=="1" (
  echo Servidor Wi-Fi LightViana ja esta ativo na porta 3000. A abrir janela...
  call :open_browser_window
  exit /b 0
)

set "NODE_ENV=production"
set "LIGHTVIANA_AUTO_OPEN=1"

if exist "%~dp0host-server.cjs" (
  echo ============================================================
  echo   LightViana DMX - Servidor Host Windows ^& Ponte Wi-Fi
  echo ============================================================
  echo   Consola PC : http://localhost:3000
  echo   Wi-Fi Tablet: Abre o separador "Wi-Fi ^& Dispositivos" para ler o QR
  echo   Nota Firewall: Se surgir o aviso do Windows, clica "Permitir acesso".
  echo   ^(Nao feches esta janela enquanto usares o Tablet por Wi-Fi^)
  echo ============================================================
  echo.
  "%NODE_EXE%" "%~dp0host-server.cjs"
  echo.
  echo Servidor LightViana DMX encerrado.
  pause
  exit /b 0
)

if not exist "node_modules" (
  echo A instalar dependencias...
  call npm install
)

if not exist "dist\index.html" (
  echo A compilar aplicacao...
  call npm run build
)

echo A iniciar servidor LightViana DMX em http://localhost:3000 ...
if exist "node_modules\.bin\tsx.cmd" (
  call "node_modules\.bin\tsx.cmd" server.ts
) else (
  "%NODE_EXE%" server.ts
)
pause
exit /b 0

:find_node
set "NODE_EXE="
if exist "%~dp0runtime\node.exe" set "NODE_EXE=%~dp0runtime\node.exe"
if not defined NODE_EXE (
  for /f "delims=" %%I in ('where node 2^>nul') do (
    if not defined NODE_EXE set "NODE_EXE=%%I"
  )
)
if not defined NODE_EXE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_EXE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE_EXE if exist "%LocalAppData%\Programs\nodejs\node.exe" set "NODE_EXE=%LocalAppData%\Programs\nodejs\node.exe"
exit /b 0

:open_browser_window
set "APP_URL=http://localhost:3000"
set "PROFILE_DIR=%~dp0WebProfile"
if exist "%~dp0LightVianaDMX.exe" (
  start "" "%~dp0LightVianaDMX.exe"
  exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
  start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
start "" "%APP_URL%"
exit /b 0
