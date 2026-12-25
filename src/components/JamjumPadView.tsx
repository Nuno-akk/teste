import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  ClipboardCopy,
  ClipboardPaste,
  Download,
  Keyboard,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Usb,
  Zap,
} from 'lucide-react';
import {
  createDefaultBankPads,
  detectJamjumDevice,
  formatShortMidiLabel,
  JAMJUM_BANKS,
  JAMJUM_DISPLAY_ORDER,
  JAMJUM_FX_OPTIONS,
  JAMJUM_GROUP_OPTIONS,
  JAMJUM_KEY_TO_PAD_INDEX,
  JAMJUM_LED_SWATCHES,
  JAMJUM_PAD_KEY_LABELS,
  JAMJUM_VELOCITY_CURVES,
  type JamjumActionType,
  type JamjumBankId,
  type JamjumControllerState,
  type JamjumPadConfig,
  type JamjumTriggerMode,
  sanitizeJamjumState,
} from '../engine/jamjumPadEngine';
import {formatMidiNoteName, type MidiAccessStatus} from '../hooks/useMidiMapping';
import {useLanguage} from '../i18n/LanguageContext';
import type {
  BeamFxState,
  ColorFxState,
  FlashFxState,
  GroupDimmerState,
  MidiDeviceInfo,
  MidiLastMessage,
  MidiOutputDeviceInfo,
  MoveFxState,
  SceneBank,
  ShowPreset,
} from '../types/dmx';

interface JamjumPadViewProps {
  state: JamjumControllerState;
  onChangeState: (
    updater: (prev: JamjumControllerState) => JamjumControllerState,
  ) => void;
  pressedPadIds: Record<string, number>; // padId -> velocity (0..127)
  learningPadId: string | null;
  onToggleLearnPad: (padId: string | null) => void;
  onPadPress: (pad: JamjumPadConfig, velocity: number) => void;
  onPadRelease: (pad: JamjumPadConfig) => void;
  // Live lighting state for realistic backlit pad LED status feedback
  groupDimmers: GroupDimmerState;
  flashFx: FlashFxState;
  moveFx: MoveFxState;
  colorFx: ColorFxState;
  beamFx: BeamFxState;
  activePresetId: string | null;
  activeSceneId: string | null;
  presets: ShowPreset[];
  banks: SceneBank[];
  // Real Web MIDI hardware telemetry
  inputDevices: MidiDeviceInfo[];
  outputDevices: MidiOutputDeviceInfo[];
  accessStatus: MidiAccessStatus;
  lastMessage: MidiLastMessage | null;
  onScanDevices: () => void;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(0, 180, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return `rgba(0, 180, 255, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 175;
}

export function JamjumPadView({
  state,
  onChangeState,
  pressedPadIds,
  learningPadId,
  onToggleLearnPad,
  onPadPress,
  onPadRelease,
  groupDimmers,
  flashFx,
  moveFx,
  colorFx,
  beamFx,
  activePresetId,
  activeSceneId,
  presets,
  banks,
  inputDevices,
  outputDevices,
  accessStatus,
  lastMessage,
  onScanDevices,
}: JamjumPadViewProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';

  const [editMode, setEditMode] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedPad, setCopiedPad] = useState<Omit<
    JamjumPadConfig,
    'id' | 'bank' | 'index' | 'midiNumber'
  > | null>(null);
  const [confirmResetBank, setConfirmResetBank] = useState(false);
  const [localPressed, setLocalPressed] = useState<Record<string, boolean>>({});
  const [ioStatus, setIoStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeKeyPadsRef = useRef<Map<string, JamjumPadConfig>>(new Map());
  const activePointerPadsRef = useRef<Map<number, JamjumPadConfig>>(new Map());

  const connectedInputs = useMemo(
    () => inputDevices.filter((d) => d.state === 'connected'),
    [inputDevices],
  );
  const connectedOutputs = useMemo(
    () => outputDevices.filter((d) => d.state === 'connected'),
    [outputDevices],
  );
  const detectedDevice = useMemo(
    () => connectedInputs.find((d) => detectJamjumDevice(d.name)) || null,
    [connectedInputs],
  );
  const isHardwareConnected = Boolean(detectedDevice);

  const bankPads = useMemo(
    () =>
      state.pads
        .filter((p) => p.bank === state.activeBank)
        .sort((a, b) => a.index - b.index),
    [state.pads, state.activeBank],
  );

  const selectedPad = bankPads[selectedIndex] ?? bankPads[0];

  const allScenes = useMemo(
    () =>
      banks.flatMap((bank) =>
        bank.scenes.map((scene) => ({
          value: `${bank.id}::${scene.id}`,
          bankName: bank.name,
          sceneName: scene.name,
          sceneColor: scene.colorTag || '#00B4FF',
        })),
      ),
    [banks],
  );

  const showToast = (msg: string) => {
    setIoStatus(msg);
    window.setTimeout(() => {
      setIoStatus((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  const updatePad = (
    padId: string,
    partial: Partial<Omit<JamjumPadConfig, 'id' | 'bank' | 'index'>>,
  ) => {
    onChangeState((prev) => ({
      ...prev,
      pads: prev.pads.map((p) => (p.id === padId ? {...p, ...partial} : p)),
    }));
  };

  const cycleBank = () => {
    const idx = JAMJUM_BANKS.indexOf(state.activeBank);
    const next = JAMJUM_BANKS[(idx + 1) % JAMJUM_BANKS.length];
    onToggleLearnPad(null);
    setConfirmResetBank(false);
    onChangeState((prev) => ({...prev, activeBank: next}));
  };

  const cycleVelocityCurve = () => {
    const idx = JAMJUM_VELOCITY_CURVES.findIndex(
      (c) => c.id === state.velocityCurve,
    );
    const next = JAMJUM_VELOCITY_CURVES[(idx + 1) % JAMJUM_VELOCITY_CURVES.length];
    onChangeState((prev) => ({...prev, velocityCurve: next.id}));
  };

  // Compute live illuminated state from actual console output
  const isPadLiveActive = (pad: JamjumPadConfig): boolean => {
    switch (pad.actionType) {
      case 'fx_trigger':
        switch (pad.actionValue) {
          case 'fx_strobe':
            return flashFx.strobe;
          case 'fx_blinder':
            return flashFx.blinder;
          case 'fx_smoke':
            return flashFx.smoke;
          case 'fx_blackout':
            return flashFx.blackout;
          case 'fx_freeze':
            return flashFx.freeze;
          case 'fx_move_toggle':
            return moveFx.enabled;
          case 'fx_color_toggle':
            return colorFx.enabled;
          case 'fx_gobo_spin':
            return beamFx.goboSpin;
          case 'fx_prism':
            return beamFx.prism;
          case 'fx_iris_pulse':
            return beamFx.irisPulse;
          case 'fx_uv_mode':
            return beamFx.uvMode;
          default:
            return false;
        }
      case 'group_toggle':
        if (
          pad.actionValue === 'beam' ||
          pad.actionValue === 'wash' ||
          pad.actionValue === 'fx' ||
          pad.actionValue === 'smoke'
        ) {
          return groupDimmers[pad.actionValue] > 0;
        }
        return false;
      case 'preset':
        return Boolean(activePresetId && pad.actionValue === activePresetId);
      case 'scene': {
        const [, sceneId] = pad.actionValue.split('::');
        return Boolean(activeSceneId && sceneId && sceneId === activeSceneId);
      }
      case 'color': {
        const target = pad.actionValue.trim().toUpperCase();
        return (
          Boolean(target) &&
          colorFx.colors[0]?.toUpperCase() === target &&
          colorFx.colors[1]?.toUpperCase() === target
        );
      }
      default:
        return false;
    }
  };

  // Keyboard playability (Z-V / A-F / Q-R / 1-4)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      const padIdx = JAMJUM_KEY_TO_PAD_INDEX[key];
      if (padIdx === undefined) return;
      const pad = bankPads[padIdx];
      if (!pad) return;
      e.preventDefault();
      setSelectedIndex(padIdx);
      if (editMode) return;
      activeKeyPadsRef.current.set(key, pad);
      setLocalPressed((prev) => ({...prev, [pad.id]: true}));
      onPadPress(pad, 118);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const pad = activeKeyPadsRef.current.get(key);
      if (!pad) return;
      activeKeyPadsRef.current.delete(key);
      setLocalPressed((prev) => {
        if (!prev[pad.id]) return prev;
        const next = {...prev};
        delete next[pad.id];
        return next;
      });
      onPadRelease(pad);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      activeKeyPadsRef.current.clear();
    };
  }, [bankPads, editMode, onPadPress, onPadRelease]);

  const handlePadPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    pad: JamjumPadConfig,
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setSelectedIndex(pad.index);
    if (editMode) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerPadsRef.current.set(e.pointerId, pad);
    setLocalPressed((prev) => ({...prev, [pad.id]: true}));
    onPadPress(pad, 120);
  };

  const endPadPointer = (e: React.PointerEvent<HTMLButtonElement>) => {
    const pad = activePointerPadsRef.current.get(e.pointerId);
    if (!pad) return;
    activePointerPadsRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setLocalPressed((prev) => {
      if (!prev[pad.id]) return prev;
      const next = {...prev};
      delete next[pad.id];
      return next;
    });
    onPadRelease(pad);
  };

  const handleActionTypeChange = (nextType: JamjumActionType) => {
    if (!selectedPad) return;
    let nextValue = '';
    let nextLabel = selectedPad.label;
    let nextColor = selectedPad.color;
    let nextMode: JamjumTriggerMode = selectedPad.triggerMode;

    if (nextType === 'fx_trigger') {
      const def = JAMJUM_FX_OPTIONS[0];
      nextValue = def.id;
      nextLabel = def.shortLabel;
      nextColor = def.defaultColor;
      nextMode = def.defaultMode;
    } else if (nextType === 'color') {
      nextValue = selectedPad.color || '#00B4FF';
      nextMode = 'trigger';
    } else if (nextType === 'preset' && presets[0]) {
      nextValue = presets[0].id;
      nextLabel = presets[0].name.slice(0, 12).toUpperCase();
      nextColor = presets[0].colorFx.colors[0] || '#00B4FF';
      nextMode = 'trigger';
    } else if (nextType === 'scene' && allScenes[0]) {
      nextValue = allScenes[0].value;
      nextLabel = allScenes[0].sceneName.slice(0, 12).toUpperCase();
      nextColor = allScenes[0].sceneColor;
      nextMode = 'trigger';
    } else if (nextType === 'group_toggle') {
      const g = JAMJUM_GROUP_OPTIONS[0];
      nextValue = g.id;
      nextLabel = g.shortLabel;
      nextColor = g.defaultColor;
      nextMode = 'toggle';
    }

    updatePad(selectedPad.id, {
      actionType: nextType,
      actionValue: nextValue,
      label: nextLabel,
      color: nextColor,
      triggerMode: nextMode,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jamjum-p1-mini-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isPt ? 'Configuração exportada.' : 'Configuration exported.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = sanitizeJamjumState(JSON.parse(text));
      onChangeState(() => parsed);
      onToggleLearnPad(null);
      showToast(isPt ? 'Configuração importada.' : 'Configuration imported.');
    } catch {
      showToast(isPt ? 'Ficheiro inválido.' : 'Invalid JSON file.');
    }
  };

  const handleResetActiveBank = () => {
    const defaults = createDefaultBankPads(state.activeBank);
    onChangeState((prev) => ({
      ...prev,
      pads: [
        ...prev.pads.filter((p) => p.bank !== state.activeBank),
        ...defaults,
      ].sort((a, b) =>
        a.bank === b.bank ? a.index - b.index : a.bank.localeCompare(b.bank),
      ),
    }));
    setConfirmResetBank(false);
    onToggleLearnPad(null);
    showToast(
      isPt
        ? `Banco ${state.activeBank} reposto.`
        : `Bank ${state.activeBank} reset.`,
    );
  };

  const activeCurveMeta =
    JAMJUM_VELOCITY_CURVES.find((c) => c.id === state.velocityCurve) ??
    JAMJUM_VELOCITY_CURVES[1];

  const isLearningSelected = Boolean(
    selectedPad && learningPadId === selectedPad.id,
  );

  return (
    <section
      aria-label="JAMJUM P1-mini"
      className="grid grid-cols-1 gap-5 xl:grid-cols-12"
    >
      {/* LEFT / CENTER FOCAL ANCHOR: Realistic JAMJUM P1-mini Hardware Controller */}
      <div className="flex flex-col gap-4 xl:col-span-7">
        {/* Top quiet toolbar above hardware */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-white">
              JAMJUM P1-mini
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isPt
                ? '16 pads RGB sensíveis à velocidade · 3 bancos (48 pads) · Toca ao vivo ou programa cada pad'
                : '16 velocity-sensitive RGB pads · 3 banks (48 pads) · Play live or program any pad'}
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0E15] p-1">
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                onToggleLearnPad(null);
              }}
              className={`min-h-[34px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                !editMode
                  ? 'bg-[#00B4FF] text-slate-950 shadow-[0_0_12px_rgba(0,180,255,0.28)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isPt ? 'Tocar' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className={`min-h-[34px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                editMode
                  ? 'bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isPt ? 'Programar' : 'Program'}
            </button>
          </div>
        </div>

        {/* Realistic Matte Graphite Chassis */}
        <div className="relative mx-auto w-full max-w-[610px] rounded-[28px] border border-white/[0.14] bg-gradient-to-b from-[#2A2E38] via-[#1B1E26] to-[#111319] p-4 shadow-[0_32px_72px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-6px_18px_rgba(0,0,0,0.7)] sm:p-6">
          {/* Top-edge recessed USB-C port notch */}
          <div
            aria-hidden="true"
            className="mx-auto -mt-4 mb-3 flex h-2 w-12 items-center justify-center rounded-b-md border-x border-b border-black/80 bg-[#08090C] shadow-[inset_0_2px_4px_rgba(0,0,0,1)] sm:-mt-6 sm:mb-4"
          >
            <span className="h-[2px] w-7 rounded-full bg-slate-600/60" />
          </div>

          {/* Hardware Faceplate Header: Silkscreen Branding + Status Micro-LEDs */}
          <div className="mb-4 flex items-center justify-between gap-3 px-1">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-base font-bold tracking-[0.22em] text-slate-200/90 sm:text-lg">
                JAMJUM
              </span>
              <span className="font-mono-tabular text-[11px] font-semibold tracking-[0.12em] text-slate-400/90">
                P1-MINI
              </span>
            </div>

            <div className="flex items-center gap-3 font-mono-tabular text-[10px] tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isHardwareConnected
                      ? 'bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]'
                      : connectedInputs.length > 0
                        ? 'bg-amber-400 shadow-[0_0_6px_#F59E0B]'
                        : 'bg-slate-600'
                  }`}
                />
                <span>USB·BT</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10B981]" />
                <span>PWR</span>
              </span>
            </div>
          </div>

          {/* Physical 3-Button Function Control Strip (authentic JP-MINI controls) */}
          <div className="mb-4 grid grid-cols-3 gap-2.5 rounded-xl border border-white/[0.06] bg-[#0F1218] p-2.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]">
            {/* BANK Button with A/B/C LEDs */}
            <button
              type="button"
              onClick={cycleBank}
              className="group flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-white/[0.12] bg-gradient-to-b from-[#2A2F3A] to-[#1A1E26] px-2 py-1.5 text-slate-200 shadow-[0_2px_4px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all active:translate-y-[1px] active:scale-[0.98]"
            >
              <span className="text-[10px] font-bold tracking-[0.12em] text-slate-200 group-hover:text-white">
                BANK
              </span>
              <span className="flex items-center gap-1.5">
                {JAMJUM_BANKS.map((b) => (
                  <span
                    key={b}
                    className={`flex items-center gap-0.5 font-mono-tabular text-[9px] font-bold ${
                      state.activeBank === b ? 'text-sky-300' : 'text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        state.activeBank === b
                          ? 'bg-[#00B4FF] shadow-[0_0_7px_#00B4FF]'
                          : 'bg-slate-700'
                      }`}
                    />
                    {b}
                  </span>
                ))}
              </span>
            </button>

            {/* MODE Button (Play / Program) */}
            <button
              type="button"
              onClick={() => {
                setEditMode((v) => {
                  const next = !v;
                  if (!next) onToggleLearnPad(null);
                  return next;
                });
              }}
              className="group flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-white/[0.12] bg-gradient-to-b from-[#2A2F3A] to-[#1A1E26] px-2 py-1.5 text-slate-200 shadow-[0_2px_4px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all active:translate-y-[1px] active:scale-[0.98]"
            >
              <span className="text-[10px] font-bold tracking-[0.12em] text-slate-200 group-hover:text-white">
                MODE
              </span>
              <span className="flex items-center gap-1 font-mono-tabular text-[9px] font-bold">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    editMode
                      ? 'bg-amber-400 shadow-[0_0_7px_#FBBF24]'
                      : 'bg-emerald-400 shadow-[0_0_7px_#10B981]'
                  }`}
                />
                <span className={editMode ? 'text-amber-300' : 'text-emerald-300'}>
                  {editMode ? (isPt ? 'EDIT' : 'EDIT') : isPt ? 'LIVE' : 'LIVE'}
                </span>
              </span>
            </button>

            {/* VEL Button (Velocity Curve) */}
            <button
              type="button"
              onClick={cycleVelocityCurve}
              className="group flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-white/[0.12] bg-gradient-to-b from-[#2A2F3A] to-[#1A1E26] px-2 py-1.5 text-slate-200 shadow-[0_2px_4px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all active:translate-y-[1px] active:scale-[0.98]"
            >
              <span className="text-[10px] font-bold tracking-[0.12em] text-slate-200 group-hover:text-white">
                VEL CURVE
              </span>
              <span className="font-mono-tabular text-[9px] font-bold text-slate-300">
                {isPt ? activeCurveMeta.labelPt : activeCurveMeta.labelEn}
              </span>
            </button>
          </div>

          {/* Recessed 4x4 Silicone Pad Matrix */}
          <div className="rounded-2xl border border-black/80 bg-[#0A0B0E] p-2.5 shadow-[inset_0_6px_18px_rgba(0,0,0,0.95)] sm:p-3">
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {JAMJUM_DISPLAY_ORDER.map((padIndex) => {
                const pad = bankPads[padIndex];
                if (!pad) return null;

                const midiVelocity = pressedPadIds[pad.id] ?? 0;
                const isPressed = midiVelocity > 0 || Boolean(localPressed[pad.id]);
                const isLive = isPadLiveActive(pad);
                const isSelected = selectedPad?.id === pad.id;
                const isLearning = learningPadId === pad.id;
                const lightCap = isLightHex(pad.color);
                const brightState = isPressed || isLive;

                // Translucent frosted RGB silicone styling
                const padBg = isPressed
                  ? `radial-gradient(circle at 50% 45%, ${hexToRgba('#FFFFFF', 0.55)} 0%, ${hexToRgba(pad.color, 0.96)} 52%, ${hexToRgba(pad.color, 0.8)} 100%)`
                  : isLive
                    ? `linear-gradient(155deg, ${hexToRgba(pad.color, 0.82)} 0%, ${hexToRgba(pad.color, 0.55)} 58%, ${hexToRgba(pad.color, 0.42)} 100%)`
                    : `linear-gradient(160deg, ${hexToRgba(pad.color, 0.22)} 0%, #1C2029 48%, #14171F 100%)`;

                const padBorder = isPressed
                  ? '#FFFFFF'
                  : isLearning
                    ? '#38BDF8'
                    : isLive
                      ? hexToRgba(pad.color, 0.98)
                      : hexToRgba(pad.color, 0.52);

                const padShadow = isPressed
                  ? `0 0 28px ${hexToRgba(pad.color, 0.9)}, inset 0 0 22px rgba(255,255,255,0.45), inset 0 -2px 6px rgba(0,0,0,0.25)`
                  : isLive
                    ? `0 0 20px ${hexToRgba(pad.color, 0.52)}, inset 0 1px 1px rgba(255,255,255,0.4), inset 0 -6px 12px ${hexToRgba(pad.color, 0.3)}`
                    : `0 0 10px ${hexToRgba(pad.color, 0.16)}, inset 0 1px 0 rgba(255,255,255,0.08), inset 0 0 14px ${hexToRgba(pad.color, 0.18)}, 0 4px 10px rgba(0,0,0,0.75)`;

                const textClass =
                  brightState && lightCap
                    ? 'text-slate-950'
                    : brightState
                      ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'
                      : 'text-slate-100';

                return (
                  <div
                    key={pad.id}
                    className={`rounded-[13px] p-[3px] transition-all ${
                      isLearning
                        ? 'ring-2 ring-sky-400 animate-pulse'
                        : editMode && isSelected
                          ? 'ring-2 ring-amber-400'
                          : isSelected
                            ? 'ring-1 ring-white/40'
                            : 'ring-1 ring-black/60'
                    }`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => handlePadPointerDown(e, pad)}
                      onPointerUp={endPadPointer}
                      onPointerCancel={endPadPointer}
                      aria-label={`Pad ${pad.index + 1} ${pad.label}`}
                      aria-pressed={brightState}
                      style={{
                        background: padBg,
                        borderColor: padBorder,
                        boxShadow: padShadow,
                      }}
                      className={`group relative flex aspect-square w-full cursor-pointer touch-none select-none flex-col items-center justify-between overflow-hidden rounded-[10px] border-2 p-2 text-center transition-[transform,box-shadow,background] duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        isPressed ? 'translate-y-[1.5px] scale-[0.965]' : 'hover:brightness-110'
                      }`}
                    >
                      {/* Top-edge specular sheen mimicking matte frosted silicone */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1 top-0.5 h-3 rounded-t-md bg-gradient-to-b from-white/18 to-transparent"
                      />

                      {/* Corner silkscreen index + keyboard hint */}
                      <div
                        className={`relative z-10 flex w-full items-center justify-between font-mono-tabular text-[9px] font-bold leading-none ${
                          brightState && lightCap
                            ? 'text-slate-900/70'
                            : 'text-white/55'
                        }`}
                      >
                        <span>P{String(pad.index + 1).padStart(2, '0')}</span>
                        {!editMode && (
                          <span className="opacity-70">
                            {JAMJUM_PAD_KEY_LABELS[pad.index]}
                          </span>
                        )}
                      </div>

                      {/* Center Custom Pad Label */}
                      <span
                        className={`relative z-10 w-full truncate px-0.5 text-[10.5px] font-bold uppercase tracking-wide sm:text-xs ${textClass}`}
                      >
                        {pad.label || `PAD ${pad.index + 1}`}
                      </span>

                      {/* Bottom MIDI number + subtle mode dot */}
                      <div
                        className={`relative z-10 flex w-full items-center justify-between font-mono-tabular text-[9px] font-semibold leading-none ${
                          brightState && lightCap
                            ? 'text-slate-900/75'
                            : 'text-white/55'
                        }`}
                      >
                        <span>{formatShortMidiLabel(pad)}</span>
                        <span className="uppercase opacity-75">
                          {pad.triggerMode === 'momentary'
                            ? 'MOM'
                            : pad.triggerMode === 'toggle'
                              ? 'TGL'
                              : 'TRG'}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quiet chassis bottom edge */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Keyboard className="h-3.5 w-3.5 text-slate-500" />
              <span>
                {isPt
                  ? 'Teclado: Z–V / A–F / Q–R / 1–4'
                  : 'Keys: Z–V / A–F / Q–R / 1–4'}
              </span>
            </span>
            <span className="font-mono-tabular">
              {isPt ? `Banco ${state.activeBank}` : `Bank ${state.activeBank}`}
              {' · '}
              {editMode
                ? isPt
                  ? 'Clica num pad para editar'
                  : 'Click a pad to edit'
                : isPt
                  ? 'Prime para disparar'
                  : 'Press to trigger'}
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Pad Programmer, RGB Color & Real MIDI Setup */}
      <div className="flex flex-col gap-4 xl:col-span-5">
        {/* Hardware MIDI Connection Strip */}
        <div className="rounded-xl border border-white/[0.08] bg-[#10141E] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Usb className="h-4 w-4 text-[#38BDF8]" />
              <span>{isPt ? 'Ligação MIDI' : 'MIDI Connection'}</span>
              <span className="text-[11px] font-normal text-slate-400">
                {'· '}
                {accessStatus === 'unsupported'
                  ? isPt
                    ? 'Web MIDI indisponível'
                    : 'Web MIDI unavailable'
                  : isHardwareConnected
                    ? detectedDevice?.name
                    : connectedInputs.length > 0
                      ? isPt
                        ? `${connectedInputs.length} porta(s) ligada(s)`
                        : `${connectedInputs.length} port(s) connected`
                      : isPt
                        ? 'Sem controlador detetado'
                        : 'No controller detected'}
              </span>
            </div>

            <button
              type="button"
              onClick={onScanDevices}
              className="flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#161C2B] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-[#00B4FF]/50 hover:text-white whitespace-nowrap"
            >
              <Radio className="h-3.5 w-3.5 text-amber-400" />
              <span>{isPt ? 'Procurar MIDI' : 'Scan MIDI'}</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="jamjum-in-select"
                className="mb-1 block text-[11px] font-medium text-slate-400"
              >
                {isPt ? 'Entrada MIDI' : 'MIDI Input'}
              </label>
              <select
                id="jamjum-in-select"
                value={state.selectedDeviceId}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    selectedDeviceId: e.target.value,
                  }))
                }
                className="h-9 w-full rounded-lg border border-white/10 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
              >
                <option value="auto">
                  {isPt ? 'Automático (JAMJUM)' : 'Auto (JAMJUM)'}
                </option>
                <option value="all">
                  {isPt ? 'Todos os dispositivos' : 'All MIDI devices'}
                </option>
                {inputDevices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.state === 'disconnected' ? '(off)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="jamjum-out-select"
                className="mb-1 block text-[11px] font-medium text-slate-400"
              >
                {isPt ? 'Saída LED (opcional)' : 'LED Output (optional)'}
              </label>
              <select
                id="jamjum-out-select"
                value={state.outputDeviceId}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    outputDeviceId: e.target.value,
                  }))
                }
                className="h-9 w-full rounded-lg border border-white/10 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
              >
                <option value="auto">{isPt ? 'Automático' : 'Auto'}</option>
                <option value="none">{isPt ? 'Desligada' : 'Off'}</option>
                {connectedOutputs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Real incoming MIDI monitor line */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 font-mono-tabular text-[11px] text-slate-400">
            <span className="truncate">
              {lastMessage
                ? `${lastMessage.messageType.toUpperCase()} ${lastMessage.control}${
                    lastMessage.messageType === 'note'
                      ? ` (${formatMidiNoteName(lastMessage.control)})`
                      : ''
                  } · Ch ${lastMessage.channel} · Val ${lastMessage.value}`
                : isPt
                  ? 'À espera de sinal MIDI...'
                  : 'Waiting for MIDI signal...'}
            </span>
            {lastMessage && (
              <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full bg-[#00B4FF]"
                  style={{width: `${Math.round(lastMessage.normalized * 100)}%`}}
                />
              </span>
            )}
          </div>
        </div>

        {/* Selected Pad Programmer Card */}
        {selectedPad && (
          <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#10141E] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-6 w-6 shrink-0 rounded-md border border-white/25"
                  style={{
                    backgroundColor: selectedPad.color,
                    boxShadow: `0 0 12px ${hexToRgba(selectedPad.color, 0.55)}`,
                  }}
                />
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
                    <span>
                      {isPt
                        ? `Pad ${selectedPad.index + 1} · Banco ${selectedPad.bank}`
                        : `Pad ${selectedPad.index + 1} · Bank ${selectedPad.bank}`}
                    </span>
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCopiedPad({
                      label: selectedPad.label,
                      color: selectedPad.color,
                      midiMessageType: selectedPad.midiMessageType,
                      midiChannel: selectedPad.midiChannel,
                      triggerMode: selectedPad.triggerMode,
                      actionType: selectedPad.actionType,
                      actionValue: selectedPad.actionValue,
                    });
                    showToast(isPt ? 'Pad copiado.' : 'Pad copied.');
                  }}
                  title={isPt ? 'Copiar pad' : 'Copy pad'}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#161C2B] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!copiedPad}
                  onClick={() => {
                    if (!copiedPad) return;
                    updatePad(selectedPad.id, copiedPad);
                    showToast(isPt ? 'Configuração colada.' : 'Settings pasted.');
                  }}
                  title={isPt ? 'Colar pad' : 'Paste pad'}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#161C2B] text-slate-300 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPadPress(selectedPad, 120);
                    if (selectedPad.triggerMode === 'momentary') {
                      window.setTimeout(() => onPadRelease(selectedPad), 350);
                    }
                  }}
                  className="flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
                >
                  <Play className="h-3 w-3" />
                  <span>{isPt ? 'Testar' : 'Test'}</span>
                </button>
              </div>
            </div>

            {/* Label & Trigger Mode */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="jamjum-pad-label"
                  className="mb-1 block text-[11px] font-medium text-slate-300"
                >
                  {isPt ? 'Nome no Pad' : 'Pad Label'}
                </label>
                <input
                  id="jamjum-pad-label"
                  type="text"
                  maxLength={14}
                  value={selectedPad.label}
                  onChange={(e) =>
                    updatePad(selectedPad.id, {
                      label: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder={`PAD ${selectedPad.index + 1}`}
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-3 text-xs font-semibold text-white focus:border-[#00B4FF] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-medium text-slate-300">
                  {isPt ? 'Modo de Disparo' : 'Trigger Mode'}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/[0.08] bg-[#080B12] p-0.5">
                  {(
                    [
                      {id: 'momentary', label: isPt ? 'Premir' : 'Hold'},
                      {id: 'toggle', label: isPt ? 'Toggle' : 'Toggle'},
                      {id: 'trigger', label: isPt ? 'Disparo' : 'Trig'},
                    ] as Array<{id: JamjumTriggerMode; label: string}>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        updatePad(selectedPad.id, {triggerMode: m.id})
                      }
                      className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                        selectedPad.triggerMode === m.id
                          ? 'bg-[#00B4FF] text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RGB LED Color Picker */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-300">
                  {isPt ? 'Cor do LED RGB' : 'RGB LED Color'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeState((prev) => ({
                        ...prev,
                        pads: prev.pads.map((p) =>
                          p.bank === state.activeBank
                            ? {...p, color: selectedPad.color}
                            : p,
                        ),
                      }));
                      showToast(
                        isPt
                          ? `Cor aplicada ao Banco ${state.activeBank}.`
                          : `Color applied to Bank ${state.activeBank}.`,
                      );
                    }}
                    className="cursor-pointer text-[10.5px] font-medium text-slate-400 transition-colors hover:text-[#7AD8FF]"
                  >
                    {isPt ? 'Aplicar ao banco' : 'Apply to bank'}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono-tabular text-[10.5px] text-slate-300">
                    <input
                      type="color"
                      value={selectedPad.color}
                      onChange={(e) =>
                        updatePad(selectedPad.id, {
                          color: e.target.value.toUpperCase(),
                        })
                      }
                      className="h-5 w-6 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                    <span>{selectedPad.color}</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-8 gap-1.5">
                {JAMJUM_LED_SWATCHES.map((hex) => {
                  const active = selectedPad.color.toUpperCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updatePad(selectedPad.id, {color: hex})}
                      aria-label={hex}
                      style={{
                        backgroundColor: hex,
                        boxShadow: active
                          ? `0 0 12px ${hexToRgba(hex, 0.8)}`
                          : undefined,
                      }}
                      className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-md border transition-transform hover:scale-105 ${
                        active
                          ? 'border-white ring-1 ring-white'
                          : 'border-black/40'
                      }`}
                    >
                      {active && (
                        <Check
                          className={`h-3.5 w-3.5 ${
                            isLightHex(hex) ? 'text-slate-950' : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Mapping on LightViana */}
            <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="jamjum-action-type"
                  className="mb-1 block text-[11px] font-medium text-slate-300"
                >
                  {isPt ? 'Ação no LightViana' : 'LightViana Action'}
                </label>
                <select
                  id="jamjum-action-type"
                  value={selectedPad.actionType}
                  onChange={(e) =>
                    handleActionTypeChange(e.target.value as JamjumActionType)
                  }
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                >
                  <option value="fx_trigger">
                    {isPt ? 'Efeito / Flash' : 'FX / Flash'}
                  </option>
                  <option value="color">
                    {isPt ? 'Cor Rápida (Rig)' : 'Quick Rig Color'}
                  </option>
                  <option value="group_toggle">
                    {isPt ? 'Grupo On/Off' : 'Group On/Off'}
                  </option>
                  <option value="preset">{isPt ? 'Preset Guardado' : 'Saved Preset'}</option>
                  <option value="scene">{isPt ? 'Cena do Bank' : 'Bank Scene'}</option>
                  <option value="none">{isPt ? 'Sem ação (só MIDI)' : 'None (MIDI only)'}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="jamjum-action-val"
                  className="mb-1 block text-[11px] font-medium text-slate-300"
                >
                  {isPt ? 'Alvo / Valor' : 'Target / Value'}
                </label>
                {selectedPad.actionType === 'fx_trigger' && (
                  <select
                    id="jamjum-action-val"
                    value={selectedPad.actionValue}
                    onChange={(e) => {
                      const def = JAMJUM_FX_OPTIONS.find(
                        (f) => f.id === e.target.value,
                      );
                      updatePad(selectedPad.id, {
                        actionValue: e.target.value,
                        ...(def
                          ? {
                              label: def.shortLabel,
                              color: def.defaultColor,
                              triggerMode: def.defaultMode,
                            }
                          : {}),
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  >
                    {JAMJUM_FX_OPTIONS.map((fx) => (
                      <option key={fx.id} value={fx.id}>
                        {isPt ? fx.labelPt : fx.labelEn}
                      </option>
                    ))}
                  </select>
                )}

                {selectedPad.actionType === 'group_toggle' && (
                  <select
                    id="jamjum-action-val"
                    value={selectedPad.actionValue}
                    onChange={(e) => {
                      const g = JAMJUM_GROUP_OPTIONS.find(
                        (item) => item.id === e.target.value,
                      );
                      updatePad(selectedPad.id, {
                        actionValue: e.target.value,
                        ...(g ? {label: g.shortLabel, color: g.defaultColor} : {}),
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  >
                    {JAMJUM_GROUP_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {isPt ? g.labelPt : g.labelEn}
                      </option>
                    ))}
                  </select>
                )}

                {selectedPad.actionType === 'color' && (
                  <div className="flex h-9 items-center gap-2 rounded-lg border border-white/12 bg-[#080B12] px-2.5">
                    <input
                      id="jamjum-action-val"
                      type="color"
                      value={
                        /^#[0-9a-f]{6}$/i.test(selectedPad.actionValue)
                          ? selectedPad.actionValue
                          : selectedPad.color
                      }
                      onChange={(e) => {
                        const hex = e.target.value.toUpperCase();
                        updatePad(selectedPad.id, {
                          actionValue: hex,
                          color: hex,
                        });
                      }}
                      className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                    <span className="font-mono-tabular text-xs text-slate-200">
                      {selectedPad.actionValue || selectedPad.color}
                    </span>
                  </div>
                )}

                {selectedPad.actionType === 'preset' && (
                  <select
                    id="jamjum-action-val"
                    value={selectedPad.actionValue}
                    onChange={(e) => {
                      const found = presets.find((p) => p.id === e.target.value);
                      updatePad(selectedPad.id, {
                        actionValue: e.target.value,
                        ...(found
                          ? {
                              label: found.name.slice(0, 12).toUpperCase(),
                              color: found.colorFx.colors[0] || selectedPad.color,
                            }
                          : {}),
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  >
                    {presets.length === 0 ? (
                      <option value="">
                        {isPt ? 'Sem presets guardados' : 'No saved presets'}
                      </option>
                    ) : (
                      presets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))
                    )}
                  </select>
                )}

                {selectedPad.actionType === 'scene' && (
                  <select
                    id="jamjum-action-val"
                    value={selectedPad.actionValue}
                    onChange={(e) => {
                      const found = allScenes.find((s) => s.value === e.target.value);
                      updatePad(selectedPad.id, {
                        actionValue: e.target.value,
                        ...(found
                          ? {
                              label: found.sceneName.slice(0, 12).toUpperCase(),
                              color: found.sceneColor,
                            }
                          : {}),
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  >
                    {allScenes.length === 0 ? (
                      <option value="">
                        {isPt ? 'Sem cenas no Bank' : 'No Bank scenes'}
                      </option>
                    ) : (
                      allScenes.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.bankName} — {s.sceneName}
                        </option>
                      ))
                    )}
                  </select>
                )}

                {selectedPad.actionType === 'none' && (
                  <div className="flex h-9 items-center rounded-lg border border-white/[0.06] bg-[#080B12] px-2.5 text-xs text-slate-500">
                    {isPt ? 'Apenas sinal MIDI' : 'MIDI signal only'}
                  </div>
                )}
              </div>
            </div>

            {/* MIDI Mapping + Learn */}
            <div className="space-y-2.5 border-t border-white/[0.06] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <Zap className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>
                    {isPt ? 'Atribuição MIDI do Pad' : 'Pad MIDI Assignment'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onToggleLearnPad(isLearningSelected ? null : selectedPad.id)
                  }
                  className={`flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    isLearningSelected
                      ? 'border-sky-300 bg-sky-500 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.5)]'
                      : 'border-[#00B4FF]/45 bg-[#00B4FF]/15 text-[#7AD8FF] hover:bg-[#00B4FF]/25'
                  }`}
                >
                  <Radio className="h-3 w-3" />
                  <span>
                    {isLearningSelected
                      ? isPt
                        ? 'Toca no pad físico...'
                        : 'Hit physical pad...'
                      : 'MIDI Learn'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="jamjum-midi-type"
                    className="mb-1 block text-[10.5px] text-slate-400"
                  >
                    {isPt ? 'Tipo' : 'Type'}
                  </label>
                  <select
                    id="jamjum-midi-type"
                    value={selectedPad.midiMessageType}
                    onChange={(e) =>
                      updatePad(selectedPad.id, {
                        midiMessageType: e.target.value === 'cc' ? 'cc' : 'note',
                      })
                    }
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  >
                    <option value="note">Note</option>
                    <option value="cc">CC</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="jamjum-midi-ch"
                    className="mb-1 block text-[10.5px] text-slate-400"
                  >
                    {isPt ? 'Canal' : 'Channel'}
                  </label>
                  <select
                    id="jamjum-midi-ch"
                    value={selectedPad.midiChannel}
                    onChange={(e) =>
                      updatePad(selectedPad.id, {
                        midiChannel: Number(e.target.value),
                      })
                    }
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  >
                    <option value={0}>{isPt ? 'Todos' : 'Any'}</option>
                    {Array.from({length: 16}, (_, i) => i + 1).map((ch) => (
                      <option key={ch} value={ch}>
                        Ch {ch}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="jamjum-midi-num"
                    className="mb-1 block text-[10.5px] text-slate-400"
                  >
                    {selectedPad.midiMessageType === 'note'
                      ? `${isPt ? 'Nota' : 'Note'} (${formatMidiNoteName(
                          selectedPad.midiNumber,
                        )})`
                      : 'CC (0–127)'}
                  </label>
                  <input
                    id="jamjum-midi-num"
                    type="number"
                    min={0}
                    max={127}
                    value={selectedPad.midiNumber}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(127, Number(e.target.value) || 0),
                      );
                      updatePad(selectedPad.id, {midiNumber: val});
                    }}
                    className="font-mono-tabular h-9 w-full rounded-lg border border-white/12 bg-[#080B12] px-2.5 text-xs text-white focus:border-[#00B4FF] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bank Management & Backup Utilities */}
        <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#10141E] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#080B12] p-0.5">
              {JAMJUM_BANKS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    onToggleLearnPad(null);
                    setConfirmResetBank(false);
                    onChangeState((prev) => ({...prev, activeBank: b}));
                  }}
                  className={`min-h-[30px] cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors ${
                    state.activeBank === b
                      ? 'bg-[#00B4FF]/20 text-[#7AD8FF] ring-1 ring-[#00B4FF]/50'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isPt ? `Banco ${b}` : `Bank ${b}`}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-slate-400">
              {state.activeBank === 'A'
                ? isPt
                  ? 'FX & Performance'
                  : 'FX & Performance'
                : state.activeBank === 'B'
                  ? isPt
                    ? 'Palete de Cores'
                    : 'Color Palette'
                  : isPt
                    ? 'Cenas & Presets'
                    : 'Scenes & Presets'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#161C2B] px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-sky-400" />
              <span>{isPt ? 'Exportar' : 'Export'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#161C2B] px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-emerald-400" />
              <span>{isPt ? 'Importar' : 'Import'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />

            {!confirmResetBank ? (
              <button
                type="button"
                onClick={() => setConfirmResetBank(true)}
                className="flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isPt ? 'Repor Banco' : 'Reset Bank'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleResetActiveBank}
                  className="flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isPt ? 'Confirmar' : 'Confirm'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetBank(false)}
                  className="min-h-[34px] cursor-pointer rounded-lg border border-white/15 bg-[#161C2B] px-2.5 text-xs text-slate-300 hover:text-white"
                >
                  {isPt ? 'Cancelar' : 'Cancel'}
                </button>
              </div>
            )}
          </div>

          {ioStatus && (
            <p className="text-xs font-medium text-emerald-300" role="status">
              {ioStatus}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
