#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN

#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <wchar.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static volatile LONG g_running = 1;
static volatile LONG g_lastHitTick = 0;
static SOCKET g_listenSock = INVALID_SOCKET;
static wchar_t g_webRoot[MAX_PATH] = {0};

static int file_exists_w(const wchar_t *path) {
  DWORD attr = GetFileAttributesW(path);
  return attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY);
}

static int dir_exists_w(const wchar_t *path) {
  DWORD attr = GetFileAttributesW(path);
  return attr != INVALID_FILE_ATTRIBUTES && (attr & FILE_ATTRIBUTE_DIRECTORY);
}

static int is_port_listening_v4(unsigned short port) {
  SOCKET sock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  if (sock == INVALID_SOCKET) return 0;

  u_long nonblock = 1;
  ioctlsocket(sock, FIONBIO, &nonblock);

  struct sockaddr_in addr;
  ZeroMemory(&addr, sizeof(addr));
  addr.sin_family = AF_INET;
  addr.sin_port = htons(port);
  addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

  connect(sock, (struct sockaddr *)&addr, sizeof(addr));

  fd_set wfds;
  FD_ZERO(&wfds);
  FD_SET(sock, &wfds);
  struct timeval tv;
  tv.tv_sec = 0;
  tv.tv_usec = 80000; /* 80ms fast probe */

  int alive = 0;
  if (select(0, NULL, &wfds, NULL, &tv) > 0) {
    int so_error = 0;
    int len = sizeof(so_error);
    if (getsockopt(sock, SOL_SOCKET, SO_ERROR, (char *)&so_error, &len) == 0 && so_error == 0) {
      alive = 1;
    }
  }

  closesocket(sock);
  return alive;
}

static int is_lightviana_standalone_alive(unsigned short port) {
  if (!is_port_listening_v4(port)) return 0;

  SOCKET sock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  if (sock == INVALID_SOCKET) return 0;

  DWORD timeoutMs = 200;
  setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, (const char *)&timeoutMs, sizeof(timeoutMs));
  setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, (const char *)&timeoutMs, sizeof(timeoutMs));

  struct sockaddr_in addr;
  ZeroMemory(&addr, sizeof(addr));
  addr.sin_family = AF_INET;
  addr.sin_port = htons(port);
  addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

  int found = 0;
  if (connect(sock, (struct sockaddr *)&addr, sizeof(addr)) == 0) {
    const char *req = "GET /api/health HTTP/1.0\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n";
    send(sock, req, (int)strlen(req), 0);
    char buf[1024];
    int total = 0;
    int r = 0;
    while (total < (int)sizeof(buf) - 1 &&
           (r = recv(sock, buf + total, (int)sizeof(buf) - 1 - total, 0)) > 0) {
      total += r;
    }
    buf[total] = '\0';
    if (strstr(buf, "lightviana-win32") != NULL) {
      found = 1;
    }
  }

  closesocket(sock);
  return found;
}

static int send_all(SOCKET s, const char *data, int len) {
  int sent = 0;
  while (sent < len) {
    int n = send(s, data + sent, len - sent, 0);
    if (n <= 0) return -1;
    sent += n;
  }
  return 0;
}

static const char *get_mime_type(const wchar_t *path) {
  const wchar_t *dot = wcsrchr(path, L'.');
  if (!dot) return "application/octet-stream";
  if (_wcsicmp(dot, L".html") == 0 || _wcsicmp(dot, L".htm") == 0) return "text/html; charset=utf-8";
  if (_wcsicmp(dot, L".js") == 0 || _wcsicmp(dot, L".mjs") == 0) return "application/javascript; charset=utf-8";
  if (_wcsicmp(dot, L".css") == 0) return "text/css; charset=utf-8";
  if (_wcsicmp(dot, L".json") == 0) return "application/json; charset=utf-8";
  if (_wcsicmp(dot, L".webmanifest") == 0) return "application/manifest+json; charset=utf-8";
  if (_wcsicmp(dot, L".svg") == 0) return "image/svg+xml";
  if (_wcsicmp(dot, L".png") == 0) return "image/png";
  if (_wcsicmp(dot, L".ico") == 0) return "image/x-icon";
  if (_wcsicmp(dot, L".jpg") == 0 || _wcsicmp(dot, L".jpeg") == 0) return "image/jpeg";
  if (_wcsicmp(dot, L".woff2") == 0) return "font/woff2";
  if (_wcsicmp(dot, L".woff") == 0) return "font/woff";
  return "application/octet-stream";
}

static void send_simple_response(SOCKET client, const char *status, const char *ctype, const char *body, int headOnly) {
  int bodyLen = body ? (int)strlen(body) : 0;
  char hdr[512];
  int hdrLen = _snprintf(
    hdr,
    sizeof(hdr),
    "HTTP/1.1 %s\r\n"
    "Content-Type: %s\r\n"
    "Content-Length: %d\r\n"
    "Cache-Control: no-store\r\n"
    "Connection: close\r\n\r\n",
    status,
    ctype,
    bodyLen
  );
  if (hdrLen > 0) {
    send_all(client, hdr, hdrLen);
  }
  if (!headOnly && body && bodyLen > 0) {
    send_all(client, body, bodyLen);
  }
}

static int hex_val(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

static void url_decode_inplace(char *s) {
  char *dst = s;
  while (*s) {
    if (s[0] == '%' && hex_val(s[1]) >= 0 && hex_val(s[2]) >= 0) {
      *dst++ = (char)((hex_val(s[1]) << 4) | hex_val(s[2]));
      s += 3;
    } else {
      *dst++ = *s++;
    }
  }
  *dst = '\0';
}

static DWORD WINAPI serve_client_thread(LPVOID param) {
  SOCKET client = *(SOCKET *)param;
  free(param);

  DWORD timeoutMs = 5000;
  setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, (const char *)&timeoutMs, sizeof(timeoutMs));
  setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, (const char *)&timeoutMs, sizeof(timeoutMs));

  InterlockedExchange(&g_lastHitTick, (LONG)GetTickCount());

  char req[4096];
  int received = recv(client, req, (int)sizeof(req) - 1, 0);
  if (received <= 0) {
    closesocket(client);
    return 0;
  }
  req[received] = '\0';

  char method[16] = {0};
  char rawPath[1024] = {0};
  if (sscanf(req, "%15s %1023s", method, rawPath) != 2) {
    send_simple_response(client, "400 Bad Request", "text/plain; charset=utf-8", "Bad Request", 0);
    closesocket(client);
    return 0;
  }

  int headOnly = (_stricmp(method, "HEAD") == 0);
  if (_stricmp(method, "GET") != 0 && !headOnly) {
    send_simple_response(client, "405 Method Not Allowed", "text/plain; charset=utf-8", "Method Not Allowed", 0);
    closesocket(client);
    return 0;
  }

  char *q = strchr(rawPath, '?');
  if (q) *q = '\0';
  char *hash = strchr(rawPath, '#');
  if (hash) *hash = '\0';

  url_decode_inplace(rawPath);

  if (strcmp(rawPath, "/api/health") == 0) {
    send_simple_response(
      client,
      "200 OK",
      "application/json; charset=utf-8",
      "{\"ok\":true,\"app\":\"lightviana-win32\",\"standalone\":true}",
      headOnly
    );
    closesocket(client);
    return 0;
  }

  const char *relUtf8 = rawPath;
  if (relUtf8[0] == '/') relUtf8++;
  if (relUtf8[0] == '\0') relUtf8 = "index.html";

  /* Block path traversal or invalid device paths */
  if (strstr(relUtf8, "..") != NULL || strchr(relUtf8, ':') != NULL || strchr(relUtf8, '\\') != NULL) {
    send_simple_response(client, "403 Forbidden", "text/plain; charset=utf-8", "Forbidden", headOnly);
    closesocket(client);
    return 0;
  }

  wchar_t relW[MAX_PATH];
  int wlen = MultiByteToWideChar(CP_UTF8, 0, relUtf8, -1, relW, MAX_PATH);
  if (wlen <= 0) {
    send_simple_response(client, "400 Bad Request", "text/plain; charset=utf-8", "Invalid Path", headOnly);
    closesocket(client);
    return 0;
  }

  for (int i = 0; relW[i] != L'\0'; ++i) {
    if (relW[i] == L'/') relW[i] = L'\\';
  }

  wchar_t fullPath[MAX_PATH];
  _snwprintf(fullPath, MAX_PATH, L"%s\\%s", g_webRoot, relW);
  fullPath[MAX_PATH - 1] = L'\0';

  if (!file_exists_w(fullPath)) {
    /* SPA fallback for non-asset client paths */
    if (wcschr(relW, L'.') == NULL) {
      _snwprintf(fullPath, MAX_PATH, L"%s\\index.html", g_webRoot);
      fullPath[MAX_PATH - 1] = L'\0';
    }
  }

  if (!file_exists_w(fullPath)) {
    send_simple_response(client, "404 Not Found", "text/plain; charset=utf-8", "Not Found", headOnly);
    closesocket(client);
    return 0;
  }

  HANDLE hFile = CreateFileW(
    fullPath,
    GENERIC_READ,
    FILE_SHARE_READ,
    NULL,
    OPEN_EXISTING,
    FILE_ATTRIBUTE_NORMAL,
    NULL
  );
  if (hFile == INVALID_HANDLE_VALUE) {
    send_simple_response(client, "500 Internal Server Error", "text/plain; charset=utf-8", "Read Failed", headOnly);
    closesocket(client);
    return 0;
  }

  LARGE_INTEGER fsize;
  if (!GetFileSizeEx(hFile, &fsize) || fsize.QuadPart < 0 || fsize.QuadPart > 64 * 1024 * 1024) {
    CloseHandle(hFile);
    send_simple_response(client, "500 Internal Server Error", "text/plain; charset=utf-8", "Size Error", headOnly);
    closesocket(client);
    return 0;
  }

  const char *mime = get_mime_type(fullPath);
  unsigned long bodySize = (unsigned long)fsize.LowPart;
  char hdr[512];
  int hdrLen = _snprintf(
    hdr,
    sizeof(hdr),
    "HTTP/1.1 200 OK\r\n"
    "Content-Type: %s\r\n"
    "Content-Length: %lu\r\n"
    "Cache-Control: no-store\r\n"
    "Connection: close\r\n\r\n",
    mime,
    bodySize
  );
  if (hdrLen > 0) {
    send_all(client, hdr, hdrLen);
  }

  if (!headOnly) {
    char *ioBuf = (char *)malloc(32768);
    if (ioBuf) {
      DWORD bytesRead = 0;
      while (ReadFile(hFile, ioBuf, 32768, &bytesRead, NULL) && bytesRead > 0) {
        if (send_all(client, ioBuf, (int)bytesRead) != 0) break;
      }
      free(ioBuf);
    }
  }

  CloseHandle(hFile);
  closesocket(client);
  return 0;
}

static DWORD WINAPI server_accept_loop(LPVOID param) {
  (void)param;
  while (g_running) {
    SOCKET client = accept(g_listenSock, NULL, NULL);
    if (client == INVALID_SOCKET) {
      if (!g_running) break;
      Sleep(10);
      continue;
    }
    SOCKET *ps = (SOCKET *)malloc(sizeof(SOCKET));
    if (!ps) {
      closesocket(client);
      continue;
    }
    *ps = client;
    HANDLE hThread = CreateThread(NULL, 0, serve_client_thread, ps, 0, NULL);
    if (hThread) {
      CloseHandle(hThread);
    } else {
      closesocket(client);
      free(ps);
    }
  }
  return 0;
}

static int bind_loopback_server(SOCKET *outSock, unsigned short *outPort) {
  for (unsigned short port = 3847; port <= 3867; ++port) {
    SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (s == INVALID_SOCKET) continue;

    BOOL excl = TRUE;
    setsockopt(s, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, (const char *)&excl, sizeof(excl));

    struct sockaddr_in addr;
    ZeroMemory(&addr, sizeof(addr));
    addr.sin_family = AF_INET;
    addr.sin_port = htons(port);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

    if (bind(s, (struct sockaddr *)&addr, sizeof(addr)) == 0 && listen(s, 32) == 0) {
      *outSock = s;
      *outPort = port;
      return 1;
    }
    closesocket(s);
  }
  return 0;
}

static int read_app_path_reg(HKEY root, const wchar_t *subkey, wchar_t *out, DWORD outChars) {
  HKEY hKey = NULL;
  if (RegOpenKeyExW(root, subkey, 0, KEY_READ, &hKey) != ERROR_SUCCESS) return 0;
  DWORD type = 0;
  DWORD bytes = outChars * sizeof(wchar_t);
  LONG rc = RegQueryValueExW(hKey, NULL, NULL, &type, (LPBYTE)out, &bytes);
  RegCloseKey(hKey);
  if (rc == ERROR_SUCCESS && (type == REG_SZ || type == REG_EXPAND_SZ)) {
    out[outChars - 1] = L'\0';
    if (out[0] == L'"') {
      size_t len = wcslen(out);
      if (len >= 2 && out[len - 1] == L'"') {
        wmemmove(out, out + 1, len - 2);
        out[len - 2] = L'\0';
      }
    }
    return file_exists_w(out);
  }
  return 0;
}

static int find_chromium_browser(wchar_t *out, DWORD outChars) {
  if (read_app_path_reg(HKEY_LOCAL_MACHINE, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe", out, outChars)) return 1;
  if (read_app_path_reg(HKEY_CURRENT_USER, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe", out, outChars)) return 1;
  if (read_app_path_reg(HKEY_LOCAL_MACHINE, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe", out, outChars)) return 1;
  if (read_app_path_reg(HKEY_CURRENT_USER, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe", out, outChars)) return 1;

  const wchar_t *candidates[] = {
    L"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe",
    L"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe",
    L"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe",
    L"%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe",
    L"%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe",
  };
  for (size_t i = 0; i < sizeof(candidates) / sizeof(candidates[0]); ++i) {
    wchar_t expanded[MAX_PATH];
    if (ExpandEnvironmentStringsW(candidates[i], expanded, MAX_PATH) > 0 && file_exists_w(expanded)) {
      wcsncpy(out, expanded, outChars - 1);
      out[outChars - 1] = L'\0';
      return 1;
    }
  }
  return 0;
}

static void build_file_url(const wchar_t *fsPath, wchar_t *out, size_t outChars) {
  wchar_t encoded[MAX_PATH * 3];
  size_t di = 0;
  wcscpy(encoded, L"file:///");
  di = wcslen(encoded);

  for (size_t i = 0; fsPath[i] != L'\0' && di + 4 < sizeof(encoded) / sizeof(wchar_t); ++i) {
    wchar_t ch = fsPath[i];
    if (ch == L'\\') {
      encoded[di++] = L'/';
    } else if (ch == L' ') {
      encoded[di++] = L'%';
      encoded[di++] = L'2';
      encoded[di++] = L'0';
    } else if (ch == L'#') {
      encoded[di++] = L'%';
      encoded[di++] = L'2';
      encoded[di++] = L'3';
    } else {
      encoded[di++] = ch;
    }
  }
  encoded[di] = L'\0';
  wcsncpy(out, encoded, outChars - 1);
  out[outChars - 1] = L'\0';
}

static void ensure_profile_dir(const wchar_t *exeDir, wchar_t *outProfile, DWORD outChars) {
  wchar_t localApp[MAX_PATH];
  if (SUCCEEDED(SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, localApp))) {
    wchar_t appFolder[MAX_PATH];
    _snwprintf(appFolder, MAX_PATH, L"%s\\LightVianaDMX", localApp);
    appFolder[MAX_PATH - 1] = L'\0';
    if (!dir_exists_w(appFolder)) CreateDirectoryW(appFolder, NULL);

    _snwprintf(outProfile, outChars, L"%s\\LightVianaDMX\\WebProfile", localApp);
    outProfile[outChars - 1] = L'\0';
    if (!dir_exists_w(outProfile)) CreateDirectoryW(outProfile, NULL);
    return;
  }
  _snwprintf(outProfile, outChars, L"%s\\WebProfile", exeDir);
  outProfile[outChars - 1] = L'\0';
  if (!dir_exists_w(outProfile)) CreateDirectoryW(outProfile, NULL);
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, LPSTR lpCmdLine, int nCmdShow) {
  (void)hInstance;
  (void)hPrevInstance;
  (void)lpCmdLine;
  (void)nCmdShow;

  wchar_t exePath[MAX_PATH];
  DWORD n = GetModuleFileNameW(NULL, exePath, MAX_PATH);
  if (n == 0 || n >= MAX_PATH) return 1;

  wchar_t exeDir[MAX_PATH];
  wcsncpy(exeDir, exePath, MAX_PATH - 1);
  exeDir[MAX_PATH - 1] = L'\0';
  wchar_t *lastSlash = wcsrchr(exeDir, L'\\');
  if (lastSlash) *lastSlash = L'\0';

  WSADATA wsa;
  int wsaOk = (WSAStartup(MAKEWORD(2, 2), &wsa) == 0);

  wchar_t browserPath[MAX_PATH];
  int hasBrowser = find_chromium_browser(browserPath, MAX_PATH);

  /* 1. If full LightViana Host Server is already running on :3000, connect directly */
  if (wsaOk && is_port_listening_v4(3000)) {
    const wchar_t *hostUrl = L"http://localhost:3000";
    if (hasBrowser) {
      wchar_t cmdLine[MAX_PATH * 3];
      _snwprintf(cmdLine, sizeof(cmdLine) / sizeof(wchar_t), L"\"%s\" --app=\"%s\" --new-window", browserPath, hostUrl);
      cmdLine[(sizeof(cmdLine) / sizeof(wchar_t)) - 1] = L'\0';
      STARTUPINFOW si;
      PROCESS_INFORMATION pi;
      ZeroMemory(&si, sizeof(si));
      ZeroMemory(&pi, sizeof(pi));
      si.cb = sizeof(si);
      if (CreateProcessW(browserPath, cmdLine, NULL, NULL, FALSE, 0, NULL, exeDir, &si, &pi)) {
        CloseHandle(pi.hProcess);
        CloseHandle(pi.hThread);
        WSACleanup();
        return 0;
      }
    }
    ShellExecuteW(NULL, L"open", hostUrl, NULL, exeDir, SW_SHOWNORMAL);
    WSACleanup();
    return 0;
  }

  /* 2. Locate compiled dist/index.html or index.html */
  wchar_t distIndex[MAX_PATH];
  _snwprintf(distIndex, MAX_PATH, L"%s\\dist\\index.html", exeDir);
  distIndex[MAX_PATH - 1] = L'\0';
  if (file_exists_w(distIndex)) {
    _snwprintf(g_webRoot, MAX_PATH, L"%s\\dist", exeDir);
    g_webRoot[MAX_PATH - 1] = L'\0';
  } else {
    _snwprintf(distIndex, MAX_PATH, L"%s\\index.html", exeDir);
    distIndex[MAX_PATH - 1] = L'\0';
    if (!file_exists_w(distIndex)) {
      if (wsaOk) WSACleanup();
      MessageBoxW(
        NULL,
        L"LightViana DMX files (dist\\index.html) were not found in this folder.",
        L"LightViana DMX",
        MB_OK | MB_ICONERROR
      );
      return 1;
    }
    wcsncpy(g_webRoot, exeDir, MAX_PATH - 1);
    g_webRoot[MAX_PATH - 1] = L'\0';
  }

  wchar_t profileDir[MAX_PATH];
  ensure_profile_dir(exeDir, profileDir, MAX_PATH);

  /* 3. If an existing LightViana standalone loopback server is already active, open a window on it */
  if (wsaOk) {
    for (unsigned short port = 3847; port <= 3857; ++port) {
      if (is_lightviana_standalone_alive(port)) {
        wchar_t url[128];
        _snwprintf(url, 128, L"http://127.0.0.1:%u/", (unsigned)port);
        if (hasBrowser) {
          wchar_t cmdLine[MAX_PATH * 4];
          _snwprintf(
            cmdLine,
            sizeof(cmdLine) / sizeof(wchar_t),
            L"\"%s\" --app=\"%s\" --user-data-dir=\"%s\" --new-window",
            browserPath,
            url,
            profileDir
          );
          cmdLine[(sizeof(cmdLine) / sizeof(wchar_t)) - 1] = L'\0';
          STARTUPINFOW si;
          PROCESS_INFORMATION pi;
          ZeroMemory(&si, sizeof(si));
          ZeroMemory(&pi, sizeof(pi));
          si.cb = sizeof(si);
          if (CreateProcessW(browserPath, cmdLine, NULL, NULL, FALSE, 0, NULL, exeDir, &si, &pi)) {
            CloseHandle(pi.hProcess);
            CloseHandle(pi.hThread);
            WSACleanup();
            return 0;
          }
        }
        ShellExecuteW(NULL, L"open", url, NULL, exeDir, SW_SHOWNORMAL);
        WSACleanup();
        return 0;
      }
    }

    /* 4. Start embedded loopback HTTP server on 127.0.0.1 so WebSerial USB-DMX & Mic have Secure Context */
    unsigned short boundPort = 0;
    if (bind_loopback_server(&g_listenSock, &boundPort)) {
      InterlockedExchange(&g_lastHitTick, (LONG)GetTickCount());
      HANDLE hAcceptThread = CreateThread(NULL, 0, server_accept_loop, NULL, 0, NULL);

      wchar_t url[128];
      _snwprintf(url, 128, L"http://127.0.0.1:%u/", (unsigned)boundPort);

      int launchedDedicatedBrowser = 0;
      int browserStarted = 0;
      if (hasBrowser) {
        wchar_t cmdLine[MAX_PATH * 4];
        _snwprintf(
          cmdLine,
          sizeof(cmdLine) / sizeof(wchar_t),
          L"\"%s\" --app=\"%s\" --user-data-dir=\"%s\" --new-window",
          browserPath,
          url,
          profileDir
        );
        cmdLine[(sizeof(cmdLine) / sizeof(wchar_t)) - 1] = L'\0';

        STARTUPINFOW si;
        PROCESS_INFORMATION pi;
        ZeroMemory(&si, sizeof(si));
        ZeroMemory(&pi, sizeof(pi));
        si.cb = sizeof(si);

        if (CreateProcessW(browserPath, cmdLine, NULL, NULL, FALSE, 0, NULL, exeDir, &si, &pi)) {
          DWORD launchTick = GetTickCount();
          browserStarted = 1;
          launchedDedicatedBrowser = 1;
          WaitForSingleObject(pi.hProcess, INFINITE);
          CloseHandle(pi.hProcess);
          CloseHandle(pi.hThread);
          /* If browser handed off to an existing instance quickly, keep serving while active */
          if (GetTickCount() - launchTick < 4000) {
            launchedDedicatedBrowser = 0;
          }
        }
      }

      if (!launchedDedicatedBrowser) {
        if (!browserStarted) {
          ShellExecuteW(NULL, L"open", url, NULL, exeDir, SW_SHOWNORMAL);
        }
        /* Keep server alive while frontend heartbeats or page requests arrive (exit after 90s idle) */
        while (g_running) {
          Sleep(2000);
          DWORD now = GetTickCount();
          DWORD last = (DWORD)g_lastHitTick;
          if (now - last > 90000) break;
        }
      }

      g_running = 0;
      if (g_listenSock != INVALID_SOCKET) {
        closesocket(g_listenSock);
        g_listenSock = INVALID_SOCKET;
      }
      if (hAcceptThread) {
        WaitForSingleObject(hAcceptThread, 1000);
        CloseHandle(hAcceptThread);
      }
      WSACleanup();
      return 0;
    }

    WSACleanup();
  }

  /* 5. Ultimate fallback: file:// launch */
  wchar_t targetUrl[MAX_PATH * 3];
  build_file_url(distIndex, targetUrl, sizeof(targetUrl) / sizeof(wchar_t));
  if (hasBrowser) {
    wchar_t cmdLine[MAX_PATH * 4];
    _snwprintf(cmdLine, sizeof(cmdLine) / sizeof(wchar_t), L"\"%s\" --app=\"%s\" --new-window", browserPath, targetUrl);
    cmdLine[(sizeof(cmdLine) / sizeof(wchar_t)) - 1] = L'\0';
    STARTUPINFOW si;
    PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof(si));
    ZeroMemory(&pi, sizeof(pi));
    si.cb = sizeof(si);
    if (CreateProcessW(browserPath, cmdLine, NULL, NULL, FALSE, 0, NULL, exeDir, &si, &pi)) {
      CloseHandle(pi.hProcess);
      CloseHandle(pi.hThread);
      return 0;
    }
  }

  ShellExecuteW(NULL, L"open", targetUrl, NULL, exeDir, SW_SHOWNORMAL);
  return 0;
}
