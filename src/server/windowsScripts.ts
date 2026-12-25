const UTF8_BOM = '\uFEFF';

function withBomCrlf(text: string): Buffer {
  const normalized = text.replace(/\r?\n/g, '\r\n');
  return Buffer.from(UTF8_BOM + normalized, 'utf8');
}

function toCrlf(text: string): string {
  return text.replace(/\r?\n/g, '\r\n');
}

export function buildStartWindowsBat(): string {
  return toCrlf(`@echo off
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
    ping -n 1 -w 1200 1.1.1.1 >nul 2>nul
    if %errorlevel% equ 0 (
      echo A instalar Node.js LTS oficial atraves do Microsoft Winget...
      winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements --disable-interactivity
      call :find_node
    ) else (
      echo [LightViana DMX] Sem ligacao a internet — a saltar instalacao online do Node.js.
    )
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
  ) else if exist "%~dp0dist\\index.html" (
    start "" "%~dp0dist\\index.html"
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
call :ensure_local_env "%~dp0"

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

if not exist "dist\\index.html" (
  echo A compilar aplicacao...
  call npm run build
)

echo A iniciar servidor LightViana DMX em http://localhost:3000 ...
if exist "node_modules\\.bin\\tsx.cmd" (
  call "node_modules\\.bin\\tsx.cmd" server.ts
) else (
  "%NODE_EXE%" server.ts
)
pause
exit /b 0

:ensure_local_env
set "ENV_DIR=%~1"
if "%ENV_DIR:~-1%"=="\\" set "ENV_DIR=%ENV_DIR:~0,-1%"
if exist "%ENV_DIR%\\.env" exit /b 0
set "SEED_KEY=%GEMINI_API_KEY%"
if /i "%SEED_KEY%"=="MY_GEMINI_API_KEY" set "SEED_KEY="
if /i "%SEED_KEY%"=="YOUR_GEMINI_API_KEY" set "SEED_KEY="
(
  echo # Configuracao local LightViana DMX ^(gerada automaticamente^)
  echo # Cola aqui a tua chave Gemini AI Studio para ativar o IA Preset localmente.
  echo GEMINI_API_KEY="%SEED_KEY%"
  echo APP_URL="http://localhost:3000"
  echo PORT=3000
) > "%ENV_DIR%\\.env"
exit /b 0

:find_node
set "NODE_EXE="
if exist "%~dp0runtime\\node.exe" set "NODE_EXE=%~dp0runtime\\node.exe"
if not defined NODE_EXE (
  for /f "delims=" %%I in ('where node 2^>nul') do (
    if not defined NODE_EXE set "NODE_EXE=%%I"
  )
)
if not defined NODE_EXE if exist "%ProgramFiles%\\nodejs\\node.exe" set "NODE_EXE=%ProgramFiles%\\nodejs\\node.exe"
if not defined NODE_EXE if exist "%ProgramFiles(x86)%\\nodejs\\node.exe" set "NODE_EXE=%ProgramFiles(x86)%\\nodejs\\node.exe"
if not defined NODE_EXE if exist "%LocalAppData%\\Programs\\nodejs\\node.exe" set "NODE_EXE=%LocalAppData%\\Programs\\nodejs\\node.exe"
exit /b 0

:open_browser_window
set "APP_URL=http://localhost:3000"
set "PROFILE_DIR=%~dp0WebProfile"
if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" --app=%APP_URL% --user-data-dir="%PROFILE_DIR%" --new-window
  exit /b 0
)
start "" "%APP_URL%"
exit /b 0
`);
}

export function buildInstallWindowsBat(versionTag = 'V.001'): string {
  return toCrlf(`@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul 2>nul
cd /d "%~dp0"
color 0B
title Instalador LightViana DMX ${versionTag}

if not exist "%~dp0host-server.cjs" (
  echo.
  echo ====================================================================
  echo   [ERRO] Ficheiros de instalacao em falta nesta pasta!
  echo   Se abriste este ficheiro dentro da janela do ZIP sem extrair,
  echo   clica com o botao direito no ficheiro .zip e escolhe "Extrair Tudo..."
  echo   antes de executar "Install-LightViana-Windows.bat".
  echo ====================================================================
  echo.
  pause
  exit /b 1
)

set "PKG_VER=${versionTag}"
if exist "%~dp0VERSION.txt" (
  for /f "tokens=1,2 delims=:" %%A in ('findstr /B /C:"Version:" "%~dp0VERSION.txt"') do (
    for /f "tokens=* delims= " %%V in ("%%B") do set "PKG_VER=%%V"
  )
)

set "DEFAULT_DEST=%LocalAppData%\\LightVianaDMX"
set "PREV_DIR="
for /f "tokens=2*" %%A in ('reg query "HKCU\\Software\\LightVianaDMX" /v "InstallDir" 2^>nul ^| findstr /I "InstallDir"') do (
  set "PREV_DIR=%%B"
)
if defined PREV_DIR set "DEFAULT_DEST=%PREV_DIR%"

set "PREV_VER="
for /f "tokens=2*" %%A in ('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "DisplayVersion" 2^>nul ^| findstr /I "DisplayVersion"') do (
  set "PREV_VER=%%B"
)

cls
echo.
echo ========================================================================
echo   INSTALADOR LIGHTVIANA DMX %PKG_VER%
echo   Consola DMX512 + Servidor Wi-Fi Tablet Android + Art-Net
echo ========================================================================
echo.
if exist "%DEFAULT_DEST%\\dist\\index.html" (
  if defined PREV_VER (
    echo   [Estado] Instalacao existente detetada ^(%PREV_VER%^)
  ) else (
    echo   [Estado] Instalacao existente detetada
  )
  echo   Esta nova instalacao vai atualizar os ficheiros e manter o Wi-Fi pronto.
) else (
  echo   [Estado] Nova instalacao pronta a iniciar.
)
echo.
echo   Pasta de destino sugerida:
echo   "%DEFAULT_DEST%"
echo.
set "USER_DEST="
set /p "USER_DEST=Prima ENTER para instalar aqui (ou escreva outro caminho): "
set "DEST_DIR=%DEFAULT_DEST%"
if defined USER_DEST set "USER_DEST=%USER_DEST:"=%"
if defined USER_DEST if not "%USER_DEST%"=="" set "DEST_DIR=%USER_DEST%"
if "%DEST_DIR:~-1%"=="\\" set "DEST_DIR=%DEST_DIR:~0,-1%"

echo.
echo ------------------------------------------------------------------------
echo   A instalar LightViana DMX %PKG_VER% em:
echo   "%DEST_DIR%"
echo ------------------------------------------------------------------------
echo.

echo [ 10%%] [##------------------] A encerrar servidor anterior se estiver ativo...
curl.exe -sf -X POST http://127.0.0.1:3000/api/host/shutdown >nul 2>nul && ping -n 2 127.0.0.1 >nul

echo [ 25%%] [#####---------------] A preparar pasta de instalacao...
if not exist "%DEST_DIR%" (
  mkdir "%DEST_DIR%"
  if errorlevel 1 (
    echo [ERRO] Nao foi possivel criar a pasta "%DEST_DIR%".
    pause
    exit /b 1
  )
)

echo [ 50%%] [##########----------] A copiar aplicacao e pasta fixtures/...
if /i not "%~dp0"=="%DEST_DIR%\\" (
  if exist "%~dp0dist" xcopy /E /I /Y "%~dp0dist" "%DEST_DIR%\\dist" >nul
  if exist "%~dp0fixtures" xcopy /E /I /Y "%~dp0fixtures" "%DEST_DIR%\\fixtures" >nul
  if exist "%~dp0public" xcopy /E /I /Y "%~dp0public" "%DEST_DIR%\\public" >nul
  if exist "%~dp0runtime" xcopy /E /I /Y "%~dp0runtime" "%DEST_DIR%\\runtime" >nul

  for %%F in (
    "host-server.cjs"
    "VERSION.txt"
    "lightviana.ico"
    "favicon.ico"
    "metadata.json"
    ".env.example"
    "README-WINDOWS.txt"
    "Start-LightViana-Windows.bat"
    "Install-LightViana-Windows.bat"
    "Uninstall-LightViana-Windows.bat"
    "Open-LightViana-AppWindow.bat"
  ) do (
    if exist "%~dp0%%~F" copy /Y "%~dp0%%~F" "%DEST_DIR%\\%%~F" >nul
  )
)

if not exist "%DEST_DIR%\\dist\\index.html" (
  echo [ERRO] Falha ao copiar dist\\index.html para "%DEST_DIR%".
  pause
  exit /b 1
)

if exist "%DEST_DIR%\\LightVianaDMX.exe" del /F /Q "%DEST_DIR%\\LightVianaDMX.exe" >nul 2>nul

echo [ 62%%] [############--------] A preparar ficheiro .env local...
if not exist "%DEST_DIR%\\.env" (
  set "SEED_KEY=%GEMINI_API_KEY%"
  if /i "%SEED_KEY%"=="MY_GEMINI_API_KEY" set "SEED_KEY="
  if /i "%SEED_KEY%"=="YOUR_GEMINI_API_KEY" set "SEED_KEY="
  (
    echo # Configuracao local LightViana DMX ^(gerada automaticamente pelo instalador^)
    echo # Cola aqui a tua chave Gemini AI Studio para ativar o IA Preset localmente.
    echo GEMINI_API_KEY="%SEED_KEY%"
    echo APP_URL="http://localhost:3000"
    echo PORT=3000
  ) > "%DEST_DIR%\\.env"
)

echo [ 70%%] [##############------] A verificar motor Wi-Fi Node.js...
set "FOUND_NODE="
if exist "%DEST_DIR%\\runtime\\node.exe" set "FOUND_NODE=%DEST_DIR%\\runtime\\node.exe"
if not defined FOUND_NODE (
  for /f "delims=" %%I in ('where node 2^>nul') do (
    if not defined FOUND_NODE set "FOUND_NODE=%%I"
  )
)
if not defined FOUND_NODE if exist "%ProgramFiles%\\nodejs\\node.exe" set "FOUND_NODE=%ProgramFiles%\\nodejs\\node.exe"
if not defined FOUND_NODE if exist "%ProgramFiles(x86)%\\nodejs\\node.exe" set "FOUND_NODE=%ProgramFiles(x86)%\\nodejs\\node.exe"
if not defined FOUND_NODE if exist "%LocalAppData%\\Programs\\nodejs\\node.exe" set "FOUND_NODE=%LocalAppData%\\Programs\\nodejs\\node.exe"

if defined FOUND_NODE (
  echo        Motor Node.js pronto: "%FOUND_NODE%"
) else (
  call :try_winget_node
)

echo [ 85%%] [#################---] A registar Desinstalador nas Definicoes do Windows...
reg add "HKCU\\Software\\LightVianaDMX" /v "InstallDir" /t REG_SZ /d "%DEST_DIR%" /f >nul 2>nul
reg add "HKCU\\Software\\LightVianaDMX" /v "Version" /t REG_SZ /d "%PKG_VER%" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "DisplayName" /t REG_SZ /d "LightViana DMX" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "DisplayVersion" /t REG_SZ /d "%PKG_VER%" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "Publisher" /t REG_SZ /d "LightViana" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "InstallLocation" /t REG_SZ /d "%DEST_DIR%" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "DisplayIcon" /t REG_SZ /d "%DEST_DIR%\\lightviana.ico" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "UninstallString" /t REG_SZ /d "\\"%DEST_DIR%\\Uninstall-LightViana-Windows.bat\\"" /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "NoModify" /t REG_DWORD /d 1 /f >nul 2>nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /v "NoRepair" /t REG_DWORD /d 1 /f >nul 2>nul

echo [ 95%%] [###################-] A criar lancadores no Ambiente de Trabalho e Menu Iniciar...
set "DESK_DIR=%USERPROFILE%\\Desktop"
for /f "tokens=2*" %%A in ('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders" /v "Desktop" 2^>nul ^| findstr /I "Desktop"') do (
  call set "DESK_DIR=%%B"
)
if exist "%DESK_DIR%" (
  (
    echo @echo off
    echo call "%DEST_DIR%\\Start-LightViana-Windows.bat"
  ) > "%DESK_DIR%\\LightViana DMX.bat"
)

set "SM_PROG=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs"
for /f "tokens=2*" %%A in ('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders" /v "Programs" 2^>nul ^| findstr /I "Programs"') do (
  call set "SM_PROG=%%B"
)
set "SM_DIR=%SM_PROG%\\LightViana DMX"
if not exist "%SM_DIR%" mkdir "%SM_DIR%" >nul 2>nul
if exist "%SM_DIR%" (
  (
    echo @echo off
    echo call "%DEST_DIR%\\Start-LightViana-Windows.bat"
  ) > "%SM_DIR%\\LightViana DMX.bat"
  (
    echo @echo off
    echo call "%DEST_DIR%\\Open-LightViana-AppWindow.bat"
  ) > "%SM_DIR%\\LightViana DMX (Modo Offline).bat"
  (
    echo @echo off
    echo call "%DEST_DIR%\\Uninstall-LightViana-Windows.bat"
  ) > "%SM_DIR%\\Desinstalar LightViana DMX.bat"
)

echo [100%%] [####################] Instalacao concluida com sucesso!
echo.
echo ========================================================================
echo   LightViana DMX %PKG_VER% instalado em:
echo   "%DEST_DIR%"
echo.
echo   - Lancador criado no Ambiente de Trabalho ^("LightViana DMX.bat"^)
echo   - Desinstalador registado em Definicoes -^> Aplicacoes Instaladas
echo   - Ficheiro .env local preparado em "%DEST_DIR%\\.env"
echo   - Pasta fixtures/ salvaguardada dentro da instalacao
echo ========================================================================
echo.
set "RUN_NOW="
set /p "RUN_NOW=Prima ENTER para arrancar a app e o servidor Wi-Fi (ou N + ENTER para sair): "
if /i "%RUN_NOW%"=="N" exit /b 0

start "LightViana DMX Host" "%DEST_DIR%\\Start-LightViana-Windows.bat"
exit /b 0

:try_winget_node
where winget >nul 2>nul
if errorlevel 1 (
  echo        Aviso: Node.js nao encontrado. A app funciona em Modo Offline; para Tablet Wi-Fi instala em https://nodejs.org
  exit /b 0
)
ping -n 1 -w 1200 1.1.1.1 >nul 2>nul
if errorlevel 1 (
  echo        Sem internet: Node.js ignorado. A app funciona em Modo Offline via Open-LightViana-AppWindow.bat.
  exit /b 0
)
echo        A instalar Node.js LTS oficial via Microsoft Winget...
winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements --disable-interactivity
exit /b 0
`);
}

export function buildUninstallWindowsBat(defaultVersionTag = 'V.001'): string {
  return toCrlf(`@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul 2>nul
cd /d "%~dp0"
color 0C
title Desinstalar LightViana DMX ${defaultVersionTag}

set "UNINST_DIR=%~dp0"
if "%UNINST_DIR:~-1%"=="\\" set "UNINST_DIR=%UNINST_DIR:~0,-1%"

set "PKG_VER=${defaultVersionTag}"
if exist "%UNINST_DIR%\\VERSION.txt" (
  for /f "tokens=1,2 delims=:" %%A in ('findstr /B /C:"Version:" "%UNINST_DIR%\\VERSION.txt"') do (
    for /f "tokens=* delims= " %%V in ("%%B") do set "PKG_VER=%%V"
  )
)

echo.
echo ========================================================================
echo   DESINSTALAR LIGHTVIANA DMX %PKG_VER%
echo ========================================================================
echo.
echo   Esta acao ira encerrar o servidor LightViana DMX e remover:
echo   - Pasta da aplicacao: "%UNINST_DIR%"
echo   - Lancadores do Ambiente de Trabalho e Menu Iniciar
echo   - Registo em Definicoes do Windows -^> Aplicacoes
echo.
set "CONFIRM="
set /p "CONFIRM=Escreve S e prime ENTER para desinstalar (ou ENTER para cancelar): "
if /i not "%CONFIRM%"=="S" (
  echo.
  echo Desinstalacao cancelada.
  pause
  exit /b 0
)

echo.
echo [ 20%%] [####----------------] A encerrar servidor Wi-Fi LightViana se ativo...
curl.exe -sf -X POST http://127.0.0.1:3000/api/host/shutdown >nul 2>nul && ping -n 2 127.0.0.1 >nul

echo [ 50%%] [##########----------] A remover lancadores...
set "DESK_DIR=%USERPROFILE%\\Desktop"
for /f "tokens=2*" %%A in ('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders" /v "Desktop" 2^>nul ^| findstr /I "Desktop"') do (
  call set "DESK_DIR=%%B"
)
if exist "%DESK_DIR%\\LightViana DMX.bat" del /F /Q "%DESK_DIR%\\LightViana DMX.bat" >nul 2>nul
if exist "%DESK_DIR%\\LightViana DMX.lnk" del /F /Q "%DESK_DIR%\\LightViana DMX.lnk" >nul 2>nul

set "SM_PROG=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs"
for /f "tokens=2*" %%A in ('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders" /v "Programs" 2^>nul ^| findstr /I "Programs"') do (
  call set "SM_PROG=%%B"
)
if exist "%SM_PROG%\\LightViana DMX" rmdir /S /Q "%SM_PROG%\\LightViana DMX" >nul 2>nul

echo [ 75%%] [###############-----] A remover registo do Windows...
reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" /f >nul 2>nul
reg delete "HKCU\\Software\\LightVianaDMX" /f >nul 2>nul

echo [ 95%%] [###################-] A eliminar ficheiros da pasta...
for %%D in ("dist" "fixtures" "public" "runtime" "WebProfile") do (
  if exist "%UNINST_DIR%\\%%~D" rmdir /S /Q "%UNINST_DIR%\\%%~D" >nul 2>nul
)
for %%F in (
  "host-server.cjs"
  "VERSION.txt"
  "lightviana.ico"
  "LightVianaDMX.exe"
  "favicon.ico"
  "metadata.json"
  ".env.example"
  ".env"
  "README-WINDOWS.txt"
  "Start-LightViana-Windows.bat"
  "Install-LightViana-Windows.bat"
  "Open-LightViana-AppWindow.bat"
  "Setup-LightViana.ps1"
  "Uninstall-LightViana.ps1"
) do (
  if exist "%UNINST_DIR%\\%%~F" del /F /Q "%UNINST_DIR%\\%%~F" >nul 2>nul
)

echo [100%%] [####################] Desinstalacao concluida!
echo.
echo Podes fechar esta janela agora.
pause
cd /d "%TEMP%"
(goto) 2>nul & rmdir /S /Q "%UNINST_DIR%" >nul 2>nul
`);
}

export function buildUninstallPs1(defaultVersionTag: string): Buffer {
  return withBomCrlf(`param(
  [switch]$Silent
)

$ErrorActionPreference = 'Continue'
$installDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
$regUninstall = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX'
$regApp = 'HKCU:\\Software\\LightVianaDMX'

if (-not $installDir) {
  $regLoc = (Get-ItemProperty -Path $regApp -ErrorAction SilentlyContinue).InstallDir
  if ($regLoc) { $installDir = $regLoc } else { $installDir = Join-Path $env:LocalAppData 'LightVianaDMX' }
}

$verFile = Join-Path $installDir 'VERSION.txt'
$verTag = '${defaultVersionTag}'
if (Test-Path -LiteralPath $verFile) {
  $m = Select-String -Path $verFile -Pattern 'Version:\\s*(.+)$' | Select-Object -First 1
  if ($m) { $verTag = $m.Matches[0].Groups[1].Value.Trim() }
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

function Stop-LightVianaHost {
  try {
    Invoke-WebRequest -UseBasicParsing -Method POST -Uri 'http://127.0.0.1:3000/api/host/shutdown' -TimeoutSec 2 | Out-Null
    Start-Sleep -Milliseconds 350
  } catch {}
}

function Invoke-Cleanup([string]$dir, [scriptblock]$onStep) {
  & $onStep 20 'A encerrar servidor LightViana DMX...'
  Stop-LightVianaHost

  & $onStep 50 'A remover atalhos do Ambiente de Trabalho e Menu Iniciar...'
  $deskPaths = @(
    [Environment]::GetFolderPath('Desktop'),
    [Environment]::GetFolderPath('DesktopDirectory')
  ) | Select-Object -Unique
  foreach ($d in $deskPaths) {
    if ($d) {
      foreach ($name in @('LightViana DMX.lnk', 'LightViana DMX.bat')) {
        $lnk = Join-Path $d $name
        if (Test-Path -LiteralPath $lnk) { Remove-Item -LiteralPath $lnk -Force -ErrorAction SilentlyContinue }
      }
    }
  }

  $smDir = Join-Path ([Environment]::GetFolderPath('Programs')) 'LightViana DMX'
  if (Test-Path -LiteralPath $smDir) {
    Remove-Item -LiteralPath $smDir -Recurse -Force -ErrorAction SilentlyContinue
  }

  & $onStep 75 'A remover registo das Definicoes do Windows...'
  if (Test-Path $regUninstall) { Remove-Item -Path $regUninstall -Recurse -Force -ErrorAction SilentlyContinue }
  if (Test-Path $regApp) { Remove-Item -Path $regApp -Recurse -Force -ErrorAction SilentlyContinue }

  & $onStep 92 'A eliminar ficheiros da pasta...'
  if ($dir -and (Test-Path -LiteralPath $dir)) {
    Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue | ForEach-Object {
      Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue
    }
    try {
      Set-Location $env:TEMP
      Remove-Item -LiteralPath $dir -Force -ErrorAction SilentlyContinue
    } catch {}
  }

  & $onStep 100 'Desinstalacao concluida!'
}

if ($Silent) {
  Invoke-Cleanup $installDir { param($p, $m) }
  exit 0
}

$form = New-Object System.Windows.Forms.Form
$form.Text = "Desinstalar LightViana DMX $verTag"
$form.Size = New-Object System.Drawing.Size(460, 246)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'None'
$form.AutoScaleMode = 'None'
$form.BackColor = [System.Drawing.Color]::FromArgb(11, 16, 27)
$form.ForeColor = [System.Drawing.Color]::FromArgb(241, 245, 249)

$icoPath = Join-Path $installDir 'lightviana.ico'
$logoBmp = $null
if (Test-Path -LiteralPath $icoPath) {
  try {
    $form.Icon = New-Object System.Drawing.Icon($icoPath)
    $logoBmp = $form.Icon.ToBitmap()
  } catch {}
}

$form.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(38, 49, 71), 1)
  $e.Graphics.DrawRectangle($pen, 0, 0, $s.Width - 1, $s.Height - 1)
  $pen.Dispose()
})

$hdr = New-Object System.Windows.Forms.Panel
$hdr.Location = New-Object System.Drawing.Point(1, 1)
$hdr.Size = New-Object System.Drawing.Size(458, 66)
$hdr.BackColor = [System.Drawing.Color]::FromArgb(16, 22, 36)
$form.Controls.Add($hdr)

$script:dragging = $false
$script:dragStart = New-Object System.Drawing.Point(0, 0)
$hdr.Add_MouseDown({
  param($s, $e)
  if ($e.Button -eq 'Left') {
    $script:dragging = $true
    $script:dragStart = New-Object System.Drawing.Point($e.X, $e.Y)
  }
})
$hdr.Add_MouseMove({
  param($s, $e)
  if ($script:dragging) {
    $pt = $form.PointToScreen([System.Drawing.Point]::new($e.X, $e.Y))
    $form.Location = [System.Drawing.Point]::new($pt.X - $script:dragStart.X, $pt.Y - $script:dragStart.Y)
  }
})
$hdr.Add_MouseUp({ $script:dragging = $false })

if ($logoBmp) {
  $pic = New-Object System.Windows.Forms.PictureBox
  $pic.Image = $logoBmp
  $pic.SizeMode = 'StretchImage'
  $pic.Location = New-Object System.Drawing.Point(20, 15)
  $pic.Size = New-Object System.Drawing.Size(36, 36)
  $hdr.Controls.Add($pic)
}

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = "Desinstalar LightViana DMX ($verTag)"
$lblTitle.Font = New-Object System.Drawing.Font('Segoe UI', 12.5, [System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = [System.Drawing.Color]::White
$lblTitle.Location = New-Object System.Drawing.Point(68, 13)
$lblTitle.Size = New-Object System.Drawing.Size(340, 24)
$hdr.Controls.Add($lblTitle)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = "Remove aplicacao, atalhos e registo do Windows"
$lblSub.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)
$lblSub.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblSub.Location = New-Object System.Drawing.Point(68, 38)
$lblSub.Size = New-Object System.Drawing.Size(340, 18)
$hdr.Controls.Add($lblSub)

$btnClose = New-Object System.Windows.Forms.Button
$btnClose.Text = 'X'
$btnClose.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
$btnClose.Location = New-Object System.Drawing.Point(416, 12)
$btnClose.Size = New-Object System.Drawing.Size(30, 28)
$btnClose.FlatStyle = 'Flat'
$btnClose.FlatAppearance.BorderSize = 0
$btnClose.BackColor = [System.Drawing.Color]::FromArgb(16, 22, 36)
$btnClose.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$btnClose.Add_Click({ $form.Close() })
$hdr.Controls.Add($btnClose)

$lblDesc = New-Object System.Windows.Forms.Label
$lblDesc.Text = "Pasta: $installDir"
$lblDesc.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)
$lblDesc.ForeColor = [System.Drawing.Color]::FromArgb(203, 213, 225)
$lblDesc.Location = New-Object System.Drawing.Point(24, 84)
$lblDesc.Size = New-Object System.Drawing.Size(412, 34)
$form.Controls.Add($lblDesc)

$lblStatus = New-Object System.Windows.Forms.Label
$lblStatus.Text = 'Pronto para desinstalar.'
$lblStatus.Font = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)
$lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblStatus.Location = New-Object System.Drawing.Point(24, 126)
$lblStatus.Size = New-Object System.Drawing.Size(350, 20)
$form.Controls.Add($lblStatus)

$lblPct = New-Object System.Windows.Forms.Label
$lblPct.Text = '0%'
$lblPct.TextAlign = 'MiddleRight'
$lblPct.Font = New-Object System.Drawing.Font('Consolas', 9.5, [System.Drawing.FontStyle]::Bold)
$lblPct.ForeColor = [System.Drawing.Color]::FromArgb(251, 113, 133)
$lblPct.Location = New-Object System.Drawing.Point(378, 125)
$lblPct.Size = New-Object System.Drawing.Size(58, 20)
$form.Controls.Add($lblPct)

$script:unPct = 0
$pbTrack = New-Object System.Windows.Forms.Panel
$pbTrack.Location = New-Object System.Drawing.Point(24, 152)
$pbTrack.Size = New-Object System.Drawing.Size(412, 12)
$pbTrack.BackColor = [System.Drawing.Color]::FromArgb(21, 29, 46)
$pbTrack.Add_Paint({
  param($s, $e)
  $w = $s.Width
  $h = $s.Height
  $bg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(26, 36, 56))
  $e.Graphics.FillRectangle($bg, 0, 0, $w, $h)
  $bg.Dispose()
  $fw = [int]([Math]::Round($w * ($script:unPct / 100.0)))
  if ($fw -gt 2) {
    $rect = New-Object System.Drawing.Rectangle(0, 0, $fw, $h)
    $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(244, 63, 94), [System.Drawing.Color]::FromArgb(249, 115, 22), 0.0)
    $e.Graphics.FillRectangle($br, $rect)
    $br.Dispose()
  }
})
$form.Controls.Add($pbTrack)

$btnCancel = New-Object System.Windows.Forms.Button
$btnCancel.Text = 'Cancelar'
$btnCancel.Location = New-Object System.Drawing.Point(222, 188)
$btnCancel.Size = New-Object System.Drawing.Size(96, 36)
$btnCancel.FlatStyle = 'Flat'
$btnCancel.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
$btnCancel.BackColor = [System.Drawing.Color]::FromArgb(21, 29, 46)
$btnCancel.ForeColor = [System.Drawing.Color]::White
$btnCancel.Add_Click({ $form.Close() })
$form.Controls.Add($btnCancel)

$btnUninst = New-Object System.Windows.Forms.Button
$btnUninst.Text = 'Desinstalar'
$btnUninst.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
$btnUninst.Location = New-Object System.Drawing.Point(326, 188)
$btnUninst.Size = New-Object System.Drawing.Size(110, 36)
$btnUninst.FlatStyle = 'Flat'
$btnUninst.FlatAppearance.BorderSize = 0
$btnUninst.BackColor = [System.Drawing.Color]::FromArgb(225, 29, 72)
$btnUninst.ForeColor = [System.Drawing.Color]::White
$form.Controls.Add($btnUninst)

$script:didUninstall = $false
$btnUninst.Add_Click({
  if ($script:didUninstall) {
    $form.Close()
    return
  }
  $btnUninst.Enabled = $false
  $btnCancel.Enabled = $false
  $btnClose.Enabled = $false
  Invoke-Cleanup $installDir {
    param($pct, $msg)
    $script:unPct = [Math]::Min(100, [Math]::Max(0, [int]$pct))
    $lblPct.Text = "$($script:unPct)%"
    $lblStatus.Text = $msg
    $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(248, 250, 252)
    $pbTrack.Invalidate()
    [System.Windows.Forms.Application]::DoEvents()
  }
  $script:didUninstall = $true
  $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(52, 211, 153)
  $lblPct.ForeColor = [System.Drawing.Color]::FromArgb(52, 211, 153)
  $btnUninst.BackColor = [System.Drawing.Color]::FromArgb(14, 165, 233)
  $btnUninst.ForeColor = [System.Drawing.Color]::FromArgb(9, 12, 18)
  $btnUninst.Text = 'Concluir'
  $btnUninst.Enabled = $true
  $btnClose.Enabled = $true
})

[void]$form.ShowDialog()
exit 0
`);
}

export function buildSetupPs1(defaultVersionTag: string): Buffer {
  return withBomCrlf(`param(
  [string]$ZipPath = '',
  [string]$DestDir = '',
  [string]$SourceDir = ''
)

$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.Windows.Forms.Application]::EnableVisualStyles()

if (-not $SourceDir -or [string]::IsNullOrWhiteSpace($SourceDir)) {
  $SourceDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
}
$SourceDir = $SourceDir.Trim().Trim('"').TrimEnd('\\')
$ZipPath = $ZipPath.Trim().Trim('"')

$defaultDest = Join-Path $env:LocalAppData 'LightVianaDMX'
$regAppKey = 'HKCU:\\Software\\LightVianaDMX'
$regUninstKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX'

$existingReg = Get-ItemProperty -Path $regAppKey -ErrorAction SilentlyContinue
$existingUninst = Get-ItemProperty -Path $regUninstKey -ErrorAction SilentlyContinue
$prevDir = if ($existingReg -and $existingReg.InstallDir) { [string]$existingReg.InstallDir } else { '' }
$prevVer = if ($existingUninst -and $existingUninst.DisplayVersion) { [string]$existingUninst.DisplayVersion } elseif ($existingReg -and $existingReg.Version) { [string]$existingReg.Version } else { '' }

if (-not $DestDir -or [string]::IsNullOrWhiteSpace($DestDir)) {
  if ($prevDir) { $DestDir = $prevDir } else { $DestDir = $defaultDest }
}
$DestDir = $DestDir.Trim().Trim('"').TrimEnd('\\')

$pkgVersion = '${defaultVersionTag}'
$pkgIconBytes = $null
try {
  if ($ZipPath -and (Test-Path -LiteralPath $ZipPath)) {
    $za = [IO.Compression.ZipFile]::OpenRead($ZipPath)
    $ve = $za.GetEntry('VERSION.txt')
    if ($ve) {
      $sr = New-Object IO.StreamReader($ve.Open())
      $vt = $sr.ReadToEnd()
      $sr.Dispose()
      if ($vt -match 'Version:\\s*([^\\r\\n]+)') { $pkgVersion = $Matches[1].Trim() }
    }
    $ie = $za.GetEntry('lightviana.ico')
    if ($ie) {
      $ms = New-Object IO.MemoryStream
      $s = $ie.Open()
      $s.CopyTo($ms)
      $s.Dispose()
      $pkgIconBytes = $ms.ToArray()
      $ms.Dispose()
    }
    $za.Dispose()
  }
} catch {}

$existingApiKey = ''
try {
  $candidateEnvFiles = @(
    (Join-Path $DestDir '.env'),
    (Join-Path $defaultDest '.env')
  ) | Select-Object -Unique
  foreach ($ef in $candidateEnvFiles) {
    if ($ef -and (Test-Path -LiteralPath $ef)) {
      $lineMatch = Select-String -Path $ef -Pattern '^\\s*GEMINI_API_KEY\\s*=\\s*"?([^"\\r\\n]*)"?' | Select-Object -First 1
      if ($lineMatch) {
        $val = $lineMatch.Matches[0].Groups[1].Value.Trim()
        if ($val -and $val -notmatch '^(?:MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY)$') {
          $existingApiKey = $val
          break
        }
      }
    }
  }
  if (-not $existingApiKey -and $env:GEMINI_API_KEY) {
    $envVal = $env:GEMINI_API_KEY.Trim()
    if ($envVal -and $envVal -notmatch '^(?:MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY)$') {
      $existingApiKey = $envVal
    }
  }
} catch {}

$form = New-Object System.Windows.Forms.Form
$form.Text = "LightViana DMX $pkgVersion — Instalador"
$form.Size = New-Object System.Drawing.Size(500, 412)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'None'
$form.AutoScaleMode = 'None'
$form.BackColor = [System.Drawing.Color]::FromArgb(11, 16, 27)
$form.ForeColor = [System.Drawing.Color]::FromArgb(241, 245, 249)

$logoBmp = $null
if ($pkgIconBytes) {
  try {
    $ims = New-Object IO.MemoryStream(,$pkgIconBytes)
    $form.Icon = New-Object System.Drawing.Icon($ims)
    $logoBmp = $form.Icon.ToBitmap()
  } catch {}
}

$form.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(38, 49, 71), 1)
  $e.Graphics.DrawRectangle($pen, 0, 0, $s.Width - 1, $s.Height - 1)
  $pen.Dispose()
})

# Header Card
$hdr = New-Object System.Windows.Forms.Panel
$hdr.Location = New-Object System.Drawing.Point(1, 1)
$hdr.Size = New-Object System.Drawing.Size(498, 80)
$hdr.BackColor = [System.Drawing.Color]::FromArgb(16, 22, 36)
$form.Controls.Add($hdr)

$script:dragging = $false
$script:dragStart = New-Object System.Drawing.Point(0, 0)
$hdr.Add_MouseDown({
  param($s, $e)
  if ($e.Button -eq 'Left') {
    $script:dragging = $true
    $script:dragStart = New-Object System.Drawing.Point($e.X, $e.Y)
  }
})
$hdr.Add_MouseMove({
  param($s, $e)
  if ($script:dragging) {
    $pt = $form.PointToScreen([System.Drawing.Point]::new($e.X, $e.Y))
    $form.Location = [System.Drawing.Point]::new($pt.X - $script:dragStart.X, $pt.Y - $script:dragStart.Y)
  }
})
$hdr.Add_MouseUp({ $script:dragging = $false })

if ($logoBmp) {
  $pic = New-Object System.Windows.Forms.PictureBox
  $pic.Image = $logoBmp
  $pic.SizeMode = 'StretchImage'
  $pic.Location = New-Object System.Drawing.Point(22, 18)
  $pic.Size = New-Object System.Drawing.Size(44, 44)
  $hdr.Controls.Add($pic)
}

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = 'LightViana DMX'
$lblTitle.Font = New-Object System.Drawing.Font('Segoe UI', 15, [System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = [System.Drawing.Color]::White
$lblTitle.Location = New-Object System.Drawing.Point(78, 16)
$lblTitle.Size = New-Object System.Drawing.Size(172, 28)
$hdr.Controls.Add($lblTitle)

$lblVerBadge = New-Object System.Windows.Forms.Label
$lblVerBadge.Text = $pkgVersion
$lblVerBadge.TextAlign = 'MiddleCenter'
$lblVerBadge.Font = New-Object System.Drawing.Font('Consolas', 9, [System.Drawing.FontStyle]::Bold)
$lblVerBadge.BackColor = [System.Drawing.Color]::FromArgb(14, 165, 233)
$lblVerBadge.ForeColor = [System.Drawing.Color]::FromArgb(9, 12, 18)
$lblVerBadge.Location = New-Object System.Drawing.Point(254, 21)
$lblVerBadge.Size = New-Object System.Drawing.Size(56, 20)
$hdr.Controls.Add($lblVerBadge)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = 'Consola DMX512  •  Servidor Wi-Fi Tablet  •  Art-Net'
$lblSub.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)
$lblSub.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblSub.Location = New-Object System.Drawing.Point(78, 46)
$lblSub.Size = New-Object System.Drawing.Size(360, 18)
$hdr.Controls.Add($lblSub)

$btnClose = New-Object System.Windows.Forms.Button
$btnClose.Text = 'X'
$btnClose.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
$btnClose.Location = New-Object System.Drawing.Point(454, 14)
$btnClose.Size = New-Object System.Drawing.Size(32, 28)
$btnClose.FlatStyle = 'Flat'
$btnClose.FlatAppearance.BorderSize = 0
$btnClose.BackColor = [System.Drawing.Color]::FromArgb(16, 22, 36)
$btnClose.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$hdr.Controls.Add($btnClose)

# Install State Banner
$hasPrevFiles = $false
try {
  $hasPrevFiles = ($prevDir -and (Test-Path -LiteralPath (Join-Path $prevDir 'dist\\index.html'))) -or (Test-Path -LiteralPath (Join-Path $DestDir 'dist\\index.html'))
} catch {}

$lblBanner = New-Object System.Windows.Forms.Label
if ($hasPrevFiles) {
  $verNote = if ($prevVer) { "$prevVer -> $pkgVersion" } else { $pkgVersion }
  $lblBanner.Text = "Atualizacao detetada ($verNote) — pronta a instalar."
  $lblBanner.ForeColor = [System.Drawing.Color]::FromArgb(253, 224, 71)
} else {
  $lblBanner.Text = "Instalacao rapida com servidor Wi-Fi para Tablet e pasta fixtures/."
  $lblBanner.ForeColor = [System.Drawing.Color]::FromArgb(110, 231, 183)
}
$lblBanner.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
$lblBanner.Location = New-Object System.Drawing.Point(24, 98)
$lblBanner.Size = New-Object System.Drawing.Size(452, 22)
$form.Controls.Add($lblBanner)

# Destination Folder Box
$destCard = New-Object System.Windows.Forms.Panel
$destCard.Location = New-Object System.Drawing.Point(24, 128)
$destCard.Size = New-Object System.Drawing.Size(452, 42)
$destCard.BackColor = [System.Drawing.Color]::FromArgb(16, 22, 36)
$destCard.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(30, 41, 59), 1)
  $e.Graphics.DrawRectangle($pen, 0, 0, $s.Width - 1, $s.Height - 1)
  $pen.Dispose()
})
$form.Controls.Add($destCard)

$lblDest = New-Object System.Windows.Forms.Label
$lblDest.Text = $DestDir
$lblDest.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)
$lblDest.ForeColor = [System.Drawing.Color]::FromArgb(203, 213, 225)
$lblDest.Location = New-Object System.Drawing.Point(12, 12)
$lblDest.Size = New-Object System.Drawing.Size(344, 18)
$destCard.Controls.Add($lblDest)

$btnBrowse = New-Object System.Windows.Forms.Button
$btnBrowse.Text = 'Alterar...'
$btnBrowse.Font = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)
$btnBrowse.Location = New-Object System.Drawing.Point(364, 7)
$btnBrowse.Size = New-Object System.Drawing.Size(78, 28)
$btnBrowse.FlatStyle = 'Flat'
$btnBrowse.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
$btnBrowse.BackColor = [System.Drawing.Color]::FromArgb(21, 29, 46)
$btnBrowse.ForeColor = [System.Drawing.Color]::FromArgb(186, 230, 253)
$destCard.Controls.Add($btnBrowse)

$script:selectedDest = $DestDir
$btnBrowse.Add_Click({
  $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
  $dlg.Description = 'Escolhe a pasta para instalar o LightViana DMX'
  $dlg.SelectedPath = $script:selectedDest
  if ($dlg.ShowDialog() -eq 'OK' -and $dlg.SelectedPath) {
    $script:selectedDest = $dlg.SelectedPath.Trim().TrimEnd('\\')
    $lblDest.Text = $script:selectedDest
  }
})

# Local .env / GEMINI_API_KEY Card
$envCard = New-Object System.Windows.Forms.Panel
$envCard.Location = New-Object System.Drawing.Point(24, 178)
$envCard.Size = New-Object System.Drawing.Size(452, 64)
$envCard.BackColor = [System.Drawing.Color]::FromArgb(16, 22, 36)
$envCard.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(30, 41, 59), 1)
  $e.Graphics.DrawRectangle($pen, 0, 0, $s.Width - 1, $s.Height - 1)
  $pen.Dispose()
})
$form.Controls.Add($envCard)

$lblApiKey = New-Object System.Windows.Forms.Label
$lblApiKey.Text = 'Ficheiro .env local — GEMINI_API_KEY (opcional para IA Preset offline)'
$lblApiKey.Font = New-Object System.Drawing.Font('Segoe UI', 8, [System.Drawing.FontStyle]::Bold)
$lblApiKey.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblApiKey.Location = New-Object System.Drawing.Point(12, 8)
$lblApiKey.Size = New-Object System.Drawing.Size(428, 16)
$envCard.Controls.Add($lblApiKey)

$txtApiKey = New-Object System.Windows.Forms.TextBox
$txtApiKey.Text = $existingApiKey
$txtApiKey.Font = New-Object System.Drawing.Font('Consolas', 8.5)
$txtApiKey.BackColor = [System.Drawing.Color]::FromArgb(11, 16, 27)
$txtApiKey.ForeColor = [System.Drawing.Color]::FromArgb(241, 245, 249)
$txtApiKey.BorderStyle = 'FixedSingle'
$txtApiKey.Location = New-Object System.Drawing.Point(12, 29)
$txtApiKey.Size = New-Object System.Drawing.Size(428, 24)
$envCard.Controls.Add($txtApiKey)

# Progress Line + Custom Rounded Gradient Bar
$lblStatus = New-Object System.Windows.Forms.Label
$lblStatus.Text = 'Clica em "Instalar Agora" para comecar.'
$lblStatus.Font = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)
$lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblStatus.Location = New-Object System.Drawing.Point(24, 260)
$lblStatus.Size = New-Object System.Drawing.Size(386, 20)
$form.Controls.Add($lblStatus)

$lblPct = New-Object System.Windows.Forms.Label
$lblPct.Text = '0%'
$lblPct.TextAlign = 'MiddleRight'
$lblPct.Font = New-Object System.Drawing.Font('Consolas', 10, [System.Drawing.FontStyle]::Bold)
$lblPct.ForeColor = [System.Drawing.Color]::FromArgb(56, 189, 248)
$lblPct.Location = New-Object System.Drawing.Point(416, 259)
$lblPct.Size = New-Object System.Drawing.Size(60, 20)
$form.Controls.Add($lblPct)

$script:pctVal = 0
$pbTrack = New-Object System.Windows.Forms.Panel
$pbTrack.Location = New-Object System.Drawing.Point(24, 288)
$pbTrack.Size = New-Object System.Drawing.Size(452, 14)
$pbTrack.BackColor = [System.Drawing.Color]::FromArgb(21, 29, 46)
$pbTrack.Add_Paint({
  param($s, $e)
  $w = $s.Width
  $h = $s.Height
  $bg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(26, 36, 56))
  $e.Graphics.FillRectangle($bg, 0, 0, $w, $h)
  $bg.Dispose()
  $fw = [int]([Math]::Round($w * ($script:pctVal / 100.0)))
  if ($fw -gt 2) {
    $rect = New-Object System.Drawing.Rectangle(0, 0, $fw, $h)
    $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(14, 165, 233), [System.Drawing.Color]::FromArgb(16, 185, 129), 0.0)
    $e.Graphics.FillRectangle($br, $rect)
    $br.Dispose()
  }
})
$form.Controls.Add($pbTrack)

# Footer
$lblFoot = New-Object System.Windows.Forms.Label
$lblFoot.Text = 'Inclui .env, atalhos, desinstalador e Wi-Fi'
$lblFoot.Font = New-Object System.Drawing.Font('Segoe UI', 8)
$lblFoot.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
$lblFoot.Location = New-Object System.Drawing.Point(24, 348)
$lblFoot.Size = New-Object System.Drawing.Size(200, 18)
$form.Controls.Add($lblFoot)

$btnCancel = New-Object System.Windows.Forms.Button
$btnCancel.Text = 'Cancelar'
$btnCancel.Font = New-Object System.Drawing.Font('Segoe UI', 9)
$btnCancel.Location = New-Object System.Drawing.Point(226, 338)
$btnCancel.Size = New-Object System.Drawing.Size(92, 38)
$btnCancel.FlatStyle = 'Flat'
$btnCancel.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
$btnCancel.BackColor = [System.Drawing.Color]::FromArgb(21, 29, 46)
$btnCancel.ForeColor = [System.Drawing.Color]::White
$form.Controls.Add($btnCancel)

$btnInstall = New-Object System.Windows.Forms.Button
$btnInstall.Text = 'Instalar Agora'
$btnInstall.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
$btnInstall.Location = New-Object System.Drawing.Point(326, 338)
$btnInstall.Size = New-Object System.Drawing.Size(150, 38)
$btnInstall.FlatStyle = 'Flat'
$btnInstall.FlatAppearance.BorderSize = 0
$btnInstall.BackColor = [System.Drawing.Color]::FromArgb(14, 165, 233)
$btnInstall.ForeColor = [System.Drawing.Color]::FromArgb(9, 12, 18)
$form.Controls.Add($btnInstall)

function Set-Progress([int]$pct, [string]$msg) {
  $script:pctVal = [Math]::Min(100, [Math]::Max(0, $pct))
  $lblPct.Text = "$($script:pctVal)%"
  $lblStatus.Text = $msg
  $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(226, 232, 240)
  $pbTrack.Invalidate()
  [System.Windows.Forms.Application]::DoEvents()
}

function Find-NodeExe([string]$dir) {
  $localRuntime = Join-Path $dir 'runtime\\node.exe'
  if (Test-Path -LiteralPath $localRuntime) { return $localRuntime }
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path -LiteralPath $cmd.Source)) { return $cmd.Source }
  foreach ($p in @(
    "$env:ProgramFiles\\nodejs\\node.exe",
    "\${env:ProgramFiles(x86)}\\nodejs\\node.exe",
    "$env:LocalAppData\\Programs\\nodejs\\node.exe"
  )) {
    if ($p -and (Test-Path -LiteralPath $p)) { return $p }
  }
  return ''
}

$script:installFinished = $false
$script:installedDest = ''

$closeAction = {
  if (-not $script:installFinished) {
    if ((Test-Path -LiteralPath $defaultDest) -and ((Get-ChildItem -LiteralPath $defaultDest -Force -ErrorAction SilentlyContinue | Measure-Object).Count -eq 0)) {
      Remove-Item -LiteralPath $defaultDest -Force -ErrorAction SilentlyContinue
    }
  }
  $form.Close()
}
$btnCancel.Add_Click($closeAction)
$btnClose.Add_Click($closeAction)

$btnInstall.Add_Click({
  if ($script:installFinished) {
    if ($script:installedDest) {
      $startBat = Join-Path $script:installedDest 'Start-LightViana-Windows.bat'
      if (Test-Path -LiteralPath $startBat) {
        Start-Process -FilePath $startBat -WorkingDirectory $script:installedDest -WindowStyle Minimized
      }
    }
    $form.Close()
    return
  }

  $target = $script:selectedDest.Trim().Trim('"')
  if (-not $target) {
    [System.Windows.Forms.MessageBox]::Show('Escolhe uma pasta de instalacao valida.', 'LightViana DMX', 'OK', 'Warning') | Out-Null
    return
  }

  $btnInstall.Enabled = $false
  $btnCancel.Enabled = $false
  $btnClose.Enabled = $false
  $btnBrowse.Enabled = $false
  $txtApiKey.Enabled = $false

  try {
    Set-Progress 6 'A preparar instalacao...'
    try {
      Invoke-WebRequest -UseBasicParsing -Method POST -Uri 'http://127.0.0.1:3000/api/host/shutdown' -TimeoutSec 2 | Out-Null
      Start-Sleep -Milliseconds 350
    } catch {}

    New-Item -ItemType Directory -Force -Path $target -ErrorAction Stop | Out-Null
    $normDest = [IO.Path]::GetFullPath($target).TrimEnd('\\')

    if ($ZipPath -and (Test-Path -LiteralPath $ZipPath)) {
      Set-Progress 12 'A extrair LightViana DMX e pasta fixtures/...'
      $za = [IO.Compression.ZipFile]::OpenRead($ZipPath)
      try {
        $entries = @($za.Entries | Where-Object { $_.FullName -and -not $_.FullName.EndsWith('/') })
        $total = [Math]::Max(1, $entries.Count)
        $idx = 0
        foreach ($entry in $entries) {
          $idx++
          $rel = $entry.FullName -replace '/', '\\'
          $outPath = Join-Path $normDest $rel
          $outDir = Split-Path -Parent $outPath
          if ($outDir -and -not (Test-Path -LiteralPath $outDir)) {
            New-Item -ItemType Directory -Force -Path $outDir | Out-Null
          }
          [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $outPath, $true)
          if ($idx % 4 -eq 0 -or $idx -eq $total) {
            $pct = [Math]::Min(68, 12 + [int](56 * $idx / $total))
            Set-Progress $pct "A instalar ficheiros ($idx / $total)..."
          }
        }
      } finally {
        $za.Dispose()
      }
    }

    $oldLauncherExe = Join-Path $normDest 'LightVianaDMX.exe'
    if (Test-Path -LiteralPath $oldLauncherExe) {
      Remove-Item -LiteralPath $oldLauncherExe -Force -ErrorAction SilentlyContinue
    }

    Set-Progress 72 'A gerar ficheiro .env local na pasta instalada...'
    $envPath = Join-Path $normDest '.env'
    $cleanApiKey = ($txtApiKey.Text -replace '[\\r\\n"]', '').Trim()
    if (-not $cleanApiKey -and (Test-Path -LiteralPath $envPath)) {
      try {
        $prevMatch = Select-String -Path $envPath -Pattern '^\\s*GEMINI_API_KEY\\s*=\\s*"?([^"\\r\\n]*)"?' | Select-Object -First 1
        if ($prevMatch) {
          $prevVal = $prevMatch.Matches[0].Groups[1].Value.Trim()
          if ($prevVal -and $prevVal -notmatch '^(?:MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY)$') {
            $cleanApiKey = $prevVal
          }
        }
      } catch {}
    }
    $envContent = @(
      '# Configuracao local LightViana DMX (gerada automaticamente pelo instalador)',
      '# Cola aqui a tua chave Gemini AI Studio para ativar o IA Preset em modo local.',
      ('GEMINI_API_KEY="' + $cleanApiKey + '"'),
      'APP_URL="http://localhost:3000"',
      'PORT=3000',
      ''
    ) -join [Environment]::NewLine
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllText($envPath, $envContent, $utf8NoBom)

    Set-Progress 76 'A configurar motor Wi-Fi para Tablet...'
    $nodeExe = Find-NodeExe $normDest
    if (-not $nodeExe) {
      $wingetCmd = Get-Command winget -ErrorAction SilentlyContinue
      if ($wingetCmd) {
        $hasNet = $false
        try {
          $tcp = New-Object System.Net.Sockets.TcpClient
          $iar = $tcp.BeginConnect('aka.ms', 443, $null, $null)
          $hasNet = $iar.AsyncWaitHandle.WaitOne(1500, $false) -and $tcp.Connected
          $tcp.Close()
        } catch { $hasNet = $false }
        if ($hasNet) {
          Set-Progress 78 'A instalar Node.js oficial (via Winget)...'
          try {
            Start-Process -FilePath $wingetCmd.Source -ArgumentList @('install','-e','--id','OpenJS.NodeJS.LTS','--accept-package-agreements','--accept-source-agreements','--disable-interactivity') -Wait | Out-Null
            $nodeExe = Find-NodeExe $normDest
          } catch {}
        }
      }
    }

    Set-Progress 88 'A registar Desinstalador nas Definicoes do Windows...'
    $iconFile = if (Test-Path -LiteralPath (Join-Path $normDest 'lightviana.ico')) {
      Join-Path $normDest 'lightviana.ico'
    } else {
      Join-Path $normDest 'LightVianaDMX.exe'
    }
    $iconLoc = if ($iconFile) { "$iconFile,0" } else { '' }
    $sizeKb = [int][Math]::Max(2048, ((Get-ChildItem -LiteralPath $normDest -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1KB))

    New-Item -Path $regAppKey -Force | Out-Null
    Set-ItemProperty -Path $regAppKey -Name 'InstallDir' -Value $normDest
    Set-ItemProperty -Path $regAppKey -Name 'Version' -Value $pkgVersion

    $uninstPs1 = Join-Path $normDest 'Uninstall-LightViana.ps1'
    $uninstBat = Join-Path $normDest 'Uninstall-LightViana-Windows.bat'
    New-Item -Path $regUninstKey -Force | Out-Null
    Set-ItemProperty -Path $regUninstKey -Name 'DisplayName' -Value 'LightViana DMX'
    Set-ItemProperty -Path $regUninstKey -Name 'DisplayVersion' -Value $pkgVersion
    Set-ItemProperty -Path $regUninstKey -Name 'Publisher' -Value 'LightViana'
    Set-ItemProperty -Path $regUninstKey -Name 'InstallLocation' -Value $normDest
    if ($iconFile) {
      Set-ItemProperty -Path $regUninstKey -Name 'DisplayIcon' -Value $iconFile
    }
    Set-ItemProperty -Path $regUninstKey -Name 'UninstallString' -Value "powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File \`"$uninstPs1\`""
    Set-ItemProperty -Path $regUninstKey -Name 'QuietUninstallString' -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \`"$uninstPs1\`" -Silent"
    Set-ItemProperty -Path $regUninstKey -Name 'EstimatedSize' -Value $sizeKb -Type DWord
    Set-ItemProperty -Path $regUninstKey -Name 'NoModify' -Value 1 -Type DWord
    Set-ItemProperty -Path $regUninstKey -Name 'NoRepair' -Value 1 -Type DWord

    Set-Progress 95 'A criar atalhos no Ambiente de Trabalho e Menu Iniciar...'
    $ws = New-Object -ComObject WScript.Shell
    $startBat = Join-Path $normDest 'Start-LightViana-Windows.bat'
    $desk = [Environment]::GetFolderPath('Desktop')
    if ($desk -and (Test-Path -LiteralPath $desk)) {
      $s1 = $ws.CreateShortcut((Join-Path $desk 'LightViana DMX.lnk'))
      $s1.TargetPath = $startBat
      $s1.WorkingDirectory = $normDest
      $s1.WindowStyle = 7
      $s1.Description = "LightViana DMX $pkgVersion (Consola + Wi-Fi Tablet)"
      if ($iconLoc) { $s1.IconLocation = $iconLoc }
      $s1.Save()
    }

    $smDir = Join-Path ([Environment]::GetFolderPath('Programs')) 'LightViana DMX'
    New-Item -ItemType Directory -Force -Path $smDir | Out-Null

    $s2 = $ws.CreateShortcut((Join-Path $smDir 'LightViana DMX.lnk'))
    $s2.TargetPath = $startBat
    $s2.WorkingDirectory = $normDest
    $s2.WindowStyle = 7
    if ($iconLoc) { $s2.IconLocation = $iconLoc }
    $s2.Save()

    if (Test-Path -LiteralPath $uninstBat) {
      $s4 = $ws.CreateShortcut((Join-Path $smDir 'Desinstalar LightViana DMX.lnk'))
      $s4.TargetPath = 'powershell.exe'
      $s4.Arguments = "-NoProfile -STA -ExecutionPolicy Bypass -File \`"$uninstPs1\`""
      $s4.WorkingDirectory = $normDest
      $s4.WindowStyle = 7
      if ($iconLoc) { $s4.IconLocation = $iconLoc }
      $s4.Save()
    }

    $script:installFinished = $true
    $script:installedDest = $normDest
    Set-Progress 100 "LightViana DMX $pkgVersion instalado com sucesso!"
    $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(52, 211, 153)
    $lblPct.ForeColor = [System.Drawing.Color]::FromArgb(52, 211, 153)
    $btnInstall.BackColor = [System.Drawing.Color]::FromArgb(16, 185, 129)
    $btnInstall.Text = 'Abrir LightViana DMX'
    $btnInstall.Enabled = $true
    $btnCancel.Text = 'Fechar'
    $btnCancel.Enabled = $true
    $btnClose.Enabled = $true
  } catch {
    $lblStatus.Text = "Erro: " + $_.Exception.Message
    $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(251, 113, 133)
    [System.Windows.Forms.MessageBox]::Show("Ocorreu um erro durante a instalacao:\`r\`n$($_.Exception.Message)", 'LightViana DMX Instalador', 'OK', 'Error') | Out-Null
    $btnInstall.Enabled = $true
    $btnCancel.Enabled = $true
    $btnClose.Enabled = $true
    $btnBrowse.Enabled = $true
    $txtApiKey.Enabled = $true
  }
})

$form.Add_Shown({ $form.Activate() })
[void]$form.ShowDialog()
exit 0
`);
}
