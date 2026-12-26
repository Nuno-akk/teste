import {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  FileText,
  Globe,
  HardDrive,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Tablet,
  Unlock,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import {PWAInstallButton, useOfflineReady} from './PWAInstallButton';
import {useLanguage} from '../i18n/LanguageContext';
import {CONSOLE_THEMES, useTheme} from '../theme/ThemeContext';
import {AppLanguage, LANGUAGE_LABELS} from '../i18n/translations';
import {
  DEFAULT_MANUAL_CONFIG,
  generateUserManualPdf,
  type ManualConfig,
} from '../utils/manualPdfGenerator';
import {LightVianaLogo} from './LightVianaLogo';
import type {Fixture, SceneBank, ShowPreset} from '../types/dmx';

type PackageTarget = 'windows' | 'windows-exe' | 'android' | 'android-offline';

interface PackageVersionStatus {
  currentVersionNumber: number;
  currentVersionTag: string;
  lastVersionNumber: number;
  lastVersionTag: string | null;
  nextVersionNumber: number;
  nextVersionTag: string;
  downloadedTargets?: PackageTarget[];
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tabletMode: boolean;
  onToggleTabletMode: () => void;
  fixtures?: Fixture[];
  presets?: ShowPreset[];
  banks?: SceneBank[];
  appVersion?: string;
  onBuildBackupPayload?: () => Record<string, unknown>;
  onDownloadBackup: (filename?: string) => {
    presets: number;
    banks: number;
    fixtures: number;
    filename?: string;
  };
  onUploadBackup: (file: File) => Promise<boolean>;
  onFactoryReset: () => void;
}

type StatusEvent =
  | {
      kind: 'downloaded';
      presets: number;
      banks: number;
      fixtures: number;
      filename?: string;
    }
  | {kind: 'restored'}
  | {kind: 'invalid'}
  | {kind: 'reset'}
  | {kind: 'admin-downloaded'; pkgName: string}
  | {kind: 'admin-creds-updated'; username: string}
  | {kind: 'admin-app-password-updated'}
  | {kind: 'admin-manual-saved'}
  | {kind: 'admin-manual-pdf'; filename: string}
  | {kind: 'admin-error'; message?: string}
  | null;

interface AdminAuthInfo {
  usernameHint: string;
  hasCustomCredentials: boolean;
  hasEnvPassword: boolean;
  canLocalReset: boolean;
  hasRecoveryCode: boolean;
}

type PasswordChangeMode = 'current' | 'local-reset' | 'recovery';

const LANGUAGES: AppLanguage[] = ['en', 'pt-PT'];

const STORAGE_MANUAL_CONFIG_KEY = 'lightviana_manual_config_v1';

function loadStoredManualConfig(): ManualConfig {
  try {
    const raw = localStorage.getItem(STORAGE_MANUAL_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ManualConfig>;
      return {
        venueName:
          typeof parsed.venueName === 'string' && parsed.venueName.trim()
            ? parsed.venueName
            : DEFAULT_MANUAL_CONFIG.venueName,
        operatorName:
          typeof parsed.operatorName === 'string' && parsed.operatorName.trim()
            ? parsed.operatorName
            : DEFAULT_MANUAL_CONFIG.operatorName,
        customNotes:
          typeof parsed.customNotes === 'string'
            ? parsed.customNotes
            : DEFAULT_MANUAL_CONFIG.customNotes,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {...DEFAULT_MANUAL_CONFIG};
}

export function SettingsModal({
  isOpen,
  onClose,
  tabletMode,
  onToggleTabletMode,
  fixtures = [],
  presets = [],
  banks = [],
  appVersion = 'V.001',
  onBuildBackupPayload,
  onDownloadBackup,
  onUploadBackup,
  onFactoryReset,
}: SettingsModalProps) {
  const {language, setLanguage, t} = useLanguage();
  const {theme, setTheme} = useTheme();
  const isOnline = useOnlineStatus();
  const isOfflineReady = useOfflineReady();
  const [confirmReset, setConfirmReset] = useState(false);
  const [isThemeSectionOpen, setIsThemeSectionOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [backupFileName, setBackupFileName] = useState(
    () => `lightviana-backup-${new Date().toISOString().slice(0, 10)}`,
  );
  const [statusEvent, setStatusEvent] = useState<StatusEvent>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const adminSectionRef = useRef<HTMLDivElement | null>(null);
  const adminUserInputRef = useRef<HTMLInputElement | null>(null);

  // Administrator session held strictly in React memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<string | null>(null);
  const [adminAuthInfo, setAdminAuthInfo] = useState<AdminAuthInfo | null>(null);
  const [versionStatus, setVersionStatus] = useState<PackageVersionStatus | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [downloadingTarget, setDownloadingTarget] = useState<PackageTarget | null>(
    null,
  );
  const [downloadingSourceBackup, setDownloadingSourceBackup] = useState(false);
  const [sourceBackupProgress, setSourceBackupProgress] = useState<string | null>(null);
  const [sourceBackupDirectUrl, setSourceBackupDirectUrl] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [bumpingVersion, setBumpingVersion] = useState(false);
  const [isEditingCreds, setIsEditingCreds] = useState(false);
  const [newUsernameInput, setNewUsernameInput] = useState('');
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [credsSaving, setCredsSaving] = useState(false);
  const [credsError, setCredsError] = useState<string | null>(null);

  // Admin-only App Entry Password (WelcomeScreen lock) state
  const [appAccessStatus, setAppAccessStatus] = useState<{
    configured: boolean;
    usesEnvPassword: boolean;
    requiresSetup: boolean;
    updatedAt: number | null;
  } | null>(null);
  const [isEditingAppPass, setIsEditingAppPass] = useState(false);
  const [appNewPassword, setAppNewPassword] = useState('');
  const [appConfirmPassword, setAppConfirmPassword] = useState('');
  const [appPassSaving, setAppPassSaving] = useState(false);
  const [appPassError, setAppPassError] = useState<string | null>(null);

  // Locked-view self-service password change / local reset state
  const [isLockedChangeOpen, setIsLockedChangeOpen] = useState(false);
  const [lockedChangeMode, setLockedChangeMode] =
    useState<PasswordChangeMode>('current');
  const [lockedCurrentUser, setLockedCurrentUser] = useState('');
  const [lockedCurrentPassword, setLockedCurrentPassword] = useState('');
  const [lockedRecoveryCode, setLockedRecoveryCode] = useState('');
  const [lockedNewUser, setLockedNewUser] = useState('');
  const [lockedNewPassword, setLockedNewPassword] = useState('');
  const [lockedConfirmPassword, setLockedConfirmPassword] = useState('');
  const [lockedChangeSaving, setLockedChangeSaving] = useState(false);
  const [lockedChangeError, setLockedChangeError] = useState<string | null>(null);

  // Admin PDF Manual configuration
  const [manualConfig, setManualConfig] = useState<ManualConfig>(loadStoredManualConfig);
  const [manualSaving, setManualSaving] = useState(false);
  const [manualGeneratingPdf, setManualGeneratingPdf] = useState(false);

  const isFileProtocol =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' ||
      Boolean((window as unknown as {__lightvianaWin32Standalone?: boolean}).__lightvianaWin32Standalone));

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const wasOpenRef = useRef(isOpen);
  const jumpTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        setConfirmReset(false);
        setStatusEvent(null);
        setAdminAuthError(null);
        setIsEditingCreds(false);
        setCurrentPasswordInput('');
        setNewPasswordInput('');
        setConfirmPasswordInput('');
        setCredsError(null);
        setIsEditingAppPass(false);
        setAppNewPassword('');
        setAppConfirmPassword('');
        setAppPassError(null);
        setIsLockedChangeOpen(false);
        setLockedCurrentPassword('');
        setLockedRecoveryCode('');
        setLockedNewPassword('');
        setLockedConfirmPassword('');
        setLockedChangeError(null);
      }
      wasOpenRef.current = false;
      return;
    }
    wasOpenRef.current = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current !== null) {
        window.clearTimeout(jumpTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen || isFileProtocol) return;
    let cancelled = false;
    void fetch('/api/admin/auth-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdminAuthInfo | null) => {
        if (cancelled || !data) return;
        setAdminAuthInfo(data);
        setUsernameInput((prev) => (prev.trim() ? prev : data.usernameHint));
        setLockedCurrentUser((prev) => (prev.trim() ? prev : data.usernameHint));
        setLockedNewUser((prev) => (prev.trim() ? prev : data.usernameHint));
      })
      .catch(() => {
        // Ignore network errors when inspecting auth capabilities
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isFileProtocol]);

  useEffect(() => {
    if (!isOpen || !adminToken || isFileProtocol) return;
    let cancelled = false;
    void fetch('/api/admin/status', {
      headers: {Authorization: `Bearer ${adminToken}`},
    })
      .then((res) => {
        if (res.status === 401) {
          if (!cancelled) {
            handleAdminLock();
            setAdminAuthError(t.settingsAdminSessionExpired);
          }
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data: {versionStatus?: PackageVersionStatus} | null) => {
        if (!cancelled && data?.versionStatus) {
          setVersionStatus(data.versionStatus);
        }
      })
      .catch(() => {
        // Ignore network errors when inspecting version status
      });

    void fetch('/api/admin/manual-config', {
      headers: {Authorization: `Bearer ${adminToken}`},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {config?: ManualConfig} | null) => {
        if (!cancelled && data?.config) {
          setManualConfig(data.config);
          try {
            localStorage.setItem(
              STORAGE_MANUAL_CONFIG_KEY,
              JSON.stringify(data.config),
            );
          } catch {
            // Ignore storage errors
          }
        }
      })
      .catch(() => {
        // Keep local fallback
      });

    void fetch('/api/admin/app-password/status', {
      headers: {Authorization: `Bearer ${adminToken}`},
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            configured: boolean;
            usesEnvPassword: boolean;
            requiresSetup: boolean;
            updatedAt: number | null;
          } | null,
        ) => {
          if (!cancelled && data) {
            setAppAccessStatus(data);
          }
        },
      )
      .catch(() => {
        // Ignore status lookup error
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, adminToken, isFileProtocol]);

  if (!isOpen) return null;

  const handleDownloadClick = () => {
    setConfirmReset(false);
    const counts = onDownloadBackup(backupFileName);
    setStatusEvent({
      kind: 'downloaded',
      presets: counts.presets,
      banks: counts.banks,
      fixtures: counts.fixtures,
      filename: counts.filename,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setConfirmReset(false);
    setIsImporting(true);
    try {
      const ok = await onUploadBackup(file);
      setStatusEvent(ok ? {kind: 'restored'} : {kind: 'invalid'});
    } finally {
      setIsImporting(false);
    }
  };

  const handleConfirmReset = () => {
    onFactoryReset();
    setConfirmReset(false);
    setStatusEvent({kind: 'reset'});
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFileProtocol) {
      setAdminAuthError(t.settingsAdminServerOffline);
      return;
    }
    setAdminAuthLoading(true);
    setAdminAuthError(null);
    setStatusEvent(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
        versionStatus?: PackageVersionStatus;
      };
      if (!res.ok || !data.token) {
        setAdminAuthError(
          res.status === 429 && data.error ? data.error : t.settingsAdminInvalid,
        );
        return;
      }
      setAdminToken(data.token);
      setAdminUser(data.username || usernameInput.trim());
      if (data.versionStatus) {
        setVersionStatus(data.versionStatus);
      }
      setPasswordInput('');
    } catch {
      setAdminAuthError(t.settingsAdminServerOffline);
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleAdminLock = () => {
    setAdminToken(null);
    setAdminUser(null);
    setPasswordInput('');
    setAdminAuthError(null);
    setIsEditingCreds(false);
    setNewUsernameInput('');
    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setCredsError(null);
    setAppAccessStatus(null);
    setIsEditingAppPass(false);
    setAppNewPassword('');
    setAppConfirmPassword('');
    setAppPassError(null);
  };

  const handleToggleEditCreds = () => {
    if (isEditingCreds) {
      setIsEditingCreds(false);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setCredsError(null);
      return;
    }
    setNewUsernameInput(adminUser || '');
    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setCredsError(null);
    setStatusEvent(null);
    setIsEditingCreds(true);
  };

  const handleToggleLockedChange = () => {
    if (isLockedChangeOpen) {
      setIsLockedChangeOpen(false);
      setLockedCurrentPassword('');
      setLockedRecoveryCode('');
      setLockedNewPassword('');
      setLockedConfirmPassword('');
      setLockedChangeError(null);
      return;
    }
    const hintUser =
      usernameInput.trim() || adminAuthInfo?.usernameHint || 'ondaviva';
    setLockedCurrentUser(hintUser);
    setLockedNewUser(hintUser);
    setLockedCurrentPassword('');
    setLockedRecoveryCode('');
    setLockedNewPassword('');
    setLockedConfirmPassword('');
    setLockedChangeError(null);
    setAdminAuthError(null);
    setStatusEvent(null);
    setLockedChangeMode('current');
    setIsLockedChangeOpen(true);
  };

  const handleLockedChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFileProtocol) {
      setLockedChangeError(t.settingsAdminServerOffline);
      return;
    }

    const trimmedNewUser = lockedNewUser.trim();
    if (trimmedNewUser.length < 2 || trimmedNewUser.length > 32) {
      setLockedChangeError(t.settingsAdminUsernameInvalid);
      return;
    }
    if (lockedNewPassword.length < 6 || lockedNewPassword.length > 128) {
      setLockedChangeError(t.settingsAdminPasswordTooShort);
      return;
    }
    if (lockedNewPassword !== lockedConfirmPassword) {
      setLockedChangeError(t.settingsAdminPasswordMismatch);
      return;
    }

    setLockedChangeSaving(true);
    setLockedChangeError(null);
    setStatusEvent(null);

    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          mode: lockedChangeMode,
          username: lockedCurrentUser.trim(),
          currentPassword: lockedCurrentPassword,
          recoveryCode: lockedRecoveryCode.trim(),
          newUsername: trimmedNewUser,
          newPassword: lockedNewPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        code?: string;
        error?: string;
        versionStatus?: PackageVersionStatus;
      };

      if (!res.ok || !data.token || !data.username) {
        if (data.code === 'INVALID_CURRENT_PASSWORD') {
          setLockedChangeError(t.settingsAdminCurrentPasswordInvalid);
        } else if (data.code === 'INVALID_RECOVERY_CODE') {
          setLockedChangeError(t.settingsAdminInvalidRecoveryCode);
        } else if (data.code === 'INVALID_USERNAME') {
          setLockedChangeError(t.settingsAdminUsernameInvalid);
        } else if (data.code === 'INVALID_PASSWORD') {
          setLockedChangeError(t.settingsAdminPasswordTooShort);
        } else {
          setLockedChangeError(data.error || t.settingsAdminCredsUpdateError);
        }
        return;
      }

      setAdminToken(data.token);
      setAdminUser(data.username);
      setUsernameInput(data.username);
      if (data.versionStatus) {
        setVersionStatus(data.versionStatus);
      }
      setAdminAuthInfo((prev) =>
        prev
          ? {
              ...prev,
              usernameHint: data.username || prev.usernameHint,
              hasCustomCredentials: true,
            }
          : prev,
      );
      setIsLockedChangeOpen(false);
      setLockedCurrentPassword('');
      setLockedRecoveryCode('');
      setLockedNewPassword('');
      setLockedConfirmPassword('');
      setStatusEvent({kind: 'admin-creds-updated', username: data.username});
    } catch {
      setLockedChangeError(t.settingsAdminServerOffline);
    } finally {
      setLockedChangeSaving(false);
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (isFileProtocol) {
      setCredsError(t.settingsAdminServerOffline);
      return;
    }

    const trimmedUsername = newUsernameInput.trim();
    if (trimmedUsername.length < 2 || trimmedUsername.length > 32) {
      setCredsError(t.settingsAdminUsernameInvalid);
      return;
    }
    if (newPasswordInput.length < 6 || newPasswordInput.length > 128) {
      setCredsError(t.settingsAdminPasswordTooShort);
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setCredsError(t.settingsAdminPasswordMismatch);
      return;
    }

    setCredsSaving(true);
    setCredsError(null);
    setStatusEvent(null);

    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentPasswordInput,
          newUsername: trimmedUsername,
          newPassword: newPasswordInput,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        code?: string;
        error?: string;
      };

      if (res.status === 401 && data.code !== 'INVALID_CURRENT_PASSWORD') {
        handleAdminLock();
        setAdminAuthError(t.settingsAdminInvalid);
        return;
      }

      if (!res.ok || !data.token || !data.username) {
        if (data.code === 'INVALID_CURRENT_PASSWORD') {
          setCredsError(t.settingsAdminCurrentPasswordInvalid);
        } else if (data.code === 'INVALID_USERNAME') {
          setCredsError(t.settingsAdminUsernameInvalid);
        } else if (data.code === 'INVALID_PASSWORD') {
          setCredsError(t.settingsAdminPasswordTooShort);
        } else {
          setCredsError(data.error || t.settingsAdminCredsUpdateError);
        }
        return;
      }

      setAdminToken(data.token);
      setAdminUser(data.username);
      setUsernameInput(data.username);
      setAdminAuthInfo((prev) =>
        prev
          ? {
              ...prev,
              usernameHint: data.username || prev.usernameHint,
              hasCustomCredentials: true,
            }
          : prev,
      );
      setIsEditingCreds(false);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setStatusEvent({kind: 'admin-creds-updated', username: data.username});
    } catch {
      setCredsError(t.settingsAdminServerOffline);
    } finally {
      setCredsSaving(false);
    }
  };

  const handleUpdateAppPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (isFileProtocol) {
      setAppPassError(t.settingsAdminServerOffline);
      return;
    }
    if (appNewPassword.length < 6 || appNewPassword.length > 128) {
      setAppPassError(t.settingsAdminPasswordTooShort);
      return;
    }
    if (appNewPassword !== appConfirmPassword) {
      setAppPassError(t.settingsAdminPasswordMismatch);
      return;
    }

    setAppPassSaving(true);
    setAppPassError(null);
    setStatusEvent(null);
    try {
      const res = await fetch('/api/admin/app-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({newPassword: appNewPassword}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        configured?: boolean;
        usesEnvPassword?: boolean;
        requiresSetup?: boolean;
        updatedAt?: number | null;
      };
      if (res.status === 401) {
        handleAdminLock();
        setAdminAuthError(t.settingsAdminSessionExpired);
        return;
      }
      if (!res.ok || !data.ok) {
        setAppPassError(
          data.code === 'ENV_OVERRIDE_ACTIVE'
            ? language === 'pt-PT'
              ? 'A password de entrada está definida nos Secrets do servidor (APP_ACCESS_PASSWORD).'
              : 'Entry password is managed by server secret APP_ACCESS_PASSWORD.'
            : data.error || t.settingsAdminCredsUpdateError,
        );
        return;
      }
      setAppAccessStatus({
        configured: Boolean(data.configured),
        usesEnvPassword: Boolean(data.usesEnvPassword),
        requiresSetup: Boolean(data.requiresSetup),
        updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
      });
      setIsEditingAppPass(false);
      setAppNewPassword('');
      setAppConfirmPassword('');
      setStatusEvent({kind: 'admin-app-password-updated'});
    } catch {
      setAppPassError(t.settingsAdminServerOffline);
    } finally {
      setAppPassSaving(false);
    }
  };

  const getVersionTagForTarget = (target: PackageTarget): string => {
    const activeNum = versionStatus?.currentVersionNumber ?? 1;
    const activeTag =
      versionStatus?.currentVersionTag ||
      versionStatus?.nextVersionTag ||
      'V.001';
    const doneList = versionStatus?.downloadedTargets ?? [];
    if (doneList.includes(target)) {
      return `V.${String(activeNum + 1).padStart(3, '0')}`;
    }
    return activeTag;
  };

  const handleBumpVersion = async () => {
    if (!adminToken || isFileProtocol) return;
    setBumpingVersion(true);
    setStatusEvent(null);
    try {
      const res = await fetch('/api/admin/version/bump', {
        method: 'POST',
        headers: {Authorization: `Bearer ${adminToken}`},
      });
      if (res.status === 401) {
        handleAdminLock();
        setAdminAuthError(t.settingsAdminInvalid);
        return;
      }
      if (!res.ok) {
        throw new Error(t.settingsAdminDownloadError);
      }
      const data = (await res.json()) as {versionStatus?: PackageVersionStatus};
      if (data.versionStatus) {
        setVersionStatus(data.versionStatus);
        window.dispatchEvent(
          new CustomEvent('lightviana:version-updated', {
            detail: {
              versionTag: data.versionStatus.currentVersionTag,
              currentVersionTag: data.versionStatus.currentVersionTag,
              nextVersionTag: data.versionStatus.nextVersionTag,
            },
          }),
        );
      }
    } catch (err) {
      setStatusEvent({
        kind: 'admin-error',
        message: err instanceof Error ? err.message : t.settingsAdminDownloadError,
      });
    } finally {
      setBumpingVersion(false);
    }
  };

  const handleDownloadAppPackage = async (target: PackageTarget) => {
    if (!adminToken) return;
    if (isFileProtocol) {
      setStatusEvent({kind: 'admin-error', message: t.settingsAdminServerOffline});
      return;
    }
    setDownloadingTarget(target);
    setStatusEvent(null);
    const pendingTag = getVersionTagForTarget(target);
    const fallbackFilename =
      target === 'windows-exe'
        ? `LightViana-DMX-Setup-${pendingTag}.exe`
        : target === 'windows'
          ? `LightViana-DMX-Windows-${pendingTag}.zip`
          : target === 'android-offline'
            ? `LightViana-DMX-Android-${pendingTag}.html`
            : `LightViana-DMX-Android-${pendingTag}.zip`;
    try {
      let showBackup: Record<string, unknown> | undefined;
      if (onBuildBackupPayload) {
        try {
          const built = onBuildBackupPayload();
          if (built && typeof built === 'object' && !Array.isArray(built)) {
            showBackup = built;
          }
        } catch {
          showBackup = undefined;
        }
      }
      const res = await fetch(`/api/admin/download/${target}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fixtures,
          ...(showBackup ? {showBackup} : {}),
        }),
      });
      if (res.status === 401) {
        handleAdminLock();
        setAdminAuthError(t.settingsAdminSessionExpired);
        return;
      }
      if (!res.ok) {
        let serverMsg = '';
        try {
          const ct = (res.headers.get('Content-Type') || '').toLowerCase();
          if (ct.includes('application/json')) {
            const errBody = (await res.json()) as {error?: string};
            if (typeof errBody?.error === 'string' && errBody.error.trim()) {
              serverMsg = errBody.error.trim();
            }
          } else {
            const rawText = (await res.text())
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();
            if (rawText) {
              serverMsg = rawText.slice(0, 140);
            }
          }
        } catch {
          // Ignore malformed error body
        }
        const detail = serverMsg
          ? `HTTP ${res.status}: ${serverMsg}`
          : `HTTP ${res.status}`;
        throw new Error(`${t.settingsAdminDownloadError} (${detail})`);
      }

      const disposition = res.headers.get('Content-Disposition') || '';
      const headerMatch =
        disposition.match(/filename="([^"]+)"/i) ||
        disposition.match(/filename=([^;\s]+)/i);
      const appVersionHeader = res.headers.get('X-App-Version');
      const nextVersionHeader = res.headers.get('X-Next-App-Version');
      const resolvedFilename = headerMatch?.[1]?.trim() || (
        appVersionHeader
          ? target === 'windows-exe'
            ? `LightViana-DMX-Setup-${appVersionHeader}.exe`
            : target === 'windows'
              ? `LightViana-DMX-Windows-${appVersionHeader}.zip`
              : target === 'android-offline'
                ? `LightViana-DMX-Android-${appVersionHeader}.html`
                : `LightViana-DMX-Android-${appVersionHeader}.zip`
          : fallbackFilename
      );

      const contentType = (res.headers.get('Content-Type') || '').toLowerCase();
      const blob = await res.blob();
      if (blob.size < 64) {
        throw new Error(t.settingsAdminDownloadError);
      }
      const headBytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      if (target === 'windows-exe') {
        const isPe = headBytes[0] === 0x4d && headBytes[1] === 0x5a; // 'MZ'
        if (!isPe || contentType.includes('text/html') || contentType.includes('application/json')) {
          throw new Error(t.settingsAdminDownloadError);
        }
      } else if (target === 'windows' || target === 'android') {
        const isZip = headBytes[0] === 0x50 && headBytes[1] === 0x4b; // 'PK'
        if (!isZip || contentType.includes('text/html') || contentType.includes('application/json')) {
          throw new Error(t.settingsAdminDownloadError);
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = resolvedFilename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 15000);

      let syncedStatus: PackageVersionStatus | null = null;
      try {
        const statusRes = await fetch('/api/admin/status', {
          headers: {Authorization: `Bearer ${adminToken}`},
        });
        if (statusRes.ok) {
          const statusData = (await statusRes.json()) as {
            versionStatus?: PackageVersionStatus;
          };
          if (statusData.versionStatus) {
            syncedStatus = statusData.versionStatus;
            setVersionStatus(syncedStatus);
          }
        }
      } catch {
        // Fallback to headers below
      }

      if (!syncedStatus && appVersionHeader && nextVersionHeader) {
        const parseNum = (tag: string, fallback: number) => {
          const m = tag.match(/(\d+)/);
          return m ? Number(m[1]) : fallback;
        };
        const currentNum = parseNum(nextVersionHeader, 1);
        setVersionStatus((prev) => ({
          currentVersionNumber: currentNum,
          currentVersionTag: nextVersionHeader,
          lastVersionNumber: parseNum(
            appVersionHeader,
            prev?.currentVersionNumber ?? 1,
          ),
          lastVersionTag: appVersionHeader,
          nextVersionNumber: currentNum,
          nextVersionTag: nextVersionHeader,
          downloadedTargets: prev?.downloadedTargets,
        }));
      }

      const activeTagForTopBar =
        syncedStatus?.currentVersionTag ||
        appVersionHeader ||
        nextVersionHeader ||
        pendingTag;
      window.dispatchEvent(
        new CustomEvent('lightviana:version-updated', {
          detail: {
            versionTag: activeTagForTopBar,
            currentVersionTag: activeTagForTopBar,
            nextVersionTag: syncedStatus?.nextVersionTag || nextVersionHeader,
          },
        }),
      );

      setStatusEvent({kind: 'admin-downloaded', pkgName: resolvedFilename});
    } catch (err) {
      setStatusEvent({
        kind: 'admin-error',
        message: err instanceof Error ? err.message : t.settingsAdminDownloadError,
      });
    } finally {
      setDownloadingTarget(null);
    }
  };

  const readDownloadErrorDetail = async (res: Response): Promise<string> => {
    let serverMsg = '';
    try {
      const ct = (res.headers.get('Content-Type') || '').toLowerCase();
      if (ct.includes('application/json')) {
        const errBody = (await res.json()) as {error?: string};
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          serverMsg = errBody.error.trim();
        }
      } else {
        const rawText = (await res.text())
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (rawText) {
          serverMsg = rawText.slice(0, 140);
        }
      }
    } catch {
      // Ignore malformed error body
    }
    return serverMsg
      ? `HTTP ${res.status}: ${serverMsg}`
      : `HTTP ${res.status}`;
  };

  const decodeBase64ToBytes = (base64: string): Uint8Array<ArrayBuffer> => {
    const binary = window.atob(base64);
    const buf = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 15000);
  };

  const handleDownloadSourceBackup = async () => {
    if (!adminToken) return;
    if (isFileProtocol) {
      setStatusEvent({kind: 'admin-error', message: t.settingsAdminServerOffline});
      return;
    }
    setDownloadingSourceBackup(true);
    setSourceBackupProgress('...');
    setSourceBackupDirectUrl(null);
    setStatusEvent(null);
    const activeVer = versionStatus?.currentVersionTag || appVersion || 'V.001';
    const dateTag = new Date().toISOString().slice(0, 10);
    const fallbackFilename = `LightViana-DMX-FullApp-Backup-${dateTag}-${activeVer}.zip`;
    try {
      let serializedBody: string | null = null;
      if (onBuildBackupPayload) {
        try {
          const showBackup = onBuildBackupPayload();
          serializedBody = JSON.stringify({showBackup});
        } catch {
          serializedBody = null;
        }
      }

      // Primary path: chunked JSON base64 transfer (avoids proxy/extension/iframe blocks on
      // large single application/zip + Content-Disposition fetch responses).
      let prepRes: Response | null = null;
      let lastNetworkError = '';
      if (serializedBody) {
        try {
          const attemptRes = await fetch('/api/admin/backup-archive-prepare', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${adminToken}`,
              'Content-Type': 'application/json',
            },
            body: serializedBody,
            cache: 'no-store',
          });
          if (attemptRes.status === 401) {
            handleAdminLock();
            setAdminAuthError(t.settingsAdminSessionExpired);
            return;
          }
          if (attemptRes.ok) {
            prepRes = attemptRes;
          }
        } catch (err) {
          lastNetworkError = err instanceof Error ? err.message : String(err);
        }
      }

      if (!prepRes) {
        try {
          const lightRes = await fetch('/api/admin/backup-archive-prepare', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${adminToken}`,
              'Content-Type': 'application/json',
            },
            body: '{}',
            cache: 'no-store',
          });
          if (lightRes.status === 401) {
            handleAdminLock();
            setAdminAuthError(t.settingsAdminSessionExpired);
            return;
          }
          if (lightRes.ok) {
            prepRes = lightRes;
          } else {
            const detail = await readDownloadErrorDetail(lightRes);
            throw new Error(`${t.settingsAdminDownloadError} (${detail})`);
          }
        } catch (err) {
          lastNetworkError = err instanceof Error ? err.message : String(err);
          throw new Error(
            `${t.settingsAdminDownloadError} (${lastNetworkError || 'network error'})`,
          );
        }
      }

      const meta = (await prepRes.json()) as {
        archiveId: string;
        downloadTicket?: string;
        filename?: string;
        totalBytes: number;
        chunkCount: number;
      };

      const resolvedFilename = meta.filename?.trim() || fallbackFilename;
      if (meta.downloadTicket) {
        setSourceBackupDirectUrl({
          url: `/api/admin/backup-archive-file?ticket=${encodeURIComponent(meta.downloadTicket)}`,
          filename: resolvedFilename,
        });
      }

      const parts: Uint8Array<ArrayBuffer>[] = [];
      let receivedBytes = 0;
      for (let i = 0; i < meta.chunkCount; i += 1) {
        setSourceBackupProgress(`${i + 1}/${meta.chunkCount}`);
        const chunkRes = await fetch(
          `/api/admin/backup-archive-chunk?id=${encodeURIComponent(meta.archiveId)}&part=${i}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${adminToken}`,
            },
            cache: 'no-store',
          },
        );
        if (chunkRes.status === 401) {
          handleAdminLock();
          setAdminAuthError(t.settingsAdminSessionExpired);
          return;
        }
        if (!chunkRes.ok) {
          const detail = await readDownloadErrorDetail(chunkRes);
          throw new Error(`${t.settingsAdminDownloadError} (${detail})`);
        }
        const chunkPayload = (await chunkRes.json()) as {data?: string};
        if (typeof chunkPayload.data !== 'string') {
          throw new Error(`${t.settingsAdminDownloadError} (invalid chunk ${i + 1})`);
        }
        const bytes = decodeBase64ToBytes(chunkPayload.data);
        parts.push(bytes);
        receivedBytes += bytes.byteLength;
      }

      if (receivedBytes < 64 || parts.length === 0) {
        throw new Error(
          `${t.settingsAdminDownloadError} (${receivedBytes}B)`,
        );
      }
      if (parts[0][0] !== 0x50 || parts[0][1] !== 0x4b) {
        throw new Error(`${t.settingsAdminDownloadError} (invalid ZIP header)`);
      }

      const blob = new Blob(parts, {type: 'application/zip'});
      triggerBlobDownload(blob, resolvedFilename);
      setStatusEvent({kind: 'admin-downloaded', pkgName: resolvedFilename});
    } catch (err) {
      setStatusEvent({
        kind: 'admin-error',
        message: err instanceof Error ? err.message : t.settingsAdminDownloadError,
      });
    } finally {
      setDownloadingSourceBackup(false);
      setSourceBackupProgress(null);
    }
  };

  const handleJumpToAdminBackup = () => {
    adminSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    if (jumpTimerRef.current !== null) {
      window.clearTimeout(jumpTimerRef.current);
    }
    jumpTimerRef.current = window.setTimeout(() => {
      jumpTimerRef.current = null;
      adminUserInputRef.current?.focus();
    }, 250);
  };

  const handleSaveManualConfig = async (showFeedback = true): Promise<ManualConfig> => {
    setManualSaving(true);
    if (showFeedback) setStatusEvent(null);
    const updatedLocal: ManualConfig = {
      ...manualConfig,
      updatedAt: new Date().toISOString(),
    };
    try {
      try {
        localStorage.setItem(
          STORAGE_MANUAL_CONFIG_KEY,
          JSON.stringify(updatedLocal),
        );
      } catch {
        // Ignore storage errors
      }
      if (adminToken && !isFileProtocol) {
        const res = await fetch('/api/admin/manual-config', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(updatedLocal),
        });
        if (res.ok) {
          const data = (await res.json()) as {config?: ManualConfig};
          if (data.config) {
            setManualConfig(data.config);
            try {
              localStorage.setItem(
                STORAGE_MANUAL_CONFIG_KEY,
                JSON.stringify(data.config),
              );
            } catch {
              // Ignore storage errors
            }
            if (showFeedback) setStatusEvent({kind: 'admin-manual-saved'});
            return data.config;
          }
        }
      }
      setManualConfig(updatedLocal);
      if (showFeedback) setStatusEvent({kind: 'admin-manual-saved'});
      return updatedLocal;
    } finally {
      setManualSaving(false);
    }
  };

  const handleDownloadManualPdf = async () => {
    setManualGeneratingPdf(true);
    setStatusEvent(null);
    try {
      const latestConfig = await handleSaveManualConfig(false);
      const effectiveVersion =
        versionStatus?.currentVersionTag || appVersion || 'V.001';
      const result = generateUserManualPdf({
        fixtures,
        presets,
        banks,
        appVersion: effectiveVersion,
        config: latestConfig,
      });
      setStatusEvent({kind: 'admin-manual-pdf', filename: result.filename});
    } catch (err) {
      setStatusEvent({
        kind: 'admin-error',
        message: err instanceof Error ? err.message : t.settingsAdminDownloadError,
      });
    } finally {
      setManualGeneratingPdf(false);
    }
  };

  const statusText = statusEvent
    ? statusEvent.kind === 'downloaded'
      ? t.settingsBackupDownloaded(
          statusEvent.presets,
          statusEvent.banks,
          statusEvent.fixtures,
          statusEvent.filename,
        )
      : statusEvent.kind === 'restored'
        ? t.settingsBackupRestored
        : statusEvent.kind === 'reset'
          ? t.settingsResetSuccess
          : statusEvent.kind === 'admin-downloaded'
            ? t.settingsAdminDownloaded(statusEvent.pkgName)
            : statusEvent.kind === 'admin-creds-updated'
              ? t.settingsAdminCredsUpdated(statusEvent.username)
              : statusEvent.kind === 'admin-app-password-updated'
                ? language === 'pt-PT'
                  ? 'Password de entrada da aplicação atualizada com sucesso.'
                  : 'App entry password updated successfully.'
                : statusEvent.kind === 'admin-manual-saved'
                  ? t.settingsAdminManualSaved
                  : statusEvent.kind === 'admin-manual-pdf'
                    ? t.settingsAdminManualPdfReady(statusEvent.filename)
                    : statusEvent.kind === 'admin-error'
                      ? statusEvent.message || t.settingsAdminDownloadError
                      : t.settingsBackupInvalid
    : null;

  const isStatusError =
    statusEvent?.kind === 'invalid' || statusEvent?.kind === 'admin-error';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/15 bg-[#101624] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/8 pb-3.5">
          <div className="flex items-center gap-3">
            <LightVianaLogo size={34} variant="mark" />
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-base font-semibold text-white"
              >
                {t.settingsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">{t.settingsSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Language Selection */}
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-white">
              <Globe className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.settingsLanguageLabel}</span>
            </div>
            <p className="mb-3 text-xs text-slate-400">{t.settingsLanguageHint}</p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {LANGUAGES.map((code) => {
                const selected = language === code;
                const info = LANGUAGE_LABELS[code];
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    aria-pressed={selected}
                    className={`flex min-h-[52px] items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                      selected
                        ? 'border-sky-500 bg-sky-500/15 text-white shadow-[0_0_16px_rgba(14,165,233,0.18)]'
                        : 'border-white/10 bg-[#0B101B] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">{info.native}</div>
                      <div className="text-[11px] text-slate-400">{info.subtitle}</div>
                    </div>
                    {selected && <Check className="h-4 w-4 shrink-0 text-sky-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Selection (collapsible) */}
          <div className="border-t border-white/8 pt-4">
            {(() => {
              const activeThemeMeta = CONSOLE_THEMES.find((item) => item.id === theme);
              const activeThemeLabel =
                t.settingsThemeNames[theme]?.name ?? activeThemeMeta?.id ?? theme;
              return (
                <button
                  type="button"
                  onClick={() => setIsThemeSectionOpen((prev) => !prev)}
                  aria-expanded={isThemeSectionOpen}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0B101B] px-3.5 py-2.5 text-left transition-colors hover:border-white/25 hover:bg-[#101626]"
                >
                  <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white">
                    <Palette className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <span className="truncate">{t.settingsThemeLabel}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {activeThemeMeta && (
                      <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                        <span
                          aria-hidden="true"
                          className="inline-block h-3 w-3 rounded-sm border border-white/25"
                          style={{backgroundColor: activeThemeMeta.swatchAccent}}
                        />
                        <span className="hidden max-w-[140px] truncate sm:inline">
                          {activeThemeLabel}
                        </span>
                      </span>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 transition-transform ${
                        isThemeSectionOpen ? 'rotate-180 text-sky-400' : ''
                      }`}
                    />
                  </span>
                </button>
              );
            })()}

            {isThemeSectionOpen && (
              <div className="mt-3">
                <p className="mb-3 text-xs text-slate-400">{t.settingsThemeHint}</p>

                {(
                  [
                    {key: 'hardware', label: t.settingsThemeGroupHardware},
                    {key: 'classic', label: t.settingsThemeGroupClassic},
                  ] as const
                ).map((group, groupIdx) => {
                  const items = CONSOLE_THEMES.filter((item) => item.category === group.key);
                  return (
                    <div key={group.key} className={groupIdx > 0 ? 'mt-4' : ''}>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                        {group.label}
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {items.map((item) => {
                          const selected = theme === item.id;
                          const label = t.settingsThemeNames[item.id] ?? {
                            name: item.id,
                            desc: '',
                          };
                          const isHardware = item.category === 'hardware';
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setTheme(item.id)}
                              aria-pressed={selected}
                              className={`flex min-h-[60px] items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
                                selected
                                  ? 'border-sky-500 bg-sky-500/15 text-white'
                                  : 'border-white/10 bg-[#0B101B] text-slate-300 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  aria-hidden="true"
                                  className={`relative inline-flex h-9 w-10 shrink-0 overflow-hidden rounded-md border ${
                                    isHardware
                                      ? 'border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_6px_rgba(0,0,0,0.6)]'
                                      : 'border-white/15'
                                  }`}
                                  style={{backgroundColor: item.swatchBase}}
                                >
                                  <span
                                    className="h-full w-3/5"
                                    style={{
                                      backgroundColor: item.swatchPanel,
                                      backgroundImage: item.swatchTexture,
                                      backgroundSize:
                                        item.id === 'matte-roadcase' ? '5px 5px, 100% 100%' : undefined,
                                    }}
                                  />
                                  <span className="flex h-full w-2/5 flex-col border-l border-black/40">
                                    <span
                                      className="h-2/3 w-full"
                                      style={{
                                        backgroundColor: item.swatchCard,
                                        backgroundImage: item.swatchTexture,
                                        backgroundSize:
                                          item.id === 'matte-roadcase'
                                            ? '5px 5px, 100% 100%'
                                            : undefined,
                                      }}
                                    />
                                    <span
                                      className="h-1/3 w-full border-t border-black/45"
                                      style={{backgroundColor: item.swatchAccent}}
                                    />
                                  </span>
                                  {isHardware && (
                                    <span
                                      className="pointer-events-none absolute inset-0 rounded-md"
                                      style={{
                                        boxShadow:
                                          'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.55)',
                                      }}
                                    />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-semibold text-white">
                                    {label.name}
                                  </div>
                                  <div className="truncate text-[11px] text-slate-400">
                                    {label.desc}
                                  </div>
                                </div>
                              </div>
                              {selected && (
                                <Check className="h-4 w-4 shrink-0 text-sky-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interface & Touch */}
          <div className="border-t border-white/8 pt-4">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-white">
              <Tablet className="h-3.5 w-3.5 text-amber-400" />
              <span>{t.settingsInterfaceLabel}</span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0B101B] px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-white">
                  {t.settingsTabletModeLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {t.settingsTabletModeHint}
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleTabletMode}
                aria-pressed={tabletMode}
                className={`min-h-[36px] shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tabletMode
                    ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-[#151D2E] text-slate-300 hover:text-white'
                }`}
              >
                {tabletMode ? t.settingsOn : t.settingsOff}
              </button>
            </div>
          </div>

          {/* Offline Mode & PWA Installation */}
          <div className="border-t border-white/8 pt-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <WifiOff className="h-3.5 w-3.5 text-emerald-400" />
                <span>{t.settingsOfflineLabel}</span>
              </div>
              <span
                className={`text-[11px] font-medium ${
                  isOnline ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {isOnline
                  ? t.settingsOfflineConnOnline
                  : t.settingsOfflineConnOffline}
              </span>
            </div>
            <p className="mb-3 text-xs text-slate-400">{t.settingsOfflineHint}</p>

            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-white/10 bg-[#0B101B] px-3.5 py-3">
              <span
                className={`text-xs font-medium ${
                  isOfflineReady ? 'text-emerald-300' : 'text-slate-400'
                }`}
              >
                {isOfflineReady
                  ? t.settingsOfflineReady
                  : t.settingsOfflineSyncing}
              </span>
              <PWAInstallButton />
            </div>
          </div>

          {/* Full Backup Download & Upload */}
          <div className="border-t border-white/8 pt-4">
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-white">
              <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t.settingsBackupLabel}</span>
            </div>
            <p className="mb-3 text-xs text-slate-400">{t.settingsBackupHint}</p>

            <div className="mb-3">
              <label
                htmlFor="backup-filename-input"
                className="mb-1 block text-[11px] font-medium text-slate-300"
              >
                {t.settingsBackupFilenameLabel}
              </label>
              <div className="flex items-center overflow-hidden rounded-lg border border-white/15 bg-[#0B101B] focus-within:border-sky-500">
                <input
                  id="backup-filename-input"
                  type="text"
                  value={backupFileName}
                  onChange={(e) => setBackupFileName(e.target.value)}
                  placeholder={t.settingsBackupFilenamePlaceholder}
                  className="h-9 min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
                <span className="border-l border-white/10 bg-[#151D2E] px-2.5 py-2 font-mono-tabular text-[11px] font-medium text-slate-400">
                  .json
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadClick}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0B101B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-sky-500/50 hover:bg-[#151D2E]"
              >
                <Download className="h-4 w-4 shrink-0 text-sky-400" />
                <span>{t.settingsDownloadBackup}</span>
              </button>

              <button
                type="button"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0B101B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-amber-500/50 hover:bg-[#151D2E] disabled:opacity-50"
              >
                <Upload className="h-4 w-4 shrink-0 text-amber-400" />
                <span>{t.settingsUploadBackup}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </div>

            <div className="mt-3 rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3">
              <p className="mb-2 text-[11px] leading-relaxed text-slate-300">
                {t.settingsBackupSourceHint}
              </p>
              {adminToken ? (
                <button
                  type="button"
                  disabled={downloadingSourceBackup || downloadingTarget !== null}
                  onClick={() => void handleDownloadSourceBackup()}
                  className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-100 transition-colors hover:bg-indigo-500/30 disabled:opacity-50"
                >
                  {downloadingSourceBackup ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-300" />
                  ) : (
                    <Archive className="h-4 w-4 shrink-0 text-indigo-300" />
                  )}
                  <span>
                    {downloadingSourceBackup && sourceBackupProgress
                      ? `${t.settingsAdminDownloadSourceBackup} (${sourceBackupProgress})`
                      : t.settingsAdminDownloadSourceBackup}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleJumpToAdminBackup}
                  className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-indigo-400/35 bg-[#0B101B] px-3 py-1.5 text-xs font-semibold text-indigo-200 transition-colors hover:border-indigo-400/60 hover:bg-[#151D2E]"
                >
                  <Archive className="h-4 w-4 shrink-0 text-indigo-400" />
                  <span>{t.settingsBackupSourceUnlockBtn}</span>
                </button>
              )}
              {(statusEvent?.kind === 'admin-error' ||
                statusEvent?.kind === 'admin-downloaded') &&
                statusText && (
                  <div
                    role="status"
                    className={`mt-2 rounded-lg border px-3 py-1.5 text-[11px] font-medium ${
                      statusEvent.kind === 'admin-error'
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                        : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {statusText}
                  </div>
                )}
              {sourceBackupDirectUrl && (
                <a
                  href={sourceBackupDirectUrl.url}
                  download={sourceBackupDirectUrl.filename}
                  rel="noopener"
                  onClick={() => setSourceBackupDirectUrl(null)}
                  className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-indigo-400/35 bg-[#0B101B] px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 hover:bg-[#151D2E]"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                  <span>{sourceBackupDirectUrl.filename}</span>
                </a>
              )}
            </div>
          </div>

          {/* Administrator Mode: Full Windows & Android App Packages */}
          <div ref={adminSectionRef} className="border-t border-white/8 pt-4">
            <div className="rounded-lg border border-sky-500/25 bg-[#0B101B] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-sky-400" />
                  <span>{t.settingsAdminLabel}</span>
                </div>

                {adminToken && adminUser && (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-200">
                      <Unlock className="h-3 w-3" />
                      {t.settingsAdminUnlockedBadge(adminUser)}
                    </span>
                    <button
                      type="button"
                      onClick={handleAdminLock}
                      className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#151D2E] px-2 py-0.5 text-[11px] font-medium text-slate-300 hover:text-white"
                    >
                      <Lock className="h-3 w-3" />
                      <span>{t.settingsAdminLockBtn}</span>
                    </button>
                  </div>
                )}
              </div>

              <p className="mt-1 text-[11px] text-slate-400">{t.settingsAdminHint}</p>

              {!adminToken ? (
                <div className="mt-3 space-y-3">
                  {adminAuthInfo && (
                    <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 px-2.5 py-2 text-[11px] leading-relaxed text-slate-300">
                      {adminAuthInfo.hasCustomCredentials
                        ? t.settingsAdminCustomActiveHint(adminAuthInfo.usernameHint)
                        : adminAuthInfo.hasEnvPassword
                          ? t.settingsAdminEnvManagedHint
                          : t.settingsAdminDefaultActiveHint(adminAuthInfo.usernameHint)}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handleAdminLogin(e)}
                    className="space-y-2.5"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="admin-username"
                          className="mb-1 block text-[11px] font-medium text-slate-300"
                        >
                          {t.settingsAdminUsernameLabel}
                        </label>
                        <input
                          ref={adminUserInputRef}
                          id="admin-username"
                          type="text"
                          autoComplete="username"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value)}
                          required
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#101624] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="admin-password"
                          className="mb-1 block text-[11px] font-medium text-slate-300"
                        >
                          {t.settingsAdminPasswordLabel}
                        </label>
                        <input
                          id="admin-password"
                          type="password"
                          autoComplete="current-password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          required
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#101624] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {adminAuthError && (
                      <div className="rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                        {adminAuthError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="submit"
                        disabled={adminAuthLoading}
                        className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-50"
                      >
                        {adminAuthLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        <span>{t.settingsAdminUnlockBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleLockedChange}
                        aria-expanded={isLockedChangeOpen}
                        className={`flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          isLockedChangeOpen
                            ? 'border-sky-500/50 bg-sky-500/15 text-sky-100'
                            : 'border-white/15 bg-[#151D2E] text-slate-200 hover:border-sky-500/40 hover:text-white'
                        }`}
                      >
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                        <span>{t.settingsAdminForgotOrChangeBtn}</span>
                      </button>
                    </div>
                  </form>

                  {isLockedChangeOpen && (
                    <form
                      onSubmit={(e) => void handleLockedChangeSubmit(e)}
                      className="space-y-2.5 rounded-lg border border-white/10 bg-[#101624] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">
                          {t.settingsAdminChangeCredsTitle}
                        </span>
                      </div>

                      {(adminAuthInfo?.canLocalReset || adminAuthInfo?.hasRecoveryCode) && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setLockedChangeMode('current');
                              setLockedChangeError(null);
                            }}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              lockedChangeMode === 'current'
                                ? 'border-sky-500 bg-sky-500/20 text-sky-100'
                                : 'border-white/10 bg-[#0B101B] text-slate-300 hover:text-white'
                            }`}
                          >
                            {t.settingsAdminModeCurrentTab}
                          </button>

                          {adminAuthInfo?.canLocalReset && (
                            <button
                              type="button"
                              onClick={() => {
                                setLockedChangeMode('local-reset');
                                setLockedChangeError(null);
                              }}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                lockedChangeMode === 'local-reset'
                                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-100'
                                  : 'border-white/10 bg-[#0B101B] text-slate-300 hover:text-white'
                              }`}
                            >
                              {t.settingsAdminModeLocalResetTab}
                            </button>
                          )}

                          {adminAuthInfo?.hasRecoveryCode && (
                            <button
                              type="button"
                              onClick={() => {
                                setLockedChangeMode('recovery');
                                setLockedChangeError(null);
                              }}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                lockedChangeMode === 'recovery'
                                  ? 'border-amber-500 bg-amber-500/20 text-amber-100'
                                  : 'border-white/10 bg-[#0B101B] text-slate-300 hover:text-white'
                              }`}
                            >
                              {t.settingsAdminModeRecoveryTab}
                            </button>
                          )}
                        </div>
                      )}

                      {lockedChangeMode === 'local-reset' && (
                        <p className="rounded border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                          {t.settingsAdminLocalResetHint}
                        </p>
                      )}

                      {lockedChangeMode === 'recovery' && (
                        <p className="rounded border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                          {t.settingsAdminRecoveryCodeHint}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {lockedChangeMode === 'current' && (
                          <>
                            <div>
                              <label
                                htmlFor="locked-current-user"
                                className="mb-1 block text-[11px] font-medium text-slate-300"
                              >
                                {t.settingsAdminCurrentUsernameLabel}
                              </label>
                              <input
                                id="locked-current-user"
                                type="text"
                                autoComplete="username"
                                value={lockedCurrentUser}
                                onChange={(e) => setLockedCurrentUser(e.target.value)}
                                required
                                className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="locked-current-password"
                                className="mb-1 block text-[11px] font-medium text-slate-300"
                              >
                                {t.settingsAdminCurrentPasswordLabel}
                              </label>
                              <input
                                id="locked-current-password"
                                type="password"
                                autoComplete="current-password"
                                value={lockedCurrentPassword}
                                onChange={(e) => setLockedCurrentPassword(e.target.value)}
                                required
                                className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              />
                            </div>
                          </>
                        )}

                        {lockedChangeMode === 'recovery' && (
                          <div className="sm:col-span-2">
                            <label
                              htmlFor="locked-recovery-code"
                              className="mb-1 block text-[11px] font-medium text-slate-300"
                            >
                              {t.settingsAdminRecoveryCodeLabel}
                            </label>
                            <input
                              id="locked-recovery-code"
                              type="password"
                              value={lockedRecoveryCode}
                              onChange={(e) => setLockedRecoveryCode(e.target.value)}
                              required
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="locked-new-user"
                            className="mb-1 block text-[11px] font-medium text-slate-300"
                          >
                            {t.settingsAdminNewUsernameLabel}
                          </label>
                          <input
                            id="locked-new-user"
                            type="text"
                            autoComplete="username"
                            value={lockedNewUser}
                            onChange={(e) => setLockedNewUser(e.target.value)}
                            required
                            minLength={2}
                            maxLength={32}
                            className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="locked-new-password"
                            className="mb-1 block text-[11px] font-medium text-slate-300"
                          >
                            {t.settingsAdminNewPasswordLabel}
                          </label>
                          <input
                            id="locked-new-password"
                            type="password"
                            autoComplete="new-password"
                            value={lockedNewPassword}
                            onChange={(e) => setLockedNewPassword(e.target.value)}
                            required
                            minLength={6}
                            maxLength={128}
                            className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="locked-confirm-password"
                            className="mb-1 block text-[11px] font-medium text-slate-300"
                          >
                            {t.settingsAdminConfirmPasswordLabel}
                          </label>
                          <input
                            id="locked-confirm-password"
                            type="password"
                            autoComplete="new-password"
                            value={lockedConfirmPassword}
                            onChange={(e) => setLockedConfirmPassword(e.target.value)}
                            required
                            minLength={6}
                            maxLength={128}
                            className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {lockedChangeError && (
                        <div className="rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                          {lockedChangeError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={handleToggleLockedChange}
                          disabled={lockedChangeSaving}
                          className="min-h-[36px] rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap disabled:opacity-50"
                        >
                          {t.settingsAdminCancelCredsBtn}
                        </button>
                        <button
                          type="submit"
                          disabled={lockedChangeSaving}
                          className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap disabled:opacity-50"
                        >
                          {lockedChangeSaving && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>{t.settingsAdminApplyNewPasswordBtn}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={downloadingTarget !== null}
                      onClick={() => void handleDownloadAppPackage('windows-exe')}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-sky-400/60 bg-sky-500/25 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500/35 disabled:opacity-50"
                    >
                      <span className="flex items-center gap-2">
                        {downloadingTarget === 'windows-exe' ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-200" />
                        ) : (
                          <Download className="h-4 w-4 shrink-0 text-sky-200" />
                        )}
                        <span>{t.settingsAdminDownloadWindowsExe}</span>
                      </span>
                      <span className="font-mono-tabular rounded border border-sky-300/40 bg-sky-950/50 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                        {getVersionTagForTarget('windows-exe')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={downloadingTarget !== null}
                      onClick={() => void handleDownloadAppPackage('windows')}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/25 disabled:opacity-50"
                    >
                      <span className="flex items-center gap-2">
                        {downloadingTarget === 'windows' ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-300" />
                        ) : (
                          <Laptop className="h-4 w-4 shrink-0 text-sky-300" />
                        )}
                        <span>{t.settingsAdminDownloadWindows}</span>
                      </span>
                      <span className="font-mono-tabular rounded border border-sky-400/35 bg-sky-950/50 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                        {getVersionTagForTarget('windows')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={downloadingTarget !== null}
                      onClick={() => void handleDownloadAppPackage('android')}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      <span className="flex items-center gap-2">
                        {downloadingTarget === 'android' ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-300" />
                        ) : (
                          <Smartphone className="h-4 w-4 shrink-0 text-emerald-300" />
                        )}
                        <span>{t.settingsAdminDownloadAndroid}</span>
                      </span>
                      <span className="font-mono-tabular rounded border border-emerald-400/35 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                        {getVersionTagForTarget('android')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={downloadingTarget !== null || downloadingSourceBackup}
                      onClick={() => void handleDownloadAppPackage('android-offline')}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      <span className="flex items-center gap-2">
                        {downloadingTarget === 'android-offline' ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-300" />
                        ) : (
                          <Smartphone className="h-4 w-4 shrink-0 text-emerald-300" />
                        )}
                        <span>{t.settingsAdminDownloadAndroidOffline}</span>
                      </span>
                      <span className="font-mono-tabular rounded border border-emerald-400/30 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                        {getVersionTagForTarget('android-offline')}
                      </span>
                    </button>
                  </div>

                  {/* Full App Source Code + Show Snapshot Backup (.zip) */}
                  <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/8 p-3">
                    <button
                      type="button"
                      disabled={downloadingSourceBackup || downloadingTarget !== null}
                      onClick={() => void handleDownloadSourceBackup()}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-indigo-100 transition-colors hover:bg-indigo-500/30 disabled:opacity-50"
                    >
                      <span className="flex items-center gap-2">
                        {downloadingSourceBackup ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-200" />
                        ) : (
                          <Archive className="h-4 w-4 shrink-0 text-indigo-300" />
                        )}
                        <span>
                          {downloadingSourceBackup && sourceBackupProgress
                            ? `${t.settingsAdminDownloadSourceBackup} (${sourceBackupProgress})`
                            : t.settingsAdminDownloadSourceBackup}
                        </span>
                      </span>
                      <span className="font-mono-tabular rounded border border-indigo-400/35 bg-indigo-950/60 px-1.5 py-0.5 text-[10px] font-bold text-indigo-200">
                        {versionStatus?.currentVersionTag || appVersion || 'V.001'}
                      </span>
                    </button>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                      {t.settingsAdminSourceBackupHint}
                    </p>
                    {sourceBackupDirectUrl && (
                      <a
                        href={sourceBackupDirectUrl.url}
                        download={sourceBackupDirectUrl.filename}
                        rel="noopener"
                        onClick={() => setSourceBackupDirectUrl(null)}
                        className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-indigo-400/35 bg-[#0B101B] px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 hover:bg-[#151D2E]"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                        <span>{sourceBackupDirectUrl.filename}</span>
                      </a>
                    )}
                  </div>

                  {(statusEvent?.kind === 'admin-error' ||
                    statusEvent?.kind === 'admin-downloaded') &&
                    statusText && (
                      <div
                        role="status"
                        className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                          statusEvent.kind === 'admin-error'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                            : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                        }`}
                      >
                        {statusText}
                      </div>
                    )}

                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-white/8 pb-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-slate-300">
                        {t.settingsAdminReleaseVersionLabel}:{' '}
                        <span className="font-mono font-semibold tabular-nums text-sky-300">
                          {versionStatus?.currentVersionTag ||
                            versionStatus?.nextVersionTag ||
                            'V.001'}
                        </span>
                      </span>
                      {versionStatus?.lastVersionTag && (
                        <span className="text-slate-400">
                          {t.settingsAdminLastVersionLabel}:{' '}
                          <span className="font-mono tabular-nums text-slate-200">
                            {versionStatus.lastVersionTag}
                          </span>
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={bumpingVersion || downloadingTarget !== null}
                        onClick={() => void handleBumpVersion()}
                        className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 disabled:opacity-50"
                      >
                        {t.settingsAdminBumpVersionBtn}
                      </button>
                    </div>
                    <span className="text-emerald-300/90">
                      {t.settingsAdminFixturesIncluded(fixtures.length)}
                    </span>
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-400">
                    {t.settingsAdminPackageHint}
                  </p>

                  {/* Updatable Illustrated PDF User Manual */}
                  <div className="space-y-2.5 rounded-lg border border-emerald-500/25 bg-[#101624] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{t.settingsAdminManualTitle}</span>
                      </div>
                      <span className="font-mono-tabular rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {fixtures.length} DMX
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      {t.settingsAdminManualHint}
                    </p>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="admin-manual-venue"
                          className="mb-1 block text-[11px] font-medium text-slate-300"
                        >
                          {t.settingsAdminManualVenueLabel}
                        </label>
                        <input
                          id="admin-manual-venue"
                          type="text"
                          value={manualConfig.venueName}
                          onChange={(e) =>
                            setManualConfig((prev) => ({
                              ...prev,
                              venueName: e.target.value,
                            }))
                          }
                          maxLength={120}
                          className="h-8 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="admin-manual-operator"
                          className="mb-1 block text-[11px] font-medium text-slate-300"
                        >
                          {t.settingsAdminManualOperatorLabel}
                        </label>
                        <input
                          id="admin-manual-operator"
                          type="text"
                          value={manualConfig.operatorName}
                          onChange={(e) =>
                            setManualConfig((prev) => ({
                              ...prev,
                              operatorName: e.target.value,
                            }))
                          }
                          maxLength={120}
                          className="h-8 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-manual-notes"
                        className="mb-1 block text-[11px] font-medium text-slate-300"
                      >
                        {t.settingsAdminManualNotesLabel}
                      </label>
                      <textarea
                        id="admin-manual-notes"
                        rows={2}
                        value={manualConfig.customNotes}
                        onChange={(e) =>
                          setManualConfig((prev) => ({
                            ...prev,
                            customNotes: e.target.value,
                          }))
                        }
                        maxLength={1500}
                        className="w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={manualSaving || manualGeneratingPdf}
                        onClick={() => void handleSaveManualConfig(true)}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
                      >
                        {manualSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />
                        ) : (
                          <Save className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        <span>{t.settingsAdminManualSaveBtn}</span>
                      </button>

                      <button
                        type="button"
                        disabled={manualSaving || manualGeneratingPdf}
                        onClick={() => void handleDownloadManualPdf()}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/30 disabled:opacity-50"
                      >
                        {manualGeneratingPdf ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-200" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-emerald-300" />
                        )}
                        <span>{t.settingsAdminManualDownloadPdfBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Admin-Only App Entry Password Management (WelcomeScreen lock) */}
                  <div className="space-y-2.5 rounded-lg border border-sky-500/30 bg-[#101624] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                        <span>
                          {language === 'pt-PT'
                            ? 'Password de Entrada da App'
                            : 'App Entry Password'}
                        </span>
                      </div>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          appAccessStatus?.usesEnvPassword
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                            : appAccessStatus?.configured
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-500/40 bg-slate-500/15 text-slate-300'
                        }`}
                      >
                        {appAccessStatus?.usesEnvPassword
                          ? language === 'pt-PT'
                            ? 'Secret do servidor'
                            : 'Server secret'
                          : appAccessStatus?.configured
                            ? language === 'pt-PT'
                              ? 'Ativa'
                              : 'Active'
                            : language === 'pt-PT'
                              ? 'Por definir'
                              : 'Not set'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      {appAccessStatus?.usesEnvPassword
                        ? language === 'pt-PT'
                          ? 'A password de entrada está controlada pela variável de ambiente APP_ACCESS_PASSWORD nos Secrets do servidor.'
                          : 'The entry password is controlled by the APP_ACCESS_PASSWORD server secret.'
                        : language === 'pt-PT'
                          ? 'Define ou altera a password pedida na janela inicial do logótipo para entrar na aplicação. Apenas visível para o administrador autenticado.'
                          : 'Set or change the password required on the initial logo screen to enter the app. Only accessible to the authenticated administrator.'}
                    </p>

                    {!appAccessStatus?.usesEnvPassword && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingAppPass((v) => !v);
                            setAppNewPassword('');
                            setAppConfirmPassword('');
                            setAppPassError(null);
                          }}
                          aria-expanded={isEditingAppPass}
                          className={`flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isEditingAppPass
                              ? 'border-sky-500/50 bg-sky-500/15 text-sky-100'
                              : 'border-white/15 bg-[#151D2E] text-slate-200 hover:border-sky-500/40 hover:text-white'
                          }`}
                        >
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          <span>
                            {appAccessStatus?.configured
                              ? language === 'pt-PT'
                                ? 'Alterar password de entrada'
                                : 'Change entry password'
                              : language === 'pt-PT'
                                ? 'Definir password de entrada'
                                : 'Set entry password'}
                          </span>
                        </button>

                        {isEditingAppPass && (
                          <form
                            onSubmit={(e) => void handleUpdateAppPassword(e)}
                            className="space-y-2.5 border-t border-white/8 pt-2.5"
                          >
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor="admin-app-new-password"
                                  className="mb-1 block text-[11px] font-medium text-slate-300"
                                >
                                  {language === 'pt-PT'
                                    ? 'Nova password de entrada'
                                    : 'New entry password'}
                                </label>
                                <input
                                  id="admin-app-new-password"
                                  type="password"
                                  autoComplete="new-password"
                                  value={appNewPassword}
                                  onChange={(e) => setAppNewPassword(e.target.value)}
                                  required
                                  minLength={6}
                                  maxLength={128}
                                  className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor="admin-app-confirm-password"
                                  className="mb-1 block text-[11px] font-medium text-slate-300"
                                >
                                  {language === 'pt-PT'
                                    ? 'Confirmar password'
                                    : 'Confirm password'}
                                </label>
                                <input
                                  id="admin-app-confirm-password"
                                  type="password"
                                  autoComplete="new-password"
                                  value={appConfirmPassword}
                                  onChange={(e) =>
                                    setAppConfirmPassword(e.target.value)
                                  }
                                  required
                                  minLength={6}
                                  maxLength={128}
                                  className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                                />
                              </div>
                            </div>

                            {appPassError && (
                              <div className="rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                                {appPassError}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsEditingAppPass(false);
                                  setAppNewPassword('');
                                  setAppConfirmPassword('');
                                  setAppPassError(null);
                                }}
                                disabled={appPassSaving}
                                className="min-h-[36px] cursor-pointer rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap disabled:opacity-50"
                              >
                                {t.settingsAdminCancelCredsBtn}
                              </button>
                              <button
                                type="submit"
                                disabled={appPassSaving}
                                className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap disabled:opacity-50"
                              >
                                {appPassSaving && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                <span>
                                  {language === 'pt-PT'
                                    ? 'Guardar password'
                                    : 'Save password'}
                                </span>
                              </button>
                            </div>
                          </form>
                        )}
                      </>
                    )}
                  </div>

                  <div className="border-t border-white/8 pt-2.5">
                    <button
                      type="button"
                      onClick={handleToggleEditCreds}
                      aria-expanded={isEditingCreds}
                      className={`flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isEditingCreds
                          ? 'border-sky-500/50 bg-sky-500/15 text-sky-100'
                          : 'border-white/15 bg-[#151D2E] text-slate-200 hover:border-sky-500/40 hover:text-white'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                      <span>{t.settingsAdminChangeCredsBtn}</span>
                    </button>

                    {isEditingCreds && (
                      <form
                        onSubmit={(e) => void handleUpdateCredentials(e)}
                        className="mt-2.5 space-y-2.5 rounded-lg border border-white/10 bg-[#101624] p-3"
                      >
                        <div className="text-xs font-semibold text-white">
                          {t.settingsAdminChangeCredsTitle}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="admin-new-username"
                              className="mb-1 block text-[11px] font-medium text-slate-300"
                            >
                              {t.settingsAdminNewUsernameLabel}
                            </label>
                            <input
                              id="admin-new-username"
                              type="text"
                              autoComplete="username"
                              value={newUsernameInput}
                              onChange={(e) => setNewUsernameInput(e.target.value)}
                              required
                              minLength={2}
                              maxLength={32}
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="admin-current-password"
                              className="mb-1 block text-[11px] font-medium text-slate-300"
                            >
                              {t.settingsAdminCurrentPasswordLabel}
                            </label>
                            <input
                              id="admin-current-password"
                              type="password"
                              autoComplete="current-password"
                              value={currentPasswordInput}
                              onChange={(e) => setCurrentPasswordInput(e.target.value)}
                              required
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="admin-new-password"
                              className="mb-1 block text-[11px] font-medium text-slate-300"
                            >
                              {t.settingsAdminNewPasswordLabel}
                            </label>
                            <input
                              id="admin-new-password"
                              type="password"
                              autoComplete="new-password"
                              value={newPasswordInput}
                              onChange={(e) => setNewPasswordInput(e.target.value)}
                              required
                              minLength={6}
                              maxLength={128}
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="admin-confirm-password"
                              className="mb-1 block text-[11px] font-medium text-slate-300"
                            >
                              {t.settingsAdminConfirmPasswordLabel}
                            </label>
                            <input
                              id="admin-confirm-password"
                              type="password"
                              autoComplete="new-password"
                              value={confirmPasswordInput}
                              onChange={(e) => setConfirmPasswordInput(e.target.value)}
                              required
                              minLength={6}
                              maxLength={128}
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        {credsError && (
                          <div className="rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                            {credsError}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={handleToggleEditCreds}
                            disabled={credsSaving}
                            className="min-h-[36px] rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap disabled:opacity-50"
                          >
                            {t.settingsAdminCancelCredsBtn}
                          </button>
                          <button
                            type="submit"
                            disabled={credsSaving}
                            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap disabled:opacity-50"
                          >
                            {credsSaving && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>{t.settingsAdminSaveCredsBtn}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Factory Reset */}
          <div className="border-t border-white/8 pt-4">
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{t.settingsResetLabel}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{t.settingsResetHint}</p>
                </div>

                {!confirmReset && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusEvent(null);
                      setConfirmReset(true);
                    }}
                    className="min-h-[38px] shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 whitespace-nowrap"
                  >
                    {t.settingsResetBtn}
                  </button>
                )}
              </div>

              {confirmReset && (
                <div className="mt-3 border-t border-rose-500/20 pt-3">
                  <div className="flex items-start gap-2 text-xs text-rose-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{t.settingsResetConfirmPrompt}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[36px] rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                    >
                      {t.settingsResetCancelBtn}
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="min-h-[36px] rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-400"
                    >
                      {t.settingsResetConfirmBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Feedback Banner */}
          {statusText && (
            <div
              role="status"
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                isStatusError
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {statusText}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-end border-t border-white/8 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
          >
            {t.settingsDone}
          </button>
        </div>
      </div>
    </div>
  );
}
