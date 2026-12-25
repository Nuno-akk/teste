#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN

#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <stdint.h>
#include <wchar.h>

static uint16_t read_u16(const uint8_t *p) {
  return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}

static uint32_t read_u32(const uint8_t *p) {
  return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static int run_hidden_powershell(const wchar_t *script) {
  wchar_t psPath[MAX_PATH];
  if (ExpandEnvironmentStringsW(L"%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", psPath, MAX_PATH) == 0) {
    wcscpy(psPath, L"powershell.exe");
  }

  wchar_t cmdLine[4096];
  _snwprintf(
    cmdLine,
    sizeof(cmdLine) / sizeof(wchar_t),
    L"\"%s\" -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command \"%s\"",
    psPath,
    script
  );
  cmdLine[(sizeof(cmdLine) / sizeof(wchar_t)) - 1] = L'\0';

  STARTUPINFOW si;
  PROCESS_INFORMATION pi;
  ZeroMemory(&si, sizeof(si));
  ZeroMemory(&pi, sizeof(pi));
  si.cb = sizeof(si);
  si.dwFlags = STARTF_USESHOWWINDOW;
  si.wShowWindow = SW_HIDE;

  if (!CreateProcessW(psPath, cmdLine, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)) {
    return -1;
  }

  WaitForSingleObject(pi.hProcess, INFINITE);
  DWORD exitCode = 1;
  GetExitCodeProcess(pi.hProcess, &exitCode);
  CloseHandle(pi.hProcess);
  CloseHandle(pi.hThread);
  return (int)exitCode;
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, LPSTR lpCmdLine, int nCmdShow) {
  (void)hInstance;
  (void)hPrevInstance;
  (void)lpCmdLine;
  (void)nCmdShow;

  wchar_t selfPath[MAX_PATH];
  if (GetModuleFileNameW(NULL, selfPath, MAX_PATH) == 0) return 1;

  HANDLE hSelf = CreateFileW(selfPath, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
  if (hSelf == INVALID_HANDLE_VALUE) {
    MessageBoxW(NULL, L"Could not open installer executable.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    return 1;
  }

  LARGE_INTEGER liSize;
  if (!GetFileSizeEx(hSelf, &liSize) || liSize.QuadPart < 64) {
    CloseHandle(hSelf);
    MessageBoxW(NULL, L"Invalid installer payload.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    return 1;
  }

  uint64_t fileSize = (uint64_t)liSize.QuadPart;
  uint64_t tailSize = fileSize > 65560 ? 65560 : fileSize;
  uint8_t *tail = (uint8_t *)HeapAlloc(GetProcessHeap(), 0, (SIZE_T)tailSize);
  if (!tail) {
    CloseHandle(hSelf);
    return 1;
  }

  LARGE_INTEGER seekPos;
  seekPos.QuadPart = (LONGLONG)(fileSize - tailSize);
  SetFilePointerEx(hSelf, seekPos, NULL, FILE_BEGIN);
  DWORD bytesRead = 0;
  ReadFile(hSelf, tail, (DWORD)tailSize, &bytesRead, NULL);

  int64_t eocdOffsetInTail = -1;
  for (int64_t i = (int64_t)bytesRead - 22; i >= 0; --i) {
    if (tail[i] == 0x50 && tail[i + 1] == 0x4B && tail[i + 2] == 0x05 && tail[i + 3] == 0x06) {
      uint16_t commentLen = read_u16(tail + i + 20);
      if (i + 22 + commentLen == (int64_t)bytesRead) {
        eocdOffsetInTail = i;
        break;
      }
    }
  }

  if (eocdOffsetInTail < 0) {
    HeapFree(GetProcessHeap(), 0, tail);
    CloseHandle(hSelf);
    MessageBoxW(NULL, L"No embedded installation archive found inside this executable.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    return 1;
  }

  uint32_t cdSize = read_u32(tail + eocdOffsetInTail + 12);
  uint32_t cdOffset = read_u32(tail + eocdOffsetInTail + 16);
  uint64_t eocdAbs = (fileSize - tailSize) + (uint64_t)eocdOffsetInTail;
  if ((uint64_t)cdSize + (uint64_t)cdOffset > eocdAbs) {
    HeapFree(GetProcessHeap(), 0, tail);
    CloseHandle(hSelf);
    MessageBoxW(NULL, L"Corrupted installer archive header.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    return 1;
  }

  uint64_t zipStart = eocdAbs - (uint64_t)cdSize - (uint64_t)cdOffset;
  uint64_t zipLen = fileSize - zipStart;
  HeapFree(GetProcessHeap(), 0, tail);

  wchar_t tempDir[MAX_PATH];
  GetTempPathW(MAX_PATH, tempDir);
  wchar_t zipPath[MAX_PATH];
  _snwprintf(zipPath, MAX_PATH, L"%sLightVianaDMX-SetupPayload.zip", tempDir);
  zipPath[MAX_PATH - 1] = L'\0';

  HANDLE hZip = CreateFileW(zipPath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
  if (hZip == INVALID_HANDLE_VALUE) {
    CloseHandle(hSelf);
    MessageBoxW(NULL, L"Could not create temporary installer archive.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    return 1;
  }

  seekPos.QuadPart = (LONGLONG)zipStart;
  SetFilePointerEx(hSelf, seekPos, NULL, FILE_BEGIN);
  uint8_t buf[65536];
  uint64_t remaining = zipLen;
  while (remaining > 0) {
    DWORD chunk = remaining > sizeof(buf) ? (DWORD)sizeof(buf) : (DWORD)remaining;
    DWORD r = 0, w = 0;
    if (!ReadFile(hSelf, buf, chunk, &r, NULL) || r == 0) break;
    WriteFile(hZip, buf, r, &w, NULL);
    remaining -= r;
  }
  CloseHandle(hZip);
  CloseHandle(hSelf);

  wchar_t installDir[MAX_PATH];
  if (ExpandEnvironmentStringsW(L"%LocalAppData%\\LightVianaDMX", installDir, MAX_PATH) == 0) {
    MessageBoxW(NULL, L"Could not resolve LocalAppData folder.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    DeleteFileW(zipPath);
    return 1;
  }

  CreateDirectoryW(installDir, NULL);

  wchar_t psScript[3072];
  _snwprintf(
    psScript,
    sizeof(psScript) / sizeof(wchar_t),
    L"$zip='%s';$dest='%s';"
    L"Add-Type -A System.IO.Compression.FileSystem;"
    L"$a=[IO.Compression.ZipFile]::OpenRead($zip);"
    L"$e=$a.GetEntry('Setup-LightViana.ps1');"
    L"if($e){"
    L"$t=Join-Path $env:TEMP 'LVSetup.ps1';"
    L"[IO.Compression.ZipFileExtensions]::ExtractToFile($e,$t,$true);"
    L"$a.Dispose();"
    L"$q=[char]34;"
    L"$al='-NoProfile -STA -ExecutionPolicy Bypass -File '+$q+$t+$q+' -ZipPath '+$q+$zip+$q+' -DestDir '+$q+$dest+$q;"
    L"$p=Start-Process powershell.exe -ArgumentList $al -NoNewWindow -Wait -PassThru;"
    L"Remove-Item $t -Force -EA 0;"
    L"exit $p.ExitCode"
    L"}else{$a.Dispose();Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force}",
    zipPath,
    installDir
  );
  psScript[(sizeof(psScript) / sizeof(wchar_t)) - 1] = L'\0';

  int rc = run_hidden_powershell(psScript);
  DeleteFileW(zipPath);

  if (rc != 0) {
    MessageBoxW(NULL, L"Installation failed while extracting files.", L"LightViana DMX Setup", MB_OK | MB_ICONERROR);
    return 1;
  }

  return 0;
}
