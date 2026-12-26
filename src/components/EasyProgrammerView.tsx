import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Crosshair,
  FolderPlus,
  Layers,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Move,
  Palette,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {MOVE_FX_CATALOG} from '../engine/dmxEngine';
import {
  findClosestGoboSlot,
  findClosestPrismSlot,
  getDefaultGlobalWheels,
  resolveFixtureOpticalProfile,
} from '../engine/goboPrismProfiles';
import {useLanguage} from '../i18n/LanguageContext';
import {FixtureThumbnail} from './FixtureThumbnail';
import {GoboPatternGlyph, PrismPatternGlyph} from './OpticalPatternGlyph';
import {
  BeamFxState,
  ColorFxState,
  Fixture,
  FlashFxState,
  GroupDimmerState,
  MoveFxPattern,
  MoveFxState,
  SceneBank,
} from '../types/dmx';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';
import {PadPaletteSwatch} from '../utils/padPalette';

interface EasyProgrammerViewProps {
  fixtures: Fixture[];
  padPalette: PadPaletteSwatch[];
  moveFx: MoveFxState;
  colorFx: ColorFxState;
  beamFx: BeamFxState;
  flashFx: FlashFxState;
  masterDimmer: number;
  groupDimmers: GroupDimmerState;
  fixtureDimmers: Record<string, number>;
  fixtureMutes: Record<string, boolean>;
  fixtureColors: Record<string, string>;
  fixtureUvs: Record<string, boolean>;
  banks: SceneBank[];
  activeBankId: string | null;
  onApplyTargetsColor: (targetIds: string[], hex: string) => void;
  onClearTargetsColor: (targetIds: string[]) => void;
  onApplyTargetsUv: (targetIds: string[]) => void;
  onApplyTargetsDimmer: (targetIds: string[], dimmerPercent: number) => void;
  onApplyRobotsPosition: (
    positionsById: Record<string, {pan: number; tilt: number}>,
  ) => void;
  onReleaseManualTargets: (targetIds?: string[]) => void;
  onChangeMoveFx: (next: MoveFxState) => void;
  onChangeBeamFx: (next: BeamFxState) => void;
  onChangeFlashFx: (next: FlashFxState) => void;
  onChangeGroupDimmers: (next: GroupDimmerState) => void;
  onSaveAsBankScene: (bankId: string, name: string, colorTag: string) => void;
  onCreateBank: (name: string, color: string) => string;
  onRenameBank: (bankId: string, name: string, color?: string) => void;
  onSaveAsPreset: (name: string) => void;
  rawDmxOverrides?: Record<number, number>;
  onSetRawDmxOverride?: (channel1Based: number, value: number | null) => void;
}

type WizardStepId = 1 | 2 | 3 | 4 | 5;
type ProgrammerViewMode = 'guided' | 'all';
type EffectDetailPanel = 'gobo' | 'prism' | 'iris' | 'uv' | 'strobe' | 'blinder' | null;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

const SCENE_NAME_SUGGESTIONS_PT = [
  'Abertura Azul',
  'Pista Quente',
  'Slow / Balada',
  'Energia Total',
  'Spotlight Centro',
  'Branco Gala',
];

const SCENE_NAME_SUGGESTIONS_EN = [
  'Blue Opening',
  'Warm Dancefloor',
  'Slow Ballad',
  'Full Energy',
  'Center Spotlight',
  'Gala White',
];

const NEW_BANK_COLORS = [
  '#00B4FF',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#8B5CF6',
  '#06B6D4',
];

const VIEW_MODE_STORAGE_KEY = 'lightviana_programmer_view_mode_v1';
const STEP_MANUAL_STORAGE_KEY = 'lightviana_programmer_show_manual_v1';

interface StepManualContent {
  title: string;
  goal: string;
  steps: string[];
  tip: string;
}

const STEP_MANUAL_PT: Record<WizardStepId, StepManualContent> = {
  1: {
    title: 'Manual — Passo 1: Escolher Luzes',
    goal: 'Seleciona exatamente quais equipamentos vão receber as tuas alterações de brilho, cor e posição.',
    steps: [
      'Usa os botões rápidos de grupo (ex.: Robots, LEDs, Todos) para selecionar várias luzes de uma só vez.',
      'Clica diretamente num equipamento individual para o adicionar ou retirar da seleção.',
      'Usa o botão de Limpar se quiseres começar a escolher do zero; as luzes fora da seleção mantêm o que já estão a fazer.',
    ],
    tip: 'Se quiseres programar uma scene completa de pista, seleciona primeiro os Robots e os LEDs em conjunto.',
  },
  2: {
    title: 'Manual — Passo 2: Brilho & Cor',
    goal: 'Define a intensidade luminosa (dimmer) e a cor principal das luzes que escolheste no Passo 1.',
    steps: [
      'Ajusta o slider de brilho de 0% (apagado) até 100% (potência máxima).',
      'Escolhe uma cor rápida na paleta com um único clique ou usa a opção UV se os equipamentos suportarem.',
      'Usa "Soltar Cor Manual" se quiseres que as luzes voltem a obedecer automaticamente ao Color FX do Live Console.',
    ],
    tip: 'Para momentos calmos (ex.: slow ou jantar), experimenta brilho entre 35% e 60% com tons âmbar, branco quente ou azul suave.',
  },
  3: {
    title: 'Manual — Passo 3: Posição / Movimento',
    goal: 'Controla para onde apontam os moving heads (robots): parados num ponto fixo ou em movimento contínuo.',
    steps: [
      'Escolhe "Fixa" para apontar os robots manualmente através do painel Pan/Tilt (ideal para spotlights no palco ou noivos).',
      'Escolhe "Automático" para ativar um padrão de movimento contínuo (ex.: Círculo, Oito, Sweep) e ajusta a velocidade e amplitude.',
      'Se a tua scene só usar LEDs ou focos fixos, podes saltar este passo sem alterar nada.',
    ],
    tip: 'Nos momentos de fala ou entrada, usa posição fixa centrada. Para música de dança, um padrão suave de movimento dá vida à pista.',
  },
  4: {
    title: 'Manual — Passo 4: Efeitos & Ótica',
    goal: 'Acrescenta impacto visual opcional através de gobo, prisma, strobe, fumo ou outros efeitos especiais.',
    steps: [
      'Este passo é totalmente opcional: se queres uma scene limpa, avança diretamente para o Passo 5.',
      'Ativa apenas os efeitos que precisas (ex.: Gobo para desenhar formas, Prisma para multiplicar o feixe, Strobe para flashes rápidos).',
      'Confirma o efeito em tempo real no palco virtual antes de gravar.',
    ],
    tip: 'Evita deixar o strobe ligado numa scene normal de dança; grava-o antes numa scene dedicada para picos de energia.',
  },
  5: {
    title: 'Manual — Passo 5: Gravar Scene',
    goal: 'Guarda a tua criação dentro de um Bank para poderes chamá-la com um clique no Live Console.',
    steps: [
      'Escreve um nome fácil de reconhecer (ou toca numa das sugestões rápidas logo abaixo do campo).',
      'Escolhe o "Target Bank" onde queres guardar; usa "+ Novo" para criar outro bank ou o lápis para corrigir o nome/cor.',
      'Clica em "Gravar Scene" para guardar. Depois podes continuar a criar mais scenes ou limpar o programmer.',
    ],
    tip: 'Organiza os banks por momento do evento (ex.: Abertura, Jantar, Pista, Momentos Especiais) para encontrares tudo rápido ao vivo.',
  },
};

const STEP_MANUAL_EN: Record<WizardStepId, StepManualContent> = {
  1: {
    title: 'Manual — Step 1: Pick Lights',
    goal: 'Choose exactly which fixtures will receive your brightness, color, and position changes.',
    steps: [
      'Use the quick group buttons (e.g., Moving Heads, LEDs, All) to select several lights at once.',
      'Click any individual fixture card to add or remove it from the current selection.',
      'Use Clear if you want to start fresh; unselected fixtures keep running as they are.',
    ],
    tip: 'For a full dancefloor look, start by selecting both Moving Heads and LED wash fixtures together.',
  },
  2: {
    title: 'Manual — Step 2: Brightness & Color',
    goal: 'Set the dimmer intensity and main color for the lights you picked in Step 1.',
    steps: [
      'Move the brightness slider from 0% (off) up to 100% (full output).',
      'Click any preset color swatch for instant color, or pick UV when supported by your fixtures.',
      'Use "Release Manual Color" if you want selected lights to follow the Live Console Color FX again.',
    ],
    tip: 'For relaxed moments (dinner or slow songs), try 35%–60% brightness with warm amber, soft white, or gentle blue.',
  },
  3: {
    title: 'Manual — Step 3: Position / Motion',
    goal: 'Control where moving heads aim: locked to a fixed spot or running a continuous motion pattern.',
    steps: [
      'Choose "Fixed" to aim moving heads manually using the Pan/Tilt pad (great for stage or spotlight cues).',
      'Choose "Automatic" to activate a motion pattern (e.g., Circle, Figure-8, Sweep) and adjust speed/size.',
      'If your scene only uses static LEDs or washes, you can skip straight past this step.',
    ],
    tip: 'Use fixed center spots for speeches and entrances; switch to smooth auto motion during high-energy dance tracks.',
  },
  4: {
    title: 'Manual — Step 4: Effects & Optics',
    goal: 'Add optional visual flair with gobo shapes, prism splits, strobe bursts, haze, or extra beam optics.',
    steps: [
      'This step is completely optional: for a clean look, move straight on to Step 5.',
      'Enable only the effects you want (Gobo for beam textures, Prism for wide split rays, Strobe for bursts).',
      'Preview the look live in the stage monitor before saving.',
    ],
    tip: 'Keep strobe off in everyday dance scenes—save strobe looks as a dedicated high-impact scene instead.',
  },
  5: {
    title: 'Manual — Step 5: Save Scene',
    goal: 'Store your look inside a Bank so you can recall it with one click from the Live Console.',
    steps: [
      'Enter a clear scene name (or click one of the quick suggestions right below the input).',
      'Pick your "Target Bank": click "+ New" to create a bank, or the pencil button to fix a bank name or color.',
      'Click "Save Scene". Afterwards, you can build another scene right away or clear the programmer.',
    ],
    tip: 'Group banks by event phase (e.g., Opening, Dinner, Dancefloor, Specials) so cues are effortless to find live.',
  },
};

export function EasyProgrammerView({
  fixtures,
  padPalette,
  moveFx,
  colorFx,
  beamFx,
  flashFx,
  masterDimmer,
  groupDimmers,
  fixtureDimmers,
  fixtureMutes,
  fixtureColors,
  fixtureUvs,
  banks,
  activeBankId,
  onApplyTargetsColor,
  onClearTargetsColor,
  onApplyTargetsUv,
  onApplyTargetsDimmer,
  onApplyRobotsPosition,
  onReleaseManualTargets,
  onChangeMoveFx,
  onChangeBeamFx,
  onChangeFlashFx,
  onChangeGroupDimmers,
  onSaveAsBankScene,
  onCreateBank,
  onRenameBank,
  onSaveAsPreset,
  rawDmxOverrides = {},
  onSetRawDmxOverride,
}: EasyProgrammerViewProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';

  // View mode: step-by-step guided wizard (default) or full all-in-one view
  const [viewMode, setViewMode] = useState<ProgrammerViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      return saved === 'all' ? 'all' : 'guided';
    } catch {
      return 'guided';
    }
  });

  const handleSetViewMode = (mode: ProgrammerViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  // Guided sequence step (1..5) and visited steps for checkmarks
  const [currentStep, setCurrentStep] = useState<WizardStepId>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<WizardStepId>(1);
  const [showStepManual, setShowStepManual] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STEP_MANUAL_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const handleToggleStepManual = () => {
    setShowStepManual((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STEP_MANUAL_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const goToStep = (step: WizardStepId) => {
    setCurrentStep(step);
    setMaxReachedStep((prev) => (step > prev ? step : prev));
  };

  // Default selection: moving heads ("robots") if present, otherwise first fixtures
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const robots = fixtures.filter((f) => f.type === 'moving_head').map((f) => f.id);
    if (robots.length > 0) return robots;
    return fixtures.slice(0, 4).map((f) => f.id);
  });

  const [motionMode, setMotionMode] = useState<'fixed' | 'auto'>(
    moveFx.enabled ? 'auto' : 'fixed',
  );
  const [openEffectPanel, setOpenEffectPanel] = useState<EffectDetailPanel>(null);
  const [opticalTargetFixtureId, setOpticalTargetFixtureId] = useState<string>('all');
  const [saveName, setSaveName] = useState('');
  const [targetBankId, setTargetBankId] = useState<string>(
    () => activeBankId || banks[0]?.id || '',
  );
  const [bankPanelMode, setBankPanelMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [newBankName, setNewBankName] = useState('');
  const [newBankColor, setNewBankColor] = useState<string>(NEW_BANK_COLORS[0]);
  const [savedNotice, setSavedNotice] = useState<{
    message: string;
    kind: 'scene' | 'preset';
    bankName?: string;
    name: string;
  } | null>(null);

  // Keep targetBankId valid if banks change
  useEffect(() => {
    if (banks.length === 0) return;
    if (!banks.some((b) => b.id === targetBankId)) {
      setTargetBankId(activeBankId && banks.some((b) => b.id === activeBankId) ? activeBankId : banks[0].id);
    }
  }, [banks, targetBankId, activeBankId]);

  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const validSelectedIds = useMemo(() => {
    const existing = new Set(fixtures.map((f) => f.id));
    const filtered = selectedIds.filter((id) => existing.has(id));
    if (filtered.length > 0) return filtered;
    return fixtures[0] ? [fixtures[0].id] : [];
  }, [fixtures, selectedIds]);

  const selectedSet = useMemo(() => new Set(validSelectedIds), [validSelectedIds]);
  const selectedFixtures = useMemo(
    () => fixtures.filter((f) => selectedSet.has(f.id)),
    [fixtures, selectedSet],
  );

  const robotFixtures = useMemo(
    () => fixtures.filter((f) => f.type === 'moving_head'),
    [fixtures],
  );
  const washFixtures = useMemo(
    () => fixtures.filter((f) => f.type === 'led_par'),
    [fixtures],
  );
  const barAndFxFixtures = useMemo(
    () =>
      fixtures.filter(
        (f) => f.type === 'pixel_bar' || f.type === 'blinder' || f.type === 'fogger',
      ),
    [fixtures],
  );
  const foggerFixtures = useMemo(
    () => fixtures.filter((f) => f.type === 'fogger'),
    [fixtures],
  );

  const selectedRobots = useMemo(
    () => selectedFixtures.filter((f) => f.type === 'moving_head'),
    [selectedFixtures],
  );
  const selectedLightIds = useMemo(
    () => selectedFixtures.filter((f) => f.type !== 'fogger').map((f) => f.id),
    [selectedFixtures],
  );

  const primaryFixture = selectedRobots[0] || selectedFixtures[0];
  const currentPan = primaryFixture?.manualOverride?.active
    ? primaryFixture.manualOverride.pan
    : moveFx.centerPan;
  const currentTilt = primaryFixture?.manualOverride?.active
    ? primaryFixture.manualOverride.tilt
    : moveFx.centerTilt;

  const avgDimmer = useMemo(() => {
    const list = selectedFixtures.filter((f) => f.type !== 'fogger');
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, f) => {
      if (fixtureMutes[f.id]) return acc;
      if (f.manualOverride?.active) return acc + f.manualOverride.dimmer;
      return acc + (fixtureDimmers[f.id] ?? 100);
    }, 0);
    return Math.round(sum / list.length);
  }, [selectedFixtures, fixtureDimmers, fixtureMutes]);

  const activeColorHex = useMemo(() => {
    for (const f of selectedFixtures) {
      if (f.manualOverride?.active && f.manualOverride.color) {
        return f.manualOverride.color;
      }
      if (fixtureColors[f.id]) {
        return fixtureColors[f.id];
      }
    }
    return colorFx.colors[0] || '#0EA5E9';
  }, [selectedFixtures, fixtureColors, colorFx.colors]);

  const anyManualActive = useMemo(
    () => fixtures.some((f) => Boolean(f.manualOverride?.active)),
    [fixtures],
  );

  const anySelectedUv = useMemo(
    () => selectedFixtures.some((f) => Boolean(fixtureUvs[f.id])) || beamFx.uvMode,
    [selectedFixtures, fixtureUvs, beamFx.uvMode],
  );

  const activeEffectsList = useMemo(() => {
    const list: string[] = [];
    if (beamFx.goboSpin) list.push(isPt ? 'Gobo' : 'Gobo Spin');
    if (beamFx.prism) list.push(isPt ? 'Prisma 3x' : '3x Prism');
    if (beamFx.irisPulse) list.push(isPt ? 'Íris' : 'Iris Pulse');
    if (beamFx.uvMode || anySelectedUv) list.push('UV');
    if (flashFx.strobe) list.push(`Strobe ${flashFx.strobeRate}Hz`);
    if (flashFx.blinder) list.push('Blinder');
    if (foggerFixtures.length > 0 && groupDimmers.smoke > 0) {
      list.push(isPt ? `Fumo ${groupDimmers.smoke}%` : `Smoke ${groupDimmers.smoke}%`);
    }
    return list;
  }, [beamFx, anySelectedUv, flashFx.strobe, flashFx.strobeRate, flashFx.blinder, foggerFixtures.length, groupDimmers.smoke, isPt]);

  const toggleFixtureSelection = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const applyFixedPositionToSelectedRobots = (
    builder: (robot: Fixture, idx: number, total: number) => {pan: number; tilt: number},
  ) => {
    const targets = selectedRobots.length > 0 ? selectedRobots : robotFixtures;
    if (targets.length === 0) return;
    setMotionMode('fixed');
    const positionsById: Record<string, {pan: number; tilt: number}> = {};
    targets.forEach((robot, idx) => {
      const pos = builder(robot, idx, targets.length);
      positionsById[robot.id] = {
        pan: clamp(pos.pan, 0, 100),
        tilt: clamp(pos.tilt, 0, 100),
      };
    });
    onApplyRobotsPosition(positionsById);
  };

  const handlePadPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pan = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
    const tilt = clamp(((clientY - rect.top) / rect.height) * 100, 0, 100);
    applyFixedPositionToSelectedRobots(() => ({pan, tilt}));
  };

  const handleSelectAutoPattern = (pattern: MoveFxPattern) => {
    setMotionMode('auto');
    if (selectedRobots.some((r) => r.manualOverride?.active)) {
      onReleaseManualTargets(selectedRobots.map((r) => r.id));
    }
    onChangeMoveFx({
      ...moveFx,
      enabled: true,
      pattern,
    });
  };

  const handleTurnOnSelectedLights = () => {
    if (flashFx.blackout) {
      onChangeFlashFx({...flashFx, blackout: false});
    }
    if (selectedLightIds.length > 0) {
      onApplyTargetsDimmer(selectedLightIds, 100);
    }
  };

  const showNotice = (notice: {
    message: string;
    kind: 'scene' | 'preset';
    bankName?: string;
    name: string;
  }) => {
    setSavedNotice(notice);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setSavedNotice(null);
    }, 8000);
  };

  const handleSaveSceneClick = () => {
    const bankId = targetBankId || banks[0]?.id;
    if (!bankId) return;
    const bankName = banks.find((b) => b.id === bankId)?.name || 'Bank';
    const nextIdx = (banks.find((b) => b.id === bankId)?.scenes.length ?? 0) + 1;
    const finalName =
      saveName.trim() ||
      (isPt ? `Scene ${nextIdx}` : `Scene ${nextIdx}`);
    onSaveAsBankScene(bankId, finalName, activeColorHex);
    showNotice({
      kind: 'scene',
      name: finalName,
      bankName,
      message: isPt
        ? `Scene "${finalName}" gravada no Bank "${bankName}"!`
        : `Scene "${finalName}" saved to Bank "${bankName}"!`,
    });
    setSaveName('');
    setMaxReachedStep(5);
  };

  const openCreateBankPanel = () => {
    setNewBankName('');
    setNewBankColor(NEW_BANK_COLORS[banks.length % NEW_BANK_COLORS.length]);
    setBankPanelMode('create');
  };

  const openEditBankPanel = () => {
    const current = banks.find((b) => b.id === targetBankId) || banks[0];
    if (!current) return;
    setNewBankName(current.name);
    setNewBankColor(current.color || NEW_BANK_COLORS[0]);
    setBankPanelMode('edit');
  };

  const handleBankPanelSubmit = () => {
    if (bankPanelMode === 'edit') {
      const current = banks.find((b) => b.id === targetBankId);
      if (!current) return;
      const finalName = newBankName.trim() || current.name;
      onRenameBank(current.id, finalName, newBankColor);
      setBankPanelMode('closed');
      setNewBankName('');
      showNotice({
        kind: 'scene',
        name: finalName,
        bankName: finalName,
        message: isPt
          ? `Bank atualizado para "${finalName}"!`
          : `Bank updated to "${finalName}"!`,
      });
      return;
    }

    const fallbackName = `Bank ${banks.length + 1}`;
    const finalName = newBankName.trim() || fallbackName;
    const createdId = onCreateBank(finalName, newBankColor);
    setTargetBankId(createdId);
    setNewBankName('');
    setBankPanelMode('closed');
    showNotice({
      kind: 'scene',
      name: finalName,
      bankName: finalName,
      message: isPt
        ? `Novo Bank "${finalName}" criado e selecionado!`
        : `New Bank "${finalName}" created and selected!`,
    });
  };

  const handleSavePresetClick = () => {
    const finalName =
      saveName.trim() ||
      (isPt
        ? `Preset ${new Date().toLocaleTimeString('pt-PT', {hour: '2-digit', minute: '2-digit'})}`
        : 'Easy Preset');
    onSaveAsPreset(finalName);
    showNotice({
      kind: 'preset',
      name: finalName,
      message: isPt
        ? `Preset "${finalName}" gravado na Consola!`
        : `Preset "${finalName}" saved to Presets!`,
    });
    setSaveName('');
  };

  const wizardSteps: Array<{
    id: WizardStepId;
    title: string;
    shortTitle: string;
    hint: string;
    icon: typeof Lightbulb;
    summary: string;
  }> = [
    {
      id: 1,
      title: isPt ? 'Escolher Luzes' : 'Pick Lights',
      shortTitle: isPt ? 'Luzes' : 'Lights',
      hint: isPt
        ? 'Toca nos grupos ou equipamentos que queres usar nesta scene.'
        : 'Tap the groups or fixtures you want to control in this scene.',
      icon: Lightbulb,
      summary: `${validSelectedIds.length}/${fixtures.length}`,
    },
    {
      id: 2,
      title: isPt ? 'Brilho & Cor' : 'Brightness & Color',
      shortTitle: isPt ? 'Cor' : 'Color',
      hint: isPt
        ? 'Define a intensidade da luz e escolhe a cor com um clique.'
        : 'Set light brightness and pick a color with one click.',
      icon: Palette,
      summary: anySelectedUv ? 'UV' : `${avgDimmer}%`,
    },
    {
      id: 3,
      title: isPt ? 'Posição / Movimento' : 'Position / Motion',
      shortTitle: isPt ? 'Posição' : 'Position',
      hint: isPt
        ? 'Aponta os robots para uma posição fixa ou escolhe um movimento automático.'
        : 'Aim moving heads to a fixed spot or pick an automatic movement.',
      icon: Crosshair,
      summary:
        robotFixtures.length === 0
          ? isPt
            ? 'Opcional'
            : 'Optional'
          : motionMode === 'auto' && moveFx.enabled
            ? isPt
              ? 'Auto'
              : 'Auto'
            : isPt
              ? 'Fixa'
              : 'Fixed',
    },
    {
      id: 4,
      title: isPt ? 'Efeitos & Ótica' : 'Effects & Optics',
      shortTitle: isPt ? 'Efeitos' : 'Effects',
      hint: isPt
        ? 'Passo opcional: adiciona Gobo, Prisma, Strobe, UV ou Fumo.'
        : 'Optional step: add Gobo, Prism, Strobe, UV, or Smoke.',
      icon: Sparkles,
      summary:
        activeEffectsList.length > 0
          ? `${activeEffectsList.length} ${isPt ? 'ativo(s)' : 'on'}`
          : isPt
            ? 'Opcional'
            : 'Optional',
    },
    {
      id: 5,
      title: isPt ? 'Gravar Scene' : 'Save Scene',
      shortTitle: isPt ? 'Gravar' : 'Save',
      hint: isPt
        ? 'Dá um nome fácil, escolhe o Bank e clica em Gravar Scene.'
        : 'Give it an easy name, choose a Bank, and click Save Scene.',
      icon: Layers,
      summary: banks.find((b) => b.id === targetBankId)?.name || 'Bank',
    },
  ];

  const activeStepMeta = wizardSteps[currentStep - 1];
  const activeStepManual = isPt ? STEP_MANUAL_PT[currentStep] : STEP_MANUAL_EN[currentStep];
  const suggestions = isPt ? SCENE_NAME_SUGGESTIONS_PT : SCENE_NAME_SUGGESTIONS_EN;
  const activeMoveLabel =
    MOVE_FX_CATALOG.find((m) => m.id === moveFx.pattern)?.label || moveFx.pattern;

  if (fixtures.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#101624] p-8 text-center text-sm text-slate-400">
        {isPt
          ? 'Sem equipamentos configurados. Adiciona equipamentos primeiro em DMX & Equipamentos.'
          : 'No fixtures patched yet. Add fixtures in Fixtures & DMX first.'}
      </div>
    );
  }

  /* =========================================================================
   * Shared Section Renderers (reused by both Guided Wizard & All-in-One mode)
   * ========================================================================= */

  const renderFixtureSelector = (compact = false) => (
    <div className="space-y-3">
      {/* 1-Click Group Selection Buttons */}
      <div className={compact ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-2 gap-2.5 sm:grid-cols-4'}>
        {robotFixtures.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedIds(robotFixtures.map((f) => f.id))}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              compact ? 'min-h-[38px]' : 'min-h-[46px] text-sm'
            } ${
              selectedIds.length === robotFixtures.length &&
              robotFixtures.every((r) => selectedSet.has(r.id))
                ? 'border-sky-400 bg-sky-500/25 text-white shadow-[0_0_16px_rgba(14,165,233,0.18)]'
                : 'border-sky-500/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/22'
            }`}
          >
            <Move className="h-4 w-4 shrink-0" />
            <span>Robots ({robotFixtures.length})</span>
          </button>
        )}

        {washFixtures.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedIds(washFixtures.map((f) => f.id))}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              compact ? 'min-h-[38px]' : 'min-h-[46px] text-sm'
            } ${
              selectedIds.length === washFixtures.length &&
              washFixtures.every((w) => selectedSet.has(w.id))
                ? 'border-emerald-400 bg-emerald-500/25 text-white shadow-[0_0_16px_rgba(16,185,129,0.18)]'
                : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22'
            }`}
          >
            <Sun className="h-4 w-4 shrink-0" />
            <span>
              {isPt ? `Wash / Pars (${washFixtures.length})` : `Wash (${washFixtures.length})`}
            </span>
          </button>
        )}

        {barAndFxFixtures.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedIds(barAndFxFixtures.map((f) => f.id))}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              compact ? 'min-h-[38px]' : 'min-h-[46px] text-sm'
            } ${
              selectedIds.length === barAndFxFixtures.length &&
              barAndFxFixtures.every((fx) => selectedSet.has(fx.id))
                ? 'border-amber-400 bg-amber-500/25 text-white shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                : 'border-amber-500/35 bg-amber-500/12 text-amber-200 hover:bg-amber-500/22'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              {isPt ? `Efeitos (${barAndFxFixtures.length})` : `FX (${barAndFxFixtures.length})`}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setSelectedIds(fixtures.map((f) => f.id))}
          className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            compact ? 'min-h-[38px]' : 'min-h-[46px] text-sm'
          } ${
            selectedIds.length === fixtures.length
              ? 'border-white/50 bg-white/15 text-white'
              : 'border-white/12 bg-[#151D2E] text-slate-200 hover:border-white/25 hover:text-white'
          }`}
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{isPt ? `Todos (${fixtures.length})` : `All (${fixtures.length})`}</span>
        </button>
      </div>

      {/* Fixture List */}
      <div
        className={
          compact
            ? 'max-h-[540px] space-y-1.5 overflow-y-auto pr-1'
            : 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
        }
      >
        {fixtures.map((fixture) => {
          const isSelected = selectedSet.has(fixture.id);
          const isMuted = Boolean(fixtureMutes[fixture.id]);
          const isManual = Boolean(fixture.manualOverride?.active);
          const fixDim = isMuted
            ? 0
            : fixture.manualOverride?.active
              ? fixture.manualOverride.dimmer
              : fixtureDimmers[fixture.id] ?? 100;
          const fixColor = fixtureUvs[fixture.id]
            ? '#7C3AED'
            : fixture.manualOverride?.active
              ? fixture.manualOverride.color
              : fixtureColors[fixture.id] || colorFx.colors[0] || '#0EA5E9';

          const typeLabel =
            fixture.type === 'moving_head'
              ? 'Robot'
              : fixture.type === 'led_par'
                ? 'Wash'
                : fixture.type === 'pixel_bar'
                  ? isPt
                    ? 'Barra'
                    : 'Bar'
                  : fixture.type === 'fogger'
                    ? isPt
                      ? 'Fumo'
                      : 'Fogger'
                    : 'Blinder';

          return (
            <div
              key={fixture.id}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                isSelected
                  ? 'border-sky-400 bg-sky-500/14'
                  : 'border-white/8 bg-[#151D2E] hover:border-white/20'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleFixtureSelection(fixture.id)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-white/25 bg-[#090D16]'
                  }`}
                >
                  {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <FixtureThumbnail
                  fixture={fixture}
                  color={
                    fixture.type === 'fogger'
                      ? '#64748B'
                      : fixColor
                  }
                  active={fixDim > 0 && !flashFx.blackout}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-white">
                    {fixture.name}
                  </div>
                  <div className="font-mono-tabular flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span>CH {String(fixture.dmxStart).padStart(3, '0')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{typeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{fixDim}%</span>
                    {isManual && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">Manual</span>
                      </>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds([fixture.id])}
                title={isPt ? 'Selecionar apenas este' : 'Select only this'}
                className="shrink-0 rounded border border-white/10 bg-[#0B101B] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white"
              >
                {isPt ? 'Só' : 'Solo'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderBrightnessAndColor = (includeQuickEffects = true) => (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Brightness & Quick Dimmer Buttons */}
      <div className="space-y-4">
        <div className="rounded-lg border border-white/8 bg-[#0B101B] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              {isPt ? 'Brilho da Luz (Dimmer)' : 'Light Brightness (Dimmer)'}
            </span>
            <span
              className="console-readout min-w-[3.2rem] shrink-0 text-right text-base font-bold"
              style={{
                color:
                  avgDimmer > 0
                    ? getFaderLevelColor(avgDimmer, 0, 100, {
                        accent: 'white',
                        color: activeColorHex,
                      }).rgb
                    : '#94A3B8',
              }}
            >
              {avgDimmer}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={avgDimmer}
            disabled={selectedLightIds.length === 0}
            onChange={(e) => {
              if (flashFx.blackout && Number(e.target.value) > 0) {
                onChangeFlashFx({...flashFx, blackout: false});
              }
              onApplyTargetsDimmer(selectedLightIds, Number(e.target.value));
            }}
            style={getConsoleSliderStyle(avgDimmer, 0, 100, {
              accent: 'white',
              color: activeColorHex,
            })}
            className="console-slider w-full"
          />
          <div className="mt-3 grid grid-cols-4 gap-2">
            {[
              {val: 0, label: isPt ? 'Desl.' : 'Off'},
              {val: 35, label: '35%'},
              {val: 70, label: '70%'},
              {val: 100, label: '100%'},
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                disabled={selectedLightIds.length === 0}
                onClick={() => {
                  if (flashFx.blackout && preset.val > 0) {
                    onChangeFlashFx({...flashFx, blackout: false});
                  }
                  onApplyTargetsDimmer(selectedLightIds, preset.val);
                }}
                className={`min-h-[38px] rounded-lg border text-xs font-semibold font-mono-tabular transition-colors ${
                  Math.abs(avgDimmer - preset.val) <= 3
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {includeQuickEffects && (
          <div className="space-y-2 rounded-lg border border-white/8 bg-[#0B101B] p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onChangeFlashFx({
                    ...flashFx,
                    blackout: false,
                    strobe: !flashFx.strobe,
                  })
                }
                className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  flashFx.strobe
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-white/10 bg-[#151D2E] text-slate-200 hover:border-white/25'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{flashFx.strobe ? 'Strobe ON' : 'Strobe'}</span>
              </button>

              <div className="flex flex-1 items-center gap-2">
                <span className="console-readout-compact shrink-0 text-slate-400">
                  {flashFx.strobeRate} Hz
                </span>
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={flashFx.strobeRate}
                  onChange={(e) =>
                    onChangeFlashFx({
                      ...flashFx,
                      strobeRate: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(flashFx.strobeRate, 1, 25, {
                    accent: 'sky',
                  })}
                  className="console-slider w-full"
                />
              </div>
            </div>

            {foggerFixtures.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <span className="whitespace-nowrap text-xs font-medium text-slate-300">
                  {isPt ? 'Fumo' : 'Smoke'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={groupDimmers.smoke}
                  onChange={(e) =>
                    onChangeGroupDimmers({
                      ...groupDimmers,
                      smoke: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(groupDimmers.smoke, 0, 100, {
                    accent: 'emerald',
                  })}
                  className="console-slider flex-1"
                />
                <span className="console-readout min-w-[3.1rem] shrink-0 text-right text-slate-300">
                  {groupDimmers.smoke}%
                </span>
              </div>
            )}
          </div>
        )}

        {!includeQuickEffects && (
          <div className="flex items-center gap-3 rounded-lg border border-white/8 bg-[#0B101B] p-3.5">
            <span
              className="h-9 w-9 shrink-0 rounded-lg border border-white/25"
              style={{backgroundColor: anySelectedUv ? '#7C3AED' : activeColorHex}}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">
                {isPt ? 'Cor selecionada para estas luzes' : 'Active color for selected lights'}
              </div>
              <div className="font-mono-tabular text-[11px] text-slate-400">
                {anySelectedUv ? 'UV Negra (#7C3AED)' : activeColorHex.toUpperCase()} · {selectedLightIds.length}{' '}
                {isPt ? 'luz(es)' : 'light(s)'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 1-Click Color Swatches + Custom Picker + UV */}
      <div className="space-y-3 rounded-lg border border-white/8 bg-[#0B101B] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-sm font-semibold text-white">
            {isPt ? 'Escolher Cor (1 Clique)' : 'Pick a Color (1 Click)'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedLightIds.length === 0}
              onClick={() => onClearTargetsColor(selectedLightIds)}
              className="min-h-[30px] rounded-md border border-white/15 bg-[#151D2E] px-2.5 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-400/45 hover:text-white"
            >
              {isPt ? 'Cor Auto' : 'Auto Color'}
            </button>
            <button
              type="button"
              disabled={selectedLightIds.length === 0}
              onClick={() => onApplyTargetsUv(selectedLightIds)}
              className={`min-h-[30px] rounded-md border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                anySelectedUv
                  ? 'border-violet-400 bg-violet-500 text-white'
                  : 'border-violet-500/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
              }`}
            >
              UV
            </button>
            <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
              <input
                type="color"
                value={activeColorHex}
                disabled={selectedLightIds.length === 0}
                onChange={(e) => {
                  if (flashFx.blackout) onChangeFlashFx({...flashFx, blackout: false});
                  onApplyTargetsColor(selectedLightIds, e.target.value.toUpperCase());
                }}
                className="h-7 w-9 cursor-pointer rounded border border-white/20 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {padPalette.slice(0, 14).map((swatch) => {
            const isActive =
              activeColorHex.toUpperCase() === swatch.hex.toUpperCase() && !anySelectedUv;
            const label = swatch.customName || (isPt ? swatch.pt : swatch.en);
            return (
              <button
                key={swatch.id}
                type="button"
                disabled={selectedLightIds.length === 0}
                title={label}
                onClick={() => {
                  if (flashFx.blackout) onChangeFlashFx({...flashFx, blackout: false});
                  onApplyTargetsColor(selectedLightIds, swatch.hex);
                }}
                className="group flex min-w-0 flex-col items-center gap-1 transition-transform active:scale-95 disabled:opacity-40"
              >
                <span
                  className={`block aspect-square max-h-11 w-full rounded-lg border shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(0,0,0,0.32)] transition-transform group-hover:scale-[1.03] ${
                    isActive
                      ? 'border-white ring-2 ring-sky-400 ring-offset-1 ring-offset-[#0B101B]'
                      : 'border-white/20 group-hover:border-white/75'
                  }`}
                  style={{backgroundColor: swatch.hex}}
                />
                <span className="max-w-full truncate text-[10px] font-medium leading-tight text-slate-300 group-hover:text-white">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderPositionAndMotion = (includeOptics = false) => {
    if (robotFixtures.length === 0) {
      return (
        <div className="rounded-lg border border-white/10 bg-[#0B101B] p-6 text-center">
          <p className="text-sm font-medium text-slate-200">
            {isPt
              ? 'Não tens Robots (Moving Heads) configurados neste palco.'
              : 'There are no moving head robots patched in this rig.'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {isPt
              ? 'As luzes fixas não precisam de Pan/Tilt. Podes avançar logo para o próximo passo!'
              : 'Static lights do not need Pan/Tilt. You can continue straight to the next step!'}
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Big clear mode chooser */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMotionMode('fixed')}
            className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
              motionMode === 'fixed'
                ? 'border-amber-400 bg-amber-500/15 text-white'
                : 'border-white/10 bg-[#0B101B] text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                motionMode === 'fixed' ? 'bg-amber-500 text-slate-950' : 'bg-[#151D2E] text-amber-300'
              }`}
            >
              <Crosshair className="h-[18px] w-[18px]" />
            </div>
            <div>
              <div className="text-sm font-semibold">
                {isPt ? 'Paradas (Posição Fixa)' : 'Fixed Position (Pan/Tilt)'}
              </div>
              <div className="text-[11px] text-slate-400">
                {isPt
                  ? 'Ideal para cenas calmas, palco ou foco num ponto.'
                  : 'Best for calm scenes, stage wash, or a spotlight.'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMotionMode('auto')}
            className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
              motionMode === 'auto'
                ? 'border-sky-400 bg-sky-500/15 text-white'
                : 'border-white/10 bg-[#0B101B] text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                motionMode === 'auto' ? 'bg-sky-500 text-slate-950' : 'bg-[#151D2E] text-sky-300'
              }`}
            >
              <Move className="h-[18px] w-[18px]" />
            </div>
            <div>
              <div className="text-sm font-semibold">
                {isPt ? 'Em Movimento (Automático)' : 'Moving (Auto Pattern)'}
              </div>
              <div className="text-[11px] text-slate-400">
                {isPt
                  ? 'Ideal para música animada: círculos, ondas e cruzamentos.'
                  : 'Best for upbeat tracks: circles, waves, and sweeps.'}
              </div>
            </div>
          </button>
        </div>

        {selectedRobots.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <span>
              {isPt
                ? 'Nenhum Robot selecionado no Passo 1 — os controlos abaixo aplicam a todos os Robots.'
                : 'No Robot selected in Step 1 — controls below apply to all Robots.'}
            </span>
            <button
              type="button"
              onClick={() =>
                setSelectedIds((prev) => [
                  ...new Set([...prev, ...robotFixtures.map((r) => r.id)]),
                ])
              }
              className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
            >
              {isPt ? 'Incluir Robots' : 'Include Robots'}
            </button>
          </div>
        )}

        {motionMode === 'fixed' ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            {/* Visual XY Pan/Tilt Pad */}
            <div className="md:col-span-6">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">
                  {isPt ? 'Tapete Visual (Toca e Arrasta)' : 'Visual Aim Pad (Drag)'}
                </span>
                <span className="font-mono-tabular text-amber-300">
                  Pan {Math.round((currentPan - 50) * 5.4)}° · Tilt{' '}
                  {Math.round((currentTilt - 50) * 2.7)}°
                </span>
              </div>

              <div
                ref={padRef}
                onPointerDown={(e) => {
                  draggingRef.current = true;
                  (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                  handlePadPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingRef.current) handlePadPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  draggingRef.current = false;
                }}
                className="relative h-56 w-full cursor-crosshair touch-none overflow-hidden rounded-lg border border-white/12 bg-[#080B12]"
              >
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute top-0 bottom-0 left-1/2 w-px bg-white/10" />
                  <div className="absolute top-1/2 right-0 left-0 h-px bg-white/10" />
                  <span className="absolute top-1.5 left-2 text-[11px] text-slate-400">
                    {isPt ? 'Teto / Esq.' : 'Up / Left'}
                  </span>
                  <span className="absolute right-2 bottom-1.5 text-[11px] text-slate-400">
                    {isPt ? 'Pista / Dir.' : 'Floor / Right'}
                  </span>
                  <div
                    className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-400 bg-amber-400/35 shadow-[0_0_14px_rgba(245,158,11,0.65)]"
                    style={{left: `${currentPan}%`, top: `${currentTilt}%`}}
                  />
                </div>
              </div>
            </div>

            {/* Sliders + 1-Click Beginner Positions */}
            <div className="flex flex-col justify-between gap-4 md:col-span-6">
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">
                      {isPt ? 'Pan (Esquerda ↔ Direita)' : 'Pan (Left ↔ Right)'}
                    </span>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round((currentPan - 50) * 5.4)}° ({currentPan}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={currentPan}
                    onChange={(e) => {
                      const nextPan = Number(e.target.value);
                      applyFixedPositionToSelectedRobots(() => ({
                        pan: nextPan,
                        tilt: currentTilt,
                      }));
                    }}
                    style={getConsoleSliderStyle(currentPan, 0, 100, {accent: 'amber'})}
                    className="console-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">
                      {isPt ? 'Tilt (Cima ↔ Baixo)' : 'Tilt (Up ↔ Down)'}
                    </span>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round((currentTilt - 50) * 2.7)}° ({currentTilt}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={currentTilt}
                    onChange={(e) => {
                      const nextTilt = Number(e.target.value);
                      applyFixedPositionToSelectedRobots(() => ({
                        pan: currentPan,
                        tilt: nextTilt,
                      }));
                    }}
                    style={getConsoleSliderStyle(currentTilt, 0, 100, {accent: 'amber'})}
                    className="console-slider w-full"
                  />
                </div>
              </div>

              {/* 6 Beginner 1-Click Stage Positions + Mirror */}
              <div>
                <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
                  {isPt ? 'Posições Prontas (1 Clique)' : 'Quick Stage Positions'}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      applyFixedPositionToSelectedRobots(() => ({pan: 50, tilt: 50}))
                    }
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#151D2E] px-2 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white"
                  >
                    {isPt ? 'Centro' : 'Center'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFixedPositionToSelectedRobots(() => ({pan: 50, tilt: 72}))
                    }
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#151D2E] px-2 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white"
                  >
                    {isPt ? 'Pista' : 'Dancefloor'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFixedPositionToSelectedRobots(() => ({pan: 50, tilt: 20}))
                    }
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#151D2E] px-2 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white"
                  >
                    {isPt ? 'Teto' : 'Ceiling'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFixedPositionToSelectedRobots(() => ({pan: 26, tilt: 54}))
                    }
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#151D2E] px-2 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white"
                  >
                    {isPt ? 'Esquerda' : 'Left'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFixedPositionToSelectedRobots(() => ({pan: 74, tilt: 54}))
                    }
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#151D2E] px-2 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white"
                  >
                    {isPt ? 'Direita' : 'Right'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFixedPositionToSelectedRobots((_, idx, total) => {
                        const ratio = total > 1 ? idx / (total - 1) : 0.5;
                        return {pan: 20 + ratio * 60, tilt: 56};
                      })
                    }
                    className="min-h-[36px] rounded-lg border border-amber-500/35 bg-amber-500/12 px-2 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/22"
                  >
                    {isPt ? 'Leque' : 'Open Fan'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    applyFixedPositionToSelectedRobots((robot, idx) => {
                      const basePan = robot.manualOverride?.active
                        ? robot.manualOverride.pan
                        : currentPan;
                      const baseTilt = robot.manualOverride?.active
                        ? robot.manualOverride.tilt
                        : currentTilt;
                      return {
                        pan: idx % 2 === 1 ? 100 - basePan : basePan,
                        tilt: baseTilt,
                      };
                    })
                  }
                  className="mt-2 min-h-[34px] w-full rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-400/45 hover:text-white"
                >
                  {isPt
                    ? 'Espelhar Simétrico (Pares / Ímpares)'
                    : 'Mirror Left/Right Symmetrically'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MOVE_FX_CATALOG.map((item) => {
                const active = moveFx.enabled && moveFx.pattern === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAutoPattern(item.id)}
                    className={`flex min-h-[50px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span className="text-xs font-semibold">{item.label}</span>
                    <span className="text-[11px] text-slate-400">{item.shortDesc}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    {isPt ? 'Velocidade Movimento' : 'Movement Speed'}
                  </span>
                  <span className="console-readout min-w-[2.9rem] shrink-0 text-right text-sky-300">
                    {moveFx.speed}%
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={moveFx.speed}
                  onChange={(e) =>
                    onChangeMoveFx({
                      ...moveFx,
                      enabled: true,
                      speed: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(moveFx.speed, 5, 100, {accent: 'sky'})}
                  className="console-slider w-full"
                />
              </div>

              <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    {isPt ? 'Abertura / Amplitude' : 'Movement Size'}
                  </span>
                  <span className="console-readout min-w-[2.9rem] shrink-0 text-right text-sky-300">
                    {moveFx.size}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={moveFx.size}
                  onChange={(e) =>
                    onChangeMoveFx({
                      ...moveFx,
                      enabled: true,
                      size: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(moveFx.size, 0, 100, {accent: 'sky'})}
                  className="console-slider w-full"
                />
              </div>
            </div>
          </div>
        )}

        {includeOptics && renderOpticsAndEffects(true)}
      </div>
    );
  };

  const toggleEffectPanel = (panel: Exclude<EffectDetailPanel, null>) => {
    setOpenEffectPanel((prev) => (prev === panel ? null : panel));
  };

  const currentGoboValue = beamFx.goboSpin ? (beamFx.goboValue ?? 180) : 0;
  const currentPrismValue = beamFx.prism ? (beamFx.prismValue ?? 200) : 0;
  const currentIrisSpeed = beamFx.irisSpeed ?? 60;
  const currentUvIntensity = beamFx.uvIntensity ?? 100;

  const opticalProfiles = useMemo(
    () =>
      fixtures
        .map(resolveFixtureOpticalProfile)
        .filter((p) => p.hasGobo || p.hasPrism),
    [fixtures],
  );

  const defaultGlobalWheels = useMemo(
    () => getDefaultGlobalWheels(opticalProfiles),
    [opticalProfiles],
  );

  const activeOpticalProfile =
    opticalTargetFixtureId !== 'all'
      ? opticalProfiles.find((p) => p.fixtureId === opticalTargetFixtureId) || null
      : null;

  const renderEffectDetailPanel = () => {
    if (!openEffectPanel) return null;

    const panelTitleMap: Record<Exclude<EffectDetailPanel, null>, string> = {
      gobo: isPt
        ? 'Gobos — Desenhos por Projetor (Auto)'
        : 'Gobos — Per-Projector Drawings (Auto)',
      prism: isPt
        ? 'Prismas — Desenhos por Projetor (Auto)'
        : 'Prisms — Per-Projector Drawings (Auto)',
      iris: isPt ? 'Íris & Abertura do Feixe' : 'Iris Pulse & Beam Zoom',
      uv: isPt ? 'Modo UV — Intensidade' : 'UV Mode — Output Intensity',
      strobe: isPt ? 'Strobe — Frequência de Flash' : 'Strobe — Flash Rate',
      blinder: isPt ? 'Blinder — Opções Rápidas' : 'Blinder — Quick Controls',
    };

    const goboDmxCh = activeOpticalProfile?.goboDmxAddress ?? null;
    const goboSpinDmxCh = activeOpticalProfile?.goboSpinDmxAddress ?? null;
    const prismDmxCh = activeOpticalProfile?.prismDmxAddress ?? null;

    const hasPerFixtureGoboOverride =
      goboDmxCh !== null && typeof rawDmxOverrides[goboDmxCh] === 'number';
    const hasPerFixtureSpinOverride =
      goboSpinDmxCh !== null && typeof rawDmxOverrides[goboSpinDmxCh] === 'number';
    const hasPerFixturePrismOverride =
      prismDmxCh !== null && typeof rawDmxOverrides[prismDmxCh] === 'number';

    const effectiveGoboVal =
      activeOpticalProfile && goboDmxCh !== null
        ? hasPerFixtureGoboOverride
          ? rawDmxOverrides[goboDmxCh]
          : currentGoboValue
        : currentGoboValue;

    const effectiveGoboSpinVal =
      goboSpinDmxCh !== null && hasPerFixtureSpinOverride
        ? rawDmxOverrides[goboSpinDmxCh]
        : 0;

    const effectivePrismVal =
      activeOpticalProfile && prismDmxCh !== null
        ? hasPerFixturePrismOverride
          ? rawDmxOverrides[prismDmxCh]
          : currentPrismValue
        : currentPrismValue;

    const activeGoboSlots = activeOpticalProfile
      ? activeOpticalProfile.goboWheel
      : defaultGlobalWheels.goboWheel;

    const activePrismSlots = activeOpticalProfile
      ? activeOpticalProfile.prismWheel
      : defaultGlobalWheels.prismWheel;

    const renderProjectorTabs = (mode: 'gobo' | 'prism') => {
      if (opticalProfiles.length === 0) return null;
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOpticalTargetFixtureId('all')}
              className={`min-h-[30px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                opticalTargetFixtureId === 'all'
                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                  : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white'
              }`}
            >
              {isPt ? 'Todos os Robots' : 'All Projectors'}
            </button>

            {opticalProfiles.map((profile) => {
              const supported = mode === 'gobo' ? profile.hasGobo : profile.hasPrism;
              const isSelected = opticalTargetFixtureId === profile.fixtureId;
              const chAddr = mode === 'gobo' ? profile.goboDmxAddress : profile.prismDmxAddress;
              const chOverride = chAddr !== null && typeof rawDmxOverrides[chAddr] === 'number';
              return (
                <button
                  key={profile.fixtureId}
                  type="button"
                  onClick={() => setOpticalTargetFixtureId(profile.fixtureId)}
                  className={`flex min-h-[30px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? supported
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : supported
                        ? 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                        : 'border-white/5 bg-[#101521] text-slate-500 hover:border-white/15'
                  }`}
                >
                  <span>{profile.fixtureName}</span>
                  {supported && chAddr !== null ? (
                    <span className="font-mono-tabular text-[10px] opacity-75">
                      DMX {chAddr}
                    </span>
                  ) : (
                    <span className="text-[10px] opacity-70">
                      {isPt ? 'N/D' : 'N/A'}
                    </span>
                  )}
                  {chOverride && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  )}
                </button>
              );
            })}
          </div>

          {activeOpticalProfile ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/8 bg-[#101624] px-2.5 py-1.5 text-[11px] text-slate-300">
              <span>
                <strong className="text-sky-300">{activeOpticalProfile.profileLabel}</strong>
                {' · '}
                {mode === 'gobo'
                  ? activeOpticalProfile.hasGobo
                    ? isPt
                      ? `Roda de Gobos no CH ${(activeOpticalProfile.goboChannelOffset ?? 0) + 1} (DMX ${activeOpticalProfile.goboDmxAddress})`
                      : `Gobo wheel on CH ${(activeOpticalProfile.goboChannelOffset ?? 0) + 1} (DMX ${activeOpticalProfile.goboDmxAddress})`
                    : isPt
                      ? 'Sem canal de gobo detetado'
                      : 'No gobo channel detected'
                  : activeOpticalProfile.hasPrism
                    ? isPt
                      ? `Prisma no CH ${(activeOpticalProfile.prismChannelOffset ?? 0) + 1} (DMX ${activeOpticalProfile.prismDmxAddress})`
                      : `Prism on CH ${(activeOpticalProfile.prismChannelOffset ?? 0) + 1} (DMX ${activeOpticalProfile.prismDmxAddress})`
                    : isPt
                      ? 'Este projetor não tem canal de prisma'
                      : 'This projector has no prism channel'}
                {activeOpticalProfile.isExactMatch
                  ? isPt
                    ? ' · Perfil exato'
                    : ' · Matched profile'
                  : isPt
                    ? ' · Deteção automática'
                    : ' · Auto-detected'}
              </span>

              {mode === 'gobo' && (hasPerFixtureGoboOverride || hasPerFixtureSpinOverride) && onSetRawDmxOverride && (
                <button
                  type="button"
                  onClick={() => {
                    if (goboDmxCh !== null) onSetRawDmxOverride(goboDmxCh, null);
                    if (goboSpinDmxCh !== null) onSetRawDmxOverride(goboSpinDmxCh, null);
                  }}
                  className="rounded border border-white/15 bg-[#151D2E] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400/50 hover:text-white"
                >
                  {isPt ? 'Voltar ao Global' : 'Release to Global'}
                </button>
              )}

              {mode === 'prism' && hasPerFixturePrismOverride && onSetRawDmxOverride && prismDmxCh !== null && (
                <button
                  type="button"
                  onClick={() => onSetRawDmxOverride(prismDmxCh, null)}
                  className="rounded border border-white/15 bg-[#151D2E] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400/50 hover:text-white"
                >
                  {isPt ? 'Voltar ao Global' : 'Release to Global'}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-md border border-white/8 bg-[#101624] px-2.5 py-1.5 text-[11px] text-slate-400">
              {isPt
                ? `${opticalProfiles.length} projetor(es) detetado(s) automaticamente — seleciona um robot acima para ver os desenhos exatos e canais DMX dele. Novos robots adicionados aparecem aqui automaticamente.`
                : `${opticalProfiles.length} projector(s) auto-detected — select a robot above to inspect its exact drawings and DMX channels. Newly patched robots appear here automatically.`}
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="rounded-lg border border-sky-400/35 bg-[#0B101B] p-3.5 shadow-[0_6px_20px_rgba(0,0,0,0.35)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-sky-400" />
            <h3 className="text-xs font-bold tracking-wide text-white">
              {panelTitleMap[openEffectPanel]}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setOpenEffectPanel(null)}
            aria-label={isPt ? 'Fechar painel de efeito' : 'Close effect panel'}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {openEffectPanel === 'gobo' && (
          <div className="space-y-3">
            {renderProjectorTabs('gobo')}

            {activeOpticalProfile && !activeOpticalProfile.hasGobo ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-center text-xs text-amber-200">
                {isPt
                  ? `${activeOpticalProfile.fixtureName} não tem canal de roda de gobos configurado.`
                  : `${activeOpticalProfile.fixtureName} does not have a gobo wheel channel.`}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {activeGoboSlots.map((slot) => {
                    const isSelected =
                      findClosestGoboSlot(activeGoboSlots, effectiveGoboVal)?.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          if (activeOpticalProfile && goboDmxCh !== null && onSetRawDmxOverride) {
                            onSetRawDmxOverride(goboDmxCh, slot.dmxValue);
                          } else {
                            onChangeBeamFx({
                              ...beamFx,
                              goboSpin: slot.dmxValue > 0,
                              goboValue: slot.dmxValue,
                            });
                          }
                        }}
                        className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-all ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_14px_rgba(56,189,248,0.22)]'
                            : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                        }`}
                      >
                        <GoboPatternGlyph shape={slot.shape} active={isSelected} />
                        <div className="min-w-0 w-full">
                          <div className="truncate text-[11px] font-semibold">
                            {isPt ? slot.labelPt : slot.labelEn}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-slate-400">
                            DMX {slot.dmxValue}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
                    <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                      {isPt ? 'Ajuste Fino Gobo' : 'Gobo Fine DMX'}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={effectiveGoboVal}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (activeOpticalProfile && goboDmxCh !== null && onSetRawDmxOverride) {
                          onSetRawDmxOverride(goboDmxCh, val);
                        } else {
                          onChangeBeamFx({
                            ...beamFx,
                            goboSpin: val > 0,
                            goboValue: val,
                          });
                        }
                      }}
                      style={getConsoleSliderStyle(effectiveGoboVal, 0, 255, {accent: 'sky'})}
                      className="console-slider min-w-[110px] flex-1"
                    />
                    <span className="console-readout min-w-[4.5rem] text-right text-sky-300">
                      DMX {effectiveGoboVal}
                    </span>
                  </div>

                  {goboSpinDmxCh !== null && onSetRawDmxOverride && (
                    <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
                      <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                        {isPt
                          ? `Rotação Gobo (DMX ${goboSpinDmxCh})`
                          : `Gobo Spin (DMX ${goboSpinDmxCh})`}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={effectiveGoboSpinVal}
                        onChange={(e) =>
                          onSetRawDmxOverride(goboSpinDmxCh, Number(e.target.value))
                        }
                        style={getConsoleSliderStyle(effectiveGoboSpinVal, 0, 255, {
                          accent: 'amber',
                        })}
                        className="console-slider min-w-[110px] flex-1"
                      />
                      <span className="console-readout min-w-[4.5rem] text-right text-amber-300">
                        {effectiveGoboSpinVal === 0 ? 'STOP' : `DMX ${effectiveGoboSpinVal}`}
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {openEffectPanel === 'prism' && (
          <div className="space-y-3">
            {renderProjectorTabs('prism')}

            {activeOpticalProfile && !activeOpticalProfile.hasPrism ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-center text-xs text-amber-200">
                {isPt
                  ? `O projetor ${activeOpticalProfile.fixtureName} (${activeOpticalProfile.profileLabel}) não tem canal de prisma — seleciona um robot com prisma (ex.: 200W Beam) acima.`
                  : `${activeOpticalProfile.fixtureName} (${activeOpticalProfile.profileLabel}) does not have a prism channel — pick a prism-equipped projector above.`}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                  {activePrismSlots.map((slot) => {
                    const isSelected =
                      findClosestPrismSlot(activePrismSlots, effectivePrismVal)?.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          if (activeOpticalProfile && prismDmxCh !== null && onSetRawDmxOverride) {
                            onSetRawDmxOverride(prismDmxCh, slot.dmxValue);
                          } else {
                            onChangeBeamFx({
                              ...beamFx,
                              prism: slot.dmxValue > 0,
                              prismValue: slot.dmxValue,
                            });
                          }
                        }}
                        className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-all ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_14px_rgba(56,189,248,0.22)]'
                            : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                        }`}
                      >
                        <PrismPatternGlyph shape={slot.shape} active={isSelected} />
                        <div className="min-w-0 w-full">
                          <div className="truncate text-[11px] font-semibold">
                            {isPt ? slot.labelPt : slot.labelEn}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-slate-400">
                            {slot.shape === 'prism_6_12' || slot.shape === 'prism_6_12_spin'
                              ? `6+12 · DMX ${slot.dmxValue}`
                              : slot.facets > 1
                                ? `${slot.facets}x · DMX ${slot.dmxValue}`
                                : `DMX ${slot.dmxValue}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
                  <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                    {isPt ? 'Ajuste Fino Prisma' : 'Prism Fine DMX'}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={effectivePrismVal}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (activeOpticalProfile && prismDmxCh !== null && onSetRawDmxOverride) {
                        onSetRawDmxOverride(prismDmxCh, val);
                      } else {
                        onChangeBeamFx({
                          ...beamFx,
                          prism: val > 0,
                          prismValue: val,
                        });
                      }
                    }}
                    style={getConsoleSliderStyle(effectivePrismVal, 0, 255, {accent: 'sky'})}
                    className="console-slider min-w-[140px] flex-1"
                  />
                  <span className="console-readout min-w-[4.5rem] text-right text-sky-300">
                    DMX {effectivePrismVal}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {openEffectPanel === 'iris' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                {label: isPt ? 'Suave' : 'Smooth', val: 30},
                {label: isPt ? 'Médio' : 'Medium', val: 60},
                {label: isPt ? 'Rápido' : 'Fast', val: 95},
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() =>
                    onChangeBeamFx({
                      ...beamFx,
                      irisPulse: true,
                      irisSpeed: preset.val,
                    })
                  }
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    beamFx.irisPulse && Math.abs(currentIrisSpeed - preset.val) <= 10
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                  }`}
                >
                  {preset.label} ({preset.val}%)
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-white/8 bg-[#101624] p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    {isPt ? 'Velocidade da Íris' : 'Iris Pulse Speed'}
                  </span>
                  <span className="console-readout text-sky-300">{currentIrisSpeed}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={currentIrisSpeed}
                  onChange={(e) =>
                    onChangeBeamFx({
                      ...beamFx,
                      irisPulse: true,
                      irisSpeed: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(currentIrisSpeed, 10, 100, {accent: 'sky'})}
                  className="console-slider w-full"
                />
              </div>

              <div className="rounded-md border border-white/8 bg-[#101624] p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    {isPt ? 'Abertura do Feixe' : 'Beam Zoom'}
                  </span>
                  <span className="console-readout text-sky-300">{beamFx.beamSpread}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={beamFx.beamSpread}
                  onChange={(e) =>
                    onChangeBeamFx({
                      ...beamFx,
                      beamSpread: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(beamFx.beamSpread, 15, 100, {accent: 'sky'})}
                  className="console-slider w-full"
                />
              </div>
            </div>
          </div>
        )}

        {openEffectPanel === 'uv' && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {[
                {label: 'OFF', val: 0},
                {label: '30%', val: 30},
                {label: '60%', val: 60},
                {label: '100%', val: 100},
              ].map((preset) => {
                const isSelected =
                  preset.val === 0
                    ? !beamFx.uvMode
                    : beamFx.uvMode && Math.abs(currentUvIntensity - preset.val) <= 10;
                return (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() =>
                      onChangeBeamFx({
                        ...beamFx,
                        uvMode: preset.val > 0,
                        uvIntensity: preset.val > 0 ? preset.val : currentUvIntensity,
                      })
                    }
                    className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'border-violet-400 bg-violet-500/25 text-white'
                        : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-violet-400/50 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
              <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                {isPt ? 'Intensidade UV' : 'UV Intensity'}
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={currentUvIntensity}
                onChange={(e) =>
                  onChangeBeamFx({
                    ...beamFx,
                    uvMode: true,
                    uvIntensity: Number(e.target.value),
                  })
                }
                style={getConsoleSliderStyle(currentUvIntensity, 10, 100, {accent: 'indigo'})}
                className="console-slider min-w-[140px] flex-1"
              />
              <span className="console-readout min-w-[3.2rem] text-right text-violet-300">
                {beamFx.uvMode ? `${currentUvIntensity}%` : 'OFF'}
              </span>
            </div>
          </div>
        )}

        {openEffectPanel === 'strobe' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                {label: 'OFF', val: 0},
                {label: isPt ? 'Lento 4Hz' : 'Slow 4Hz', val: 4},
                {label: isPt ? 'Médio 10Hz' : 'Mid 10Hz', val: 10},
                {label: isPt ? 'Rápido 18Hz' : 'Fast 18Hz', val: 18},
                {label: isPt ? 'Máx 25Hz' : 'Max 25Hz', val: 25},
              ].map((preset) => {
                const isSelected =
                  preset.val === 0
                    ? !flashFx.strobe
                    : flashFx.strobe && Math.abs(flashFx.strobeRate - preset.val) <= 1;
                return (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() =>
                      preset.val === 0
                        ? onChangeFlashFx({...flashFx, strobe: false})
                        : onChangeFlashFx({
                            ...flashFx,
                            blackout: false,
                            strobe: true,
                            strobeRate: preset.val,
                          })
                    }
                    className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500 text-slate-950 font-bold'
                        : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
              <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                {isPt ? 'Frequência Strobe' : 'Strobe Rate'}
              </span>
              <input
                type="range"
                min={1}
                max={25}
                value={flashFx.strobeRate}
                onChange={(e) =>
                  onChangeFlashFx({
                    ...flashFx,
                    blackout: false,
                    strobe: true,
                    strobeRate: Number(e.target.value),
                  })
                }
                style={getConsoleSliderStyle(flashFx.strobeRate, 1, 25, {accent: 'sky'})}
                className="console-slider min-w-[140px] flex-1"
              />
              <span className="console-readout min-w-[3.8rem] text-right text-sky-300">
                {flashFx.strobe ? `${flashFx.strobeRate} Hz` : 'OFF'}
              </span>
            </div>
          </div>
        )}

        {openEffectPanel === 'blinder' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                onChangeFlashFx({...flashFx, blackout: false, blinder: true})
              }
              className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                flashFx.blinder && !flashFx.strobe
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-white/10 bg-[#151D2E] text-amber-200 hover:border-amber-400/60'
              }`}
            >
              {isPt ? 'Ativar Blinder' : 'Blinder ON'}
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeFlashFx({
                  ...flashFx,
                  blackout: false,
                  blinder: true,
                  strobe: true,
                })
              }
              className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                flashFx.blinder && flashFx.strobe
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-white/10 bg-[#151D2E] text-sky-200 hover:border-sky-400/60'
              }`}
            >
              {isPt ? 'Blinder + Strobe' : 'Blinder + Strobe'}
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeFlashFx({...flashFx, blinder: false, strobe: false})
              }
              className="min-h-[42px] rounded-lg border border-white/10 bg-[#151D2E] px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-white/30 hover:text-white"
            >
              {isPt ? 'Desligar Ambos' : 'Turn Both Off'}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderOpticsAndEffects = (compact = false) => (
    <div className={compact ? 'space-y-2.5 border-t border-white/8 pt-3' : 'space-y-4'}>
      {compact ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
            <div className="grid grid-cols-2 gap-1.5 sm:col-span-7 sm:grid-cols-4">
              <div className="flex overflow-hidden rounded-lg border border-white/10 bg-[#151D2E]">
                <button
                  type="button"
                  onClick={() => onChangeBeamFx({...beamFx, goboSpin: !beamFx.goboSpin})}
                  className={`min-h-[34px] flex-1 px-2 py-1 text-xs font-semibold transition-colors ${
                    beamFx.goboSpin
                      ? 'bg-sky-500/25 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isPt ? 'Gobo' : 'Gobo'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleEffectPanel('gobo')}
                  title={isPt ? 'Escolher gobos' : 'Pick gobos'}
                  className={`flex w-8 items-center justify-center border-l border-white/10 transition-colors ${
                    openEffectPanel === 'gobo'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-sky-300 hover:bg-white/10'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex overflow-hidden rounded-lg border border-white/10 bg-[#151D2E]">
                <button
                  type="button"
                  onClick={() => onChangeBeamFx({...beamFx, prism: !beamFx.prism})}
                  className={`min-h-[34px] flex-1 px-2 py-1 text-xs font-semibold transition-colors ${
                    beamFx.prism
                      ? 'bg-sky-500/25 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isPt ? 'Prisma' : 'Prism'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleEffectPanel('prism')}
                  title={isPt ? 'Escolher prismas' : 'Pick prisms'}
                  className={`flex w-8 items-center justify-center border-l border-white/10 transition-colors ${
                    openEffectPanel === 'prism'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-sky-300 hover:bg-white/10'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex overflow-hidden rounded-lg border border-white/10 bg-[#151D2E]">
                <button
                  type="button"
                  onClick={() => onChangeBeamFx({...beamFx, irisPulse: !beamFx.irisPulse})}
                  className={`min-h-[34px] flex-1 px-2 py-1 text-xs font-semibold transition-colors ${
                    beamFx.irisPulse
                      ? 'bg-sky-500/25 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isPt ? 'Íris' : 'Iris'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleEffectPanel('iris')}
                  title={isPt ? 'Ajustar íris' : 'Adjust iris'}
                  className={`flex w-8 items-center justify-center border-l border-white/10 transition-colors ${
                    openEffectPanel === 'iris'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-sky-300 hover:bg-white/10'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex overflow-hidden rounded-lg border border-white/10 bg-[#151D2E]">
                <button
                  type="button"
                  onClick={() => onChangeBeamFx({...beamFx, uvMode: !beamFx.uvMode})}
                  className={`min-h-[34px] flex-1 px-2 py-1 text-xs font-semibold transition-colors ${
                    beamFx.uvMode
                      ? 'bg-violet-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  UV
                </button>
                <button
                  type="button"
                  onClick={() => toggleEffectPanel('uv')}
                  title={isPt ? 'Ajustar UV' : 'Adjust UV'}
                  className={`flex w-8 items-center justify-center border-l border-white/10 transition-colors ${
                    openEffectPanel === 'uv'
                      ? 'bg-violet-400 text-slate-950'
                      : 'text-violet-300 hover:bg-white/10'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:col-span-5">
              <span className="whitespace-nowrap text-xs font-medium text-slate-300">
                {isPt ? 'Abertura Feixe' : 'Beam Zoom'}
              </span>
              <input
                type="range"
                min={15}
                max={100}
                value={beamFx.beamSpread}
                onChange={(e) =>
                  onChangeBeamFx({...beamFx, beamSpread: Number(e.target.value)})
                }
                style={getConsoleSliderStyle(beamFx.beamSpread, 15, 100, {accent: 'sky'})}
                className="console-slider flex-1"
              />
              <span className="console-readout min-w-[3.1rem] shrink-0 text-right text-sky-300">
                {beamFx.beamSpread}%
              </span>
            </div>
          </div>

          {renderEffectDetailPanel()}
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {/* Gobo Spin card with separate Gobos button */}
            <div
              className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                beamFx.goboSpin
                  ? 'border-sky-400 bg-sky-500/15 text-white'
                  : 'border-white/10 bg-[#0B101B] text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeBeamFx({...beamFx, goboSpin: !beamFx.goboSpin})}
                className="flex flex-1 flex-col items-start justify-between gap-1 text-left"
              >
                <span className="text-xs font-semibold">
                  {isPt ? 'Rotação Gobo' : 'Gobo Spin'}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {beamFx.goboSpin ? `ON · DMX ${currentGoboValue}` : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleEffectPanel('gobo')}
                aria-expanded={openEffectPanel === 'gobo'}
                className={`flex min-h-[28px] w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  openEffectPanel === 'gobo'
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Gobos' : 'Gobos'}</span>
              </button>
            </div>

            {/* 3x Prism card with separate Prisms button */}
            <div
              className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                beamFx.prism
                  ? 'border-sky-400 bg-sky-500/15 text-white'
                  : 'border-white/10 bg-[#0B101B] text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeBeamFx({...beamFx, prism: !beamFx.prism})}
                className="flex flex-1 flex-col items-start justify-between gap-1 text-left"
              >
                <span className="text-xs font-semibold">
                  {isPt ? 'Prisma 3x' : '3x Prism'}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {beamFx.prism ? `ON · DMX ${currentPrismValue}` : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleEffectPanel('prism')}
                aria-expanded={openEffectPanel === 'prism'}
                className={`flex min-h-[28px] w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  openEffectPanel === 'prism'
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Prismas' : 'Prisms'}</span>
              </button>
            </div>

            {/* Iris Pulse card with separate Adjust button */}
            <div
              className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                beamFx.irisPulse
                  ? 'border-sky-400 bg-sky-500/15 text-white'
                  : 'border-white/10 bg-[#0B101B] text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeBeamFx({...beamFx, irisPulse: !beamFx.irisPulse})}
                className="flex flex-1 flex-col items-start justify-between gap-1 text-left"
              >
                <span className="text-xs font-semibold">
                  {isPt ? 'Pulso Íris' : 'Iris Pulse'}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {beamFx.irisPulse ? `ON · ${currentIrisSpeed}%` : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleEffectPanel('iris')}
                aria-expanded={openEffectPanel === 'iris'}
                className={`flex min-h-[28px] w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  openEffectPanel === 'iris'
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Ajustar' : 'Adjust'}</span>
              </button>
            </div>

            {/* UV Mode card with separate Adjust button */}
            <div
              className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                beamFx.uvMode
                  ? 'border-violet-400 bg-violet-500/20 text-white'
                  : 'border-white/10 bg-[#0B101B] text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeBeamFx({...beamFx, uvMode: !beamFx.uvMode})}
                className="flex flex-1 flex-col items-start justify-between gap-1 text-left"
              >
                <span className="text-xs font-semibold">
                  {isPt ? 'Modo UV' : 'UV Mode'}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {beamFx.uvMode ? `ON · ${currentUvIntensity}%` : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleEffectPanel('uv')}
                aria-expanded={openEffectPanel === 'uv'}
                className={`flex min-h-[28px] w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  openEffectPanel === 'uv'
                    ? 'border-violet-400 bg-violet-500 text-white'
                    : 'border-violet-400/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Ajustar' : 'Adjust'}</span>
              </button>
            </div>

            {/* Strobe card with separate Rate button */}
            <div
              className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                flashFx.strobe
                  ? 'border-sky-400 bg-sky-500/20 text-white'
                  : 'border-white/10 bg-[#0B101B] text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  onChangeFlashFx({
                    ...flashFx,
                    blackout: false,
                    strobe: !flashFx.strobe,
                  })
                }
                className="flex flex-1 flex-col items-start justify-between gap-1 text-left"
              >
                <span className="flex items-center gap-1 text-xs font-semibold">
                  <Zap className="h-3.5 w-3.5 text-sky-300" />
                  Strobe
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {flashFx.strobe ? `${flashFx.strobeRate} Hz` : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleEffectPanel('strobe')}
                aria-expanded={openEffectPanel === 'strobe'}
                className={`flex min-h-[28px] w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  openEffectPanel === 'strobe'
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Velocidade' : 'Rate'}</span>
              </button>
            </div>

            {/* Blinder card with separate Options button */}
            <div
              className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                flashFx.blinder
                  ? 'border-amber-300 bg-amber-500/20 text-white'
                  : 'border-white/10 bg-[#0B101B] text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  onChangeFlashFx({
                    ...flashFx,
                    blackout: false,
                    blinder: !flashFx.blinder,
                  })
                }
                className="flex flex-1 flex-col items-start justify-between gap-1 text-left"
              >
                <span className="flex items-center gap-1 text-xs font-semibold">
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  Blinder
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {flashFx.blinder ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleEffectPanel('blinder')}
                aria-expanded={openEffectPanel === 'blinder'}
                className={`flex min-h-[28px] w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  openEffectPanel === 'blinder'
                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Opções' : 'Options'}</span>
              </button>
            </div>
          </div>

          {renderEffectDetailPanel()}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">
                  {isPt ? 'Abertura do Feixe' : 'Beam Zoom'}
                </span>
                <span className="console-readout min-w-[3.1rem] shrink-0 text-right text-sky-300">
                  {beamFx.beamSpread}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                value={beamFx.beamSpread}
                onChange={(e) =>
                  onChangeBeamFx({...beamFx, beamSpread: Number(e.target.value)})
                }
                style={getConsoleSliderStyle(beamFx.beamSpread, 15, 100, {accent: 'sky'})}
                className="console-slider w-full"
              />
            </div>

            <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">
                  {isPt ? 'Velocidade Strobe' : 'Strobe Rate'}
                </span>
                <span className="console-readout min-w-[3.1rem] shrink-0 text-right text-sky-300">
                  {flashFx.strobeRate} Hz
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={25}
                value={flashFx.strobeRate}
                onChange={(e) =>
                  onChangeFlashFx({...flashFx, strobeRate: Number(e.target.value)})
                }
                style={getConsoleSliderStyle(flashFx.strobeRate, 1, 25, {accent: 'sky'})}
                className="console-slider w-full"
              />
            </div>

            {foggerFixtures.length > 0 && (
              <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-slate-200">
                    <Wind className="h-3.5 w-3.5 text-emerald-400" />
                    {isPt ? 'Máquina de Fumo' : 'Smoke Machine'}
                  </span>
                  <span className="console-readout min-w-[3.1rem] shrink-0 text-right text-emerald-300">
                    {groupDimmers.smoke}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={groupDimmers.smoke}
                  onChange={(e) =>
                    onChangeGroupDimmers({
                      ...groupDimmers,
                      smoke: Number(e.target.value),
                    })
                  }
                  style={getConsoleSliderStyle(groupDimmers.smoke, 0, 100, {
                    accent: 'emerald',
                  })}
                  className="console-slider w-full"
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  const renderSaveSceneSection = (showSummary = false) => (
    <div className="space-y-4">
      {showSummary && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
            <div className="text-[11px] text-slate-400">
              {isPt ? 'Luzes selecionadas' : 'Selected lights'}
            </div>
            <div className="font-mono-tabular mt-0.5 text-sm font-semibold text-white">
              {validSelectedIds.length} / {fixtures.length}
            </div>
          </div>

          <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
            <div className="text-[11px] text-slate-400">
              {isPt ? 'Cor & Brilho' : 'Color & Level'}
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/25"
                style={{backgroundColor: anySelectedUv ? '#7C3AED' : activeColorHex}}
              />
              <span className="font-mono-tabular text-sm font-semibold text-white">
                {avgDimmer}%
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
            <div className="text-[11px] text-slate-400">
              {isPt ? 'Robots' : 'Robots'}
            </div>
            <div className="mt-0.5 truncate text-sm font-semibold text-white">
              {robotFixtures.length === 0
                ? '—'
                : motionMode === 'auto' && moveFx.enabled
                  ? activeMoveLabel
                  : isPt
                    ? 'Posição fixa'
                    : 'Fixed aim'}
            </div>
          </div>

          <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
            <div className="text-[11px] text-slate-400">
              {isPt ? 'Efeitos ativos' : 'Active effects'}
            </div>
            <div className="mt-0.5 truncate text-sm font-semibold text-white">
              {activeEffectsList.length > 0
                ? activeEffectsList.join(', ')
                : isPt
                  ? 'Nenhum'
                  : 'None'}
            </div>
          </div>
        </div>
      )}

      {showSummary && (
        <div>
          <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
            {isPt ? 'Nomes rápidos (opcional — 1 clique):' : 'Quick name ideas (1 click):'}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSaveName(name)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  saveName === name
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-4">
          <label
            htmlFor="easy-prog-name"
            className="mb-1 block text-xs font-medium text-slate-300"
          >
            {isPt ? 'Nome da Scene' : 'Scene Name'}
          </label>
          <input
            id="easy-prog-name"
            type="text"
            maxLength={32}
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && banks.length > 0) {
                e.preventDefault();
                handleSaveSceneClick();
              }
            }}
            placeholder={isPt ? 'ex.: Abertura Azul' : 'e.g. Blue Opening'}
            className="h-10 w-full rounded-lg border border-white/15 bg-[#080B12] px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
            <label
              htmlFor="easy-prog-bank"
              className="text-xs font-medium text-slate-300 whitespace-nowrap"
            >
              {isPt ? 'Guardar no Bank' : 'Target Bank'}
            </label>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={banks.length === 0}
                onClick={() =>
                  bankPanelMode === 'edit' ? setBankPanelMode('closed') : openEditBankPanel()
                }
                title={isPt ? 'Corrigir nome ou cor deste Bank' : 'Rename or recolor this Bank'}
                className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  bankPanelMode === 'edit'
                    ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                    : 'border-white/15 bg-[#151D2E] text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
                }`}
              >
                <Pencil className="h-3 w-3" />
                <span>{isPt ? 'Editar' : 'Edit'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  bankPanelMode === 'create' ? setBankPanelMode('closed') : openCreateBankPanel()
                }
                className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  bankPanelMode === 'create'
                    ? 'border-sky-400 bg-sky-500/25 text-white'
                    : 'border-sky-500/40 bg-sky-500/12 text-sky-300 hover:bg-sky-500/25 hover:text-white'
                }`}
              >
                {bankPanelMode === 'create' ? (
                  <>
                    <X className="h-3 w-3" />
                    <span>{isPt ? 'Fechar' : 'Close'}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" />
                    <span>{isPt ? 'Novo' : 'New'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
          <select
            id="easy-prog-bank"
            value={targetBankId}
            onChange={(e) => {
              if (e.target.value === '__create_new__') {
                openCreateBankPanel();
                return;
              }
              setTargetBankId(e.target.value);
              if (bankPanelMode === 'edit') {
                const picked = banks.find((b) => b.id === e.target.value);
                if (picked) {
                  setNewBankName(picked.name);
                  setNewBankColor(picked.color || NEW_BANK_COLORS[0]);
                }
              }
            }}
            className="h-10 w-full rounded-lg border border-white/15 bg-[#080B12] px-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
          >
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.scenes.length})
              </option>
            ))}
            <option value="__create_new__">
              {isPt ? '+ Criar novo Bank...' : '+ Create new Bank...'}
            </option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2 md:col-span-2 lg:col-span-4 lg:flex-nowrap lg:justify-end">
          <button
            type="button"
            onClick={handleSaveSceneClick}
            disabled={banks.length === 0}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.28)] transition-colors hover:bg-emerald-400 whitespace-nowrap"
          >
            <Layers className="h-4 w-4" />
            <span>{isPt ? 'Gravar Scene' : 'Save Scene'}</span>
          </button>

          <button
            type="button"
            onClick={handleSavePresetClick}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white whitespace-nowrap sm:flex-none"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isPt ? 'Preset' : 'Preset'}</span>
          </button>
        </div>
      </div>

      {bankPanelMode !== 'closed' && (
        <div
          className={`rounded-lg border bg-[#0B101B] p-3.5 ${
            bankPanelMode === 'edit' ? 'border-amber-500/40' : 'border-sky-500/35'
          }`}
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[180px] flex-1">
              <label
                htmlFor="easy-prog-new-bank-name"
                className={`mb-1 block text-[11px] font-medium ${
                  bankPanelMode === 'edit' ? 'text-amber-300' : 'text-sky-300'
                }`}
              >
                {bankPanelMode === 'edit'
                  ? isPt
                    ? 'Corrigir Nome do Bank'
                    : 'Rename Selected Bank'
                  : isPt
                    ? 'Nome do Novo Bank'
                    : 'New Bank Name'}
              </label>
              <input
                id="easy-prog-new-bank-name"
                type="text"
                autoFocus
                maxLength={28}
                value={newBankName}
                onChange={(e) => setNewBankName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleBankPanelSubmit();
                  } else if (e.key === 'Escape') {
                    setBankPanelMode('closed');
                  }
                }}
                placeholder={isPt ? `ex.: Bank ${banks.length + 1}` : `e.g. Bank ${banks.length + 1}`}
                className="h-9 w-full rounded-lg border border-white/15 bg-[#080B12] px-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
                {isPt ? 'Cor' : 'Color'}
              </span>
              <div className="flex items-center gap-1.5">
                {NEW_BANK_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewBankColor(hex)}
                    title={hex}
                    className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 ${
                      newBankColor === hex
                        ? 'border-white ring-2 ring-sky-400'
                        : 'border-white/20'
                    }`}
                    style={{backgroundColor: hex}}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBankPanelSubmit}
                className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-colors whitespace-nowrap ${
                  bankPanelMode === 'edit'
                    ? 'bg-amber-400 hover:bg-amber-300'
                    : 'bg-[#00B4FF] hover:bg-[#38C5FF]'
                }`}
              >
                {bankPanelMode === 'edit' ? (
                  <>
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    <span>{isPt ? 'Guardar Nome' : 'Save Name'}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isPt ? 'Criar Bank' : 'Create Bank'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBankPanelMode('closed');
                  setNewBankName('');
                }}
                className="min-h-[36px] rounded-lg border border-white/12 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white"
              >
                {isPt ? 'Cancelar' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {savedNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-200">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
            <span>{savedNotice.message}</span>
          </div>

          {viewMode === 'guided' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSavedNotice(null);
                  goToStep(2);
                }}
                className="rounded-lg border border-emerald-400/50 bg-[#0B101B] px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                {isPt ? 'Ajustar Cor e Gravar Outra' : 'Tweak Color & Save Another'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedNotice(null);
                  setSaveName('');
                  goToStep(1);
                }}
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                {isPt ? 'Nova Scene (Passo 1)' : 'New Scene (Step 1)'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  /* =========================================================================
   * Main Render
   * ========================================================================= */

  return (
    <div className="space-y-4">
      {/* Top Header Bar + View Mode Switcher */}
      <section className="rounded-xl border border-white/10 bg-[#101624] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-base font-semibold text-white">
              {isPt ? 'Programador Fácil de Scenes' : 'Easy Scene Programmer'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              {viewMode === 'guided'
                ? isPt
                  ? 'Segue os 5 passos simples pela ordem para criar e gravar uma scene.'
                  : 'Follow the 5 simple steps in order to build and save a scene.'
                : isPt
                  ? 'Todos os controlos abertos ao mesmo tempo para edição rápida.'
                  : 'All controls visible at once for quick editing.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher: Guided vs All-in-One */}
            <div className="flex items-center gap-1 rounded-lg bg-[#080B12] p-1 ring-1 ring-white/10">
              <button
                type="button"
                onClick={() => handleSetViewMode('guided')}
                className={`flex min-h-[32px] items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'guided'
                    ? 'bg-[#00B4FF] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                <span>{isPt ? 'Passo a Passo' : 'Step-by-Step'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('all')}
                className={`flex min-h-[32px] items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'all'
                    ? 'bg-[#00B4FF] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{isPt ? 'Tudo Junto' : 'All-in-One'}</span>
              </button>
            </div>

            {anyManualActive && (
              <button
                type="button"
                onClick={() => onReleaseManualTargets()}
                className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isPt ? 'Soltar Manual' : 'Release Manual'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                flashFx.blackout
                  ? 'border-rose-500 bg-rose-500 text-white'
                  : 'border-white/12 bg-[#151D2E] text-slate-200 hover:border-rose-500/45 hover:text-rose-200'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>{flashFx.blackout ? (isPt ? 'Blackout Ativo' : 'Blackout ON') : 'Blackout'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Alert Banner when lights are completely dark / blackout is on */}
      {(flashFx.blackout || masterDimmer === 0 || avgDimmer === 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/12 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-amber-100">
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              {flashFx.blackout
                ? isPt
                  ? 'O Blackout está ativo — o palco está apagado enquanto programas.'
                  : 'Blackout is active — the stage is dark while you program.'
                : isPt
                  ? 'As luzes selecionadas estão a 0%. Acende-as para veres o resultado no palco!'
                  : 'Selected lights are at 0%. Turn them on to see changes on stage!'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleTurnOnSelectedLights}
            className="flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap"
          >
            <Sun className="h-3.5 w-3.5" />
            <span>{isPt ? 'Acender Selecionadas (100%)' : 'Turn On Selected (100%)'}</span>
          </button>
        </div>
      )}

      {viewMode === 'guided' ? (
        <div className="space-y-4">
          {/* Interactive 5-Step Progress Sequence */}
          <nav
            aria-label={isPt ? 'Sequência de programação' : 'Programming sequence'}
            className="grid grid-cols-5 gap-1.5 sm:gap-2"
          >
            {wizardSteps.map((step) => {
              const Icon = step.icon;
              const isCurrent = currentStep === step.id;
              const isCompleted = step.id < maxReachedStep && !isCurrent;
              return (
                <button
                  key={step.id}
                  type="button"
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => goToStep(step.id)}
                  className={`flex min-h-[64px] min-w-0 flex-col items-start justify-between rounded-xl border px-2 py-2 text-left transition-all sm:px-3 ${
                    isCurrent
                      ? step.id === 5
                        ? 'border-emerald-400 bg-emerald-500/18 text-white shadow-[0_0_20px_rgba(16,185,129,0.18)]'
                        : 'border-[#00B4FF] bg-[#00B4FF]/16 text-white shadow-[0_0_20px_rgba(0,180,255,0.16)]'
                      : isCompleted
                        ? 'border-emerald-500/35 bg-[#101624] text-slate-200 hover:border-emerald-400/60'
                        : 'border-white/10 bg-[#101624] text-slate-400 hover:border-white/25 hover:text-slate-200'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tabular text-[11px] font-bold ${
                        isCurrent
                          ? step.id === 5
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-[#00B4FF] text-slate-950'
                          : isCompleted
                            ? 'bg-emerald-500/25 text-emerald-300'
                            : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {isCompleted ? <Check className="h-3 w-3 stroke-[3]" /> : step.id}
                    </span>
                    <Icon className="hidden h-3.5 w-3.5 shrink-0 opacity-75 sm:block" />
                  </div>
                  <div className="w-full min-w-0">
                    <div className="truncate text-[11px] font-semibold sm:text-xs">
                      <span className="hidden sm:inline">{step.title}</span>
                      <span className="sm:hidden">{step.shortTitle}</span>
                    </div>
                    <div className="font-mono-tabular hidden truncate text-[11px] text-slate-400 sm:block">
                      {step.summary}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Active Step Card */}
          <section className="rounded-xl border border-white/10 bg-[#101624] p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-3">
              <div>
                <div className="font-mono-tabular text-[11px] font-semibold text-[#00B4FF]">
                  {isPt
                    ? `PASSO ${currentStep} DE 5`
                    : `STEP ${currentStep} OF 5`}
                </div>
                <h2 className="font-display mt-0.5 text-lg font-semibold text-white">
                  {activeStepMeta.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">{activeStepMeta.hint}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleStepManual}
                  aria-expanded={showStepManual}
                  className={`flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    showStepManual
                      ? 'border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                      : 'border-white/15 bg-[#151D2E] text-slate-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>
                    {showStepManual
                      ? isPt
                        ? 'Esconder Manual'
                        : 'Hide Manual'
                      : isPt
                        ? 'Ver Manual'
                        : 'Show Manual'}
                  </span>
                </button>

                {currentStep < 5 && (
                  <button
                    type="button"
                    onClick={() => goToStep(5)}
                    className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{isPt ? 'Ir logo para Gravar' : 'Skip to Save'}</span>
                  </button>
                )}
              </div>
            </div>

            {showStepManual && (
              <div className="mb-4 rounded-lg border border-sky-500/25 bg-[#0B101B] p-3.5">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sky-400/30 bg-sky-500/15 text-sky-300">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <h3 className="text-xs font-bold tracking-wide text-sky-200">
                        {activeStepManual.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                        {activeStepManual.goal}
                      </p>
                    </div>
                    <ol className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                      {activeStepManual.steps.map((instruction, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono-tabular mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-sky-400/35 bg-sky-500/10 text-[10px] font-bold text-sky-300">
                            {idx + 1}
                          </span>
                          <span>{instruction}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-200">
                      <span className="font-bold">
                        {isPt ? 'Dica: ' : 'Tip: '}
                      </span>
                      {activeStepManual.tip}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {currentStep === 1 && renderFixtureSelector(false)}
            {currentStep === 2 && renderBrightnessAndColor(false)}
            {currentStep === 3 && renderPositionAndMotion(false)}
            {currentStep === 4 && renderOpticsAndEffects(false)}
            {currentStep === 5 && renderSaveSceneSection(true)}

            {/* Wizard Bottom Navigation Bar */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
              <button
                type="button"
                onClick={() => goToStep((Math.max(1, currentStep - 1) as WizardStepId))}
                disabled={currentStep === 1}
                className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                  currentStep === 1
                    ? 'cursor-not-allowed border-white/5 bg-[#0B101B] text-slate-600'
                    : 'border-white/15 bg-[#151D2E] text-slate-200 hover:border-white/30 hover:text-white'
                }`}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{isPt ? 'Passo Anterior' : 'Previous'}</span>
              </button>

              <span className="font-mono-tabular text-xs text-slate-400">
                {currentStep} / 5
              </span>

              {currentStep < 5 ? (
                <button
                  type="button"
                  onClick={() => goToStep(((currentStep + 1) as WizardStepId))}
                  className="flex min-h-[42px] items-center gap-2 rounded-lg bg-[#00B4FF] px-5 py-2 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(0,180,255,0.28)] transition-colors hover:bg-[#38C5FF]"
                >
                  <span>
                    {currentStep === 4
                      ? isPt
                        ? 'Próximo: Gravar Scene'
                        : 'Next: Save Scene'
                      : `${isPt ? 'Próximo' : 'Next'}: ${wizardSteps[currentStep].shortTitle}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveSceneClick}
                  disabled={banks.length === 0}
                  className="flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.3)] transition-colors hover:bg-emerald-400"
                >
                  <Layers className="h-4 w-4" />
                  <span>{isPt ? 'Gravar Scene Agora' : 'Save Scene Now'}</span>
                </button>
              )}
            </div>
          </section>
        </div>
      ) : (
        /* Classic All-in-One Grid View */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="rounded-xl border border-white/10 bg-[#101624] p-4 lg:col-span-4">
            <div className="mb-3 border-b border-white/8 pb-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white">
                  {isPt ? '1. Escolher Equipamentos' : '1. Choose Equipment'}
                </h2>
                <span className="font-mono-tabular text-xs text-sky-300">
                  {validSelectedIds.length}/{fixtures.length}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                {isPt
                  ? 'Toca nos equipamentos ou grupos que queres programar em conjunto.'
                  : 'Click the fixtures or groups you want to program together.'}
              </p>
            </div>
            {renderFixtureSelector(true)}
          </section>

          <div className="space-y-4 lg:col-span-8">
            <section className="rounded-xl border border-white/10 bg-[#101624] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-sky-400" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    {isPt ? '2. Brilho, Cores & Efeitos' : '2. Brightness, Colors & Effects'}
                  </h2>
                </div>
                <span className="font-mono-tabular text-xs text-slate-400">
                  {isPt
                    ? `A aplicar a ${selectedFixtures.length} equipamento(s)`
                    : `Applying to ${selectedFixtures.length} fixture(s)`}
                </span>
              </div>
              {renderBrightnessAndColor(true)}
            </section>

            <section className="rounded-xl border border-white/10 bg-[#101624] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                <div className="flex items-center gap-2">
                  <Crosshair className="h-4 w-4 text-amber-400" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    {isPt
                      ? '3. Pan, Tilt, Movimento & Ótica dos Robots'
                      : '3. Robot Pan, Tilt, Motion & Optics'}
                  </h2>
                </div>
              </div>
              {renderPositionAndMotion(true)}
            </section>

            <section className="rounded-xl border border-white/10 bg-[#101624] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderPlus className="h-4 w-4 text-emerald-400" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    {isPt ? '4. Guardar Programação' : '4. Save Your Program'}
                  </h2>
                </div>
              </div>
              {renderSaveSceneSection(false)}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
