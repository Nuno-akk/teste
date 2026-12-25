import {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Cpu,
  Layers,
  ListMusic,
  Loader2,
  Music2,
  Play,
  RefreshCw,
  Sparkles,
  Users,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import {Fixture, SceneBank, ShowPreset} from '../types/dmx';
import {getAiCandidateBases, postAiJson} from '../utils/aiApiClient';
import {
  generateOfflinePreset,
  type OfflineEnergyLevel,
} from '../utils/offlinePresetGenerator';
import {
  analyzeRigInventory,
  BAND_MEMBER_OPTIONS,
  type BandMemberRole,
  buildPerFixtureAssignmentsForScene,
  DEFAULT_BAND_ROLES,
  EVENT_TYPE_OPTIONS,
  formatRigInventoryPtEn,
  generateOfflineShowProgram,
  programSceneToShowPreset,
  type ShowProgramDraft,
  type ShowProgramEventType,
  type ShowProgramSceneDraft,
} from '../utils/showProgramGenerator';

export interface SaveShowProgramPayload {
  programName: string;
  targetBankId: string | 'new';
  createAutoChase: boolean;
  scenes: ShowProgramSceneDraft[];
}

interface AIPresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiBaseUrl: string;
  fixtures: Fixture[];
  currentBpm: number;
  banks: SceneBank[];
  activeBankId: string | null;
  onPreviewPreset: (preset: ShowPreset) => void;
  onSaveAndApplyPreset: (preset: ShowPreset) => void;
  onSaveAsSceneInBank: (preset: ShowPreset, bankId: string) => void;
  onSaveShowProgram?: (payload: SaveShowProgramPayload) => void;
}

type EnergyLevel = OfflineEnergyLevel;
type ModalMode = 'program' | 'single';

const QUICK_IDEAS: Record<
  'en' | 'pt-PT',
  Array<{label: string; prompt: string; energy: EnergyLevel}>
> = {
  en: [
    {
      label: 'Outdoor Band',
      prompt:
        'Outdoor live band stage in warm amber, crisp white front vocal fill, emerald accents, and gentle sweeping moving beams.',
      energy: 'medium',
    },
    {
      label: 'Techno Drop',
      prompt:
        'High-energy Berlin techno drop in electric cyan and deep magenta with fast X-cross moving beams and 3-facet prism.',
      energy: 'high',
    },
    {
      label: 'UV Neon Glow',
      prompt:
        'Underground UV blacklight party look with deep ultraviolet wash, neon violet accents, and slow hypnotic ballyhoo sweeps.',
      energy: 'medium',
    },
    {
      label: 'Sunset Warmth',
      prompt:
        'Golden hour romantic sunset wash in amber, warm coral, and soft rose with gentle slow figure-8 movement.',
      energy: 'calm',
    },
    {
      label: 'Festival Finale',
      prompt:
        'Massive mainstage festival finale in gold, crimson, and ice white with wide diamond beams, gobo spin, and fast dual chase.',
      energy: 'high',
    },
  ],
  'pt-PT': [
    {
      label: 'Banda Ar Livre',
      prompt:
        'Palco exterior de banda com banho âmbar quente, luz frontal limpa para as vozes, apontamentos esmeralda e beams suaves.',
      energy: 'medium',
    },
    {
      label: 'Drop Techno',
      prompt:
        'Drop techno energético em ciano elétrico e magenta intenso com beams rápidos em cruz X e prisma de 3 faces ativo.',
      energy: 'high',
    },
    {
      label: 'Festa UV Neon',
      prompt:
        'Ambiente underground com luz negra UV ativa, reflexos violeta neon e movimento ballyhoo hipnótico de intensidade média.',
      energy: 'medium',
    },
    {
      label: 'Pôr do Sol',
      prompt:
        'Ambiente acolhedor de pôr do sol em âmbar dourado, laranja quente e rosa suave com movimento lento em figura 8.',
      energy: 'calm',
    },
    {
      label: 'Final Festival',
      prompt:
        'Clímax de festival em dourado, vermelho fogo e branco frio com feixes amplos em diamante, rotação de gobo e sequência rápida.',
      energy: 'high',
    },
  ],
};

interface ApiProgramScene {
  name: string;
  focusLabel: string;
  rationale: string;
  focusRoles: BandMemberRole[];
  bpm: number;
  masterDimmer: number;
  fadePercent: number;
  washLevel: number;
  beamLevel: number;
  backBarLevel: number;
  blinderLevel: number;
  smokeLevel: number;
  spotlightBoost?: boolean;
  frontFillColor?: string;
  moveFx: ShowPreset['moveFx'];
  colorFx: ShowPreset['colorFx'];
  beamFx: ShowPreset['beamFx'];
}

export function AIPresetModal({
  isOpen,
  onClose,
  apiBaseUrl,
  fixtures,
  currentBpm,
  banks,
  activeBankId,
  onPreviewPreset,
  onSaveAndApplyPreset,
  onSaveAsSceneInBank,
  onSaveShowProgram,
}: AIPresetModalProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';

  const [mode, setMode] = useState<ModalMode>('program');
  const [prompt, setPrompt] = useState('');
  const [energy, setEnergy] = useState<EnergyLevel>('medium');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [variationCount, setVariationCount] = useState(0);
  const [preferOffline, setPreferOffline] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return (
      window.location.protocol === 'file:' ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    );
  });
  const [targetBankId, setTargetBankId] = useState<string>(
    () => activeBankId || banks[0]?.id || '',
  );

  // Single preset result
  const [generated, setGenerated] = useState<{
    preset: ShowPreset;
    rationale: string;
    source: 'cloud' | 'offline';
    fallbackNote?: string;
  } | null>(null);
  const [editableName, setEditableName] = useState('');

  // Full Show Program builder state
  const [eventType, setEventType] = useState<ShowProgramEventType>('outdoor_festival');
  const [bandRoles, setBandRoles] = useState<BandMemberRole[]>(DEFAULT_BAND_ROLES);
  const [programNotes, setProgramNotes] = useState('');
  const [programDraft, setProgramDraft] = useState<ShowProgramDraft | null>(null);
  const [programFallbackNote, setProgramFallbackNote] = useState<string | undefined>(
    undefined,
  );
  const [editableProgramName, setEditableProgramName] = useState('');
  const [selectedSceneIds, setSelectedSceneIds] = useState<Set<string>>(new Set());
  const [programBankDest, setProgramBankDest] = useState<'new' | string>('new');
  const [createAutoChase, setCreateAutoChase] = useState(true);
  const [previewingSceneId, setPreviewingSceneId] = useState<string | null>(null);

  const rigInventory = useMemo(() => analyzeRigInventory(fixtures), [fixtures]);
  const rigInventoryText = useMemo(
    () => formatRigInventoryPtEn(rigInventory, language),
    [rigInventory, language],
  );

  useEffect(() => {
    if (!isOpen) return;
    setTargetBankId((prev) => {
      if (activeBankId && banks.some((b) => b.id === activeBankId)) {
        return activeBankId;
      }
      if (!banks.some((b) => b.id === prev) && banks[0]) {
        return banks[0].id;
      }
      return prev;
    });
  }, [isOpen, activeBankId, banks]);

  if (!isOpen) return null;

  const isStandaloneFile =
    typeof window !== 'undefined' &&
    window.location.protocol === 'file:' &&
    getAiCandidateBases(apiBaseUrl).length === 0;
  const browserOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  const offlineOnlyEnvironment = isStandaloneFile || browserOffline;
  const usingOffline = preferOffline || offlineOnlyEnvironment;

  const quickIdeas = QUICK_IDEAS[language];

  const toggleBandRole = (role: BandMemberRole) => {
    setBandRoles((prev) => {
      if (prev.includes(role)) {
        if (prev.length <= 1) return prev;
        return prev.filter((r) => r !== role);
      }
      return [...prev, role];
    });
  };

  const applyProgramDraft = (draft: ShowProgramDraft, fallbackNote?: string) => {
    setProgramDraft(draft);
    setProgramFallbackNote(fallbackNote);
    setEditableProgramName(draft.programName);
    setSelectedSceneIds(new Set(draft.scenes.map((s) => s.id)));
    setPreviewingSceneId(null);
  };

  const handleGenerateProgram = async () => {
    setError(null);
    const activeRoles = bandRoles.length > 0 ? bandRoles : DEFAULT_BAND_ROLES;

    if (usingOffline) {
      const draft = generateOfflineShowProgram({
        fixtures,
        eventType,
        bandRoles: activeRoles,
        energy,
        currentBpm,
        language,
        notes: programNotes,
      });
      applyProgramDraft(draft);
      return;
    }

    setLoading(true);
    try {
      const result = await postAiJson<{
        programName?: string;
        summary?: string;
        scenes?: ApiProgramScene[];
      }>(
        '/api/ai/generate-show-program',
        {
          eventType,
          bandRoles: activeRoles,
          energy,
          language,
          currentBpm,
          notes: programNotes.trim(),
          fixtures: fixtures.map((f) => ({
            name: f.name,
            model: f.model,
            type: f.type,
            group: f.group,
            xPos: f.xPos,
            yPos: f.yPos,
            channelCount: f.channelCount,
            channelLabels: f.channelLabels,
          })),
        },
        apiBaseUrl,
      );

      if (result.ok && Array.isArray(result.data.scenes) && result.data.scenes.length > 0) {
        const stamp = Date.now();
        const mappedScenes: ShowProgramSceneDraft[] = result.data.scenes.map((s, idx) => {
          const focusRoles =
            Array.isArray(s.focusRoles) && s.focusRoles.length > 0
              ? s.focusRoles
              : activeRoles;
          const colors: [string, string, string] = [
            s.colorFx?.colors?.[0] || '#F59E0B',
            s.colorFx?.colors?.[1] || '#0EA5E9',
            s.colorFx?.colors?.[2] || '#FEF3C7',
          ];
          const assigned = buildPerFixtureAssignmentsForScene({
            fixtures,
            colors,
            focusRoles,
            eventType,
            uvMode: Boolean(s.beamFx?.uvMode),
            blinderLevel: s.blinderLevel ?? 0,
            beamLevel: s.beamLevel ?? 82,
            washLevel: s.washLevel ?? 90,
            backBarLevel: s.backBarLevel ?? 88,
            frontFillColor: s.frontFillColor || '#FEF3C7',
            spotlightBoost: Boolean(s.spotlightBoost),
          });
          return {
            id: `ai-prog-${stamp}-${idx}`,
            name: (s.name || `${idx + 1}. Cena`).slice(0, 32),
            focusLabel: s.focusLabel || '',
            rationale: s.rationale || '',
            focusRoles,
            bpm: s.bpm || currentBpm,
            masterDimmer: s.masterDimmer || 95,
            fadePercent: s.fadePercent ?? 45,
            colorTag: colors[0],
            moveFx: s.moveFx,
            colorFx: {
              ...s.colorFx,
              colors,
            },
            beamFx: s.beamFx,
            groupDimmers: {
              beam: Math.max(30, Math.min(100, s.beamLevel ?? 85)),
              wash: Math.max(40, Math.min(100, s.washLevel ?? 92)),
              fx: Math.max(0, Math.min(100, Math.max(s.backBarLevel ?? 85, s.blinderLevel ?? 0))),
              smoke: Math.max(0, Math.min(100, s.smokeLevel ?? 30)),
            },
            fixtureDimmers: assigned.fixtureDimmers,
            fixtureMutes: assigned.fixtureMutes,
            fixtureColors: assigned.fixtureColors,
            fixtureUvs: assigned.fixtureUvs,
            activeFixtureCount: assigned.activeFixtureCount,
          };
        });
        applyProgramDraft({
          programName:
            result.data.programName ||
            (isPt ? 'Ar Livre — Banda' : 'Outdoor Band Show'),
          summary: result.data.summary || '',
          eventType,
          bandRoles: activeRoles,
          scenes: mappedScenes,
          source: 'cloud',
        });
        return;
      }

      const fallbackNote = result.networkError
        ? t.aiPresetErrOffline
        : result.data.code === 'GEMINI_API_KEY_MISSING'
          ? t.aiPresetErrMissingKey
          : result.status === 429 || result.data.code === 'AI_RATE_LIMIT'
            ? t.aiPresetErrRateLimit
            : t.aiPresetErrGeneric;

      const offlineDraft = generateOfflineShowProgram({
        fixtures,
        eventType,
        bandRoles: activeRoles,
        energy,
        currentBpm,
        language,
        notes: programNotes,
      });
      applyProgramDraft(offlineDraft, fallbackNote);
    } finally {
      setLoading(false);
    }
  };

  const toggleSceneSelection = (sceneId: string) => {
    setSelectedSceneIds((prev) => {
      const next = new Set(prev);
      if (next.has(sceneId)) next.delete(sceneId);
      else next.add(sceneId);
      return next;
    });
  };

  const handlePreviewProgramScene = (scene: ShowProgramSceneDraft) => {
    setPreviewingSceneId(scene.id);
    onPreviewPreset(programSceneToShowPreset(scene));
  };

  const handleCommitShowProgram = () => {
    if (!programDraft || !onSaveShowProgram) return;
    const chosenScenes = programDraft.scenes.filter((s) => selectedSceneIds.has(s.id));
    if (chosenScenes.length === 0) return;
    const cleanName =
      editableProgramName.trim() ||
      programDraft.programName ||
      (isPt ? 'Ar Livre — Banda' : 'Outdoor Band Show');
    onSaveShowProgram({
      programName: cleanName.slice(0, 32),
      targetBankId: programBankDest,
      createAutoChase,
      scenes: chosenScenes,
    });
    onClose();
  };

  const runOfflineFallback = (
    cleanPrompt: string,
    targetEnergy: EnergyLevel,
    nextVariation: number,
    fallbackNote?: string,
  ) => {
    const offline = generateOfflinePreset({
      prompt: cleanPrompt,
      energy: targetEnergy,
      language,
      currentBpm,
      fixtures,
      variation: nextVariation,
    });
    setGenerated({
      preset: offline.preset,
      rationale: offline.rationale,
      source: 'offline',
      fallbackNote,
    });
    setEditableName(offline.preset.name);
  };

  const handleGenerate = async (
    overridePrompt?: string,
    overrideEnergy?: EnergyLevel,
  ) => {
    const cleanPrompt = (overridePrompt ?? prompt).trim();
    const targetEnergy = overrideEnergy ?? energy;
    if (!cleanPrompt) {
      setError(t.aiPresetErrMissingPrompt);
      return;
    }

    const nextVariation = generated ? variationCount + 1 : 0;
    setVariationCount(nextVariation);
    setError(null);

    if (usingOffline) {
      runOfflineFallback(cleanPrompt, targetEnergy, nextVariation);
      return;
    }

    setLoading(true);

    try {
      const result = await postAiJson<{
        preset?: ShowPreset;
        rationale?: string;
      }>(
        '/api/ai/generate-preset',
        {
          prompt: cleanPrompt,
          energy: targetEnergy,
          language,
          currentBpm,
          fixtures: fixtures.map((f) => ({
            name: f.name,
            type: f.type,
            group: f.group,
            channelCount: f.channelCount,
            channelLabels: f.channelLabels,
          })),
        },
        apiBaseUrl,
      );

      if (result.ok && result.data.preset) {
        setGenerated({
          preset: result.data.preset,
          rationale: result.data.rationale || '',
          source: 'cloud',
        });
        setEditableName(result.data.preset.name);
        return;
      }

      const fallbackNote = result.networkError
        ? t.aiPresetErrOffline
        : result.data.code === 'GEMINI_API_KEY_MISSING'
          ? t.aiPresetErrMissingKey
          : result.status === 429 || result.data.code === 'AI_RATE_LIMIT'
            ? t.aiPresetErrRateLimit
            : t.aiPresetErrGeneric;

      runOfflineFallback(cleanPrompt, targetEnergy, nextVariation, fallbackNote);
    } finally {
      setLoading(false);
    }
  };

  const buildFinalPreset = (): ShowPreset | null => {
    if (!generated) return null;
    const cleanName = editableName.trim() || generated.preset.name;
    return {
      ...generated.preset,
      name: cleanName.slice(0, 32),
    };
  };

  const handlePreview = () => {
    const finalPreset = buildFinalPreset();
    if (!finalPreset) return;
    onPreviewPreset(finalPreset);
  };

  const handleSaveAndApply = () => {
    const finalPreset = buildFinalPreset();
    if (!finalPreset) return;
    onSaveAndApplyPreset(finalPreset);
    onClose();
  };

  const handleSaveAsScene = () => {
    const finalPreset = buildFinalPreset();
    if (!finalPreset) return;
    const bankId = targetBankId || banks[0]?.id;
    if (!bankId) return;
    onSaveAsSceneInBank(finalPreset, bankId);
    onClose();
  };

  const previewPreset = generated?.preset;
  const selectedProgramCount = programDraft
    ? programDraft.scenes.filter((s) => selectedSceneIds.has(s.id)).length
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-preset-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-violet-500/30 bg-[#101624] p-4 shadow-2xl sm:p-5">
        {/* Header */}
        <div className="mb-3.5 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/15 text-violet-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="ai-preset-modal-title"
                className="font-display text-base font-semibold text-white"
              >
                {t.aiPresetModalTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {mode === 'program'
                  ? isPt
                    ? 'Cria um programa completo com várias cenas usando todas as tuas luzes, otimizado para a formação da banda e tipo de evento.'
                    : 'Build a complete multi-scene show program using every fixture, tailored to your band setup and venue.'
                  : t.aiPresetModalSubtitle}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="inline-block font-mono-tabular text-[11px] text-violet-300">
                  {rigInventoryText}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                    usingOffline
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-violet-500/35 bg-violet-500/12 text-violet-200'
                  }`}
                >
                  {usingOffline ? (
                    <>
                      <Cpu className="h-3 w-3" />
                      <span>{t.aiPresetOfflineBadge}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3" />
                      <span>{t.aiPresetCloudBadge}</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mb-3.5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#090D16] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('program');
              setError(null);
            }}
            className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
              mode === 'program'
                ? 'bg-violet-500 text-white shadow-sm'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <ListMusic className="h-4 w-4" />
            <span>{isPt ? 'Programa Completo (Show)' : 'Full Show Program'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('single');
              setError(null);
            }}
            className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
              mode === 'single'
                ? 'bg-violet-500 text-white shadow-sm'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Wand2 className="h-4 w-4" />
            <span>{isPt ? 'Preset / Cena Única' : 'Single Preset / Scene'}</span>
          </button>
        </div>

        {/* Offline / Local Rig Hint & Mode Switch */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-[11px] text-emerald-200">
          <span className="flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>{t.aiPresetOfflineReadyHint}</span>
          </span>
          <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium text-slate-200">
            <input
              type="checkbox"
              checked={usingOffline}
              disabled={offlineOnlyEnvironment}
              onChange={(e) => setPreferOffline(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-500"
            />
            <span>{t.aiPresetPreferOfflineLabel}</span>
          </label>
        </div>

        {/* ================== TAB 1: FULL SHOW PROGRAM ================== */}
        {mode === 'program' && (
          <div className="space-y-3.5">
            {/* Event Type */}
            <div>
              <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                <Music2 className="h-3.5 w-3.5 text-amber-300" />
                <span>{isPt ? 'Tipo de Evento' : 'Event Type'}</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_TYPE_OPTIONS.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    disabled={loading}
                    onClick={() => setEventType(ev.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      eventType === ev.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-[#0B101B] text-slate-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {isPt ? ev.labelPt : ev.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Band Formation Chips */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <Users className="h-3.5 w-3.5 text-sky-300" />
                  <span>
                    {isPt
                      ? 'Formação da Banda (posições em palco)'
                      : 'Band Lineup (stage positions)'}
                  </span>
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {bandRoles.length} {isPt ? 'selecionados' : 'selected'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BAND_MEMBER_OPTIONS.map((member) => {
                  const active = bandRoles.includes(member.id);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={loading}
                      onClick={() => toggleBandRole(member.id)}
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-sky-400 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-[#0B101B] text-slate-400 hover:border-white/25 hover:text-slate-200'
                      }`}
                    >
                      {active && <Check className="h-3 w-3 text-sky-300" />}
                      <span>{isPt ? member.labelPt : member.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Energy Selector */}
            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-slate-300">
                {t.aiPresetEnergyLabel}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'calm',
                      label: isPt ? 'Suave / Ambiente' : 'Calm / Ambient',
                    },
                    {
                      id: 'medium',
                      label: isPt ? 'Dinâmico / Completo' : 'Dynamic / Full Set',
                    },
                    {
                      id: 'high',
                      label: isPt ? 'Alta Energia / Festa' : 'High Energy / Party',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={loading}
                    onClick={() => setEnergy(opt.id)}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      energy === opt.id
                        ? 'border-violet-400 bg-violet-500/20 text-white'
                        : 'border-white/10 bg-[#0B101B] text-slate-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Extra Notes */}
            <div>
              <label
                htmlFor="ai-program-notes"
                className="mb-1.5 block text-[11px] font-medium text-slate-300"
              >
                {isPt
                  ? 'Notas do repertório / estilo (opcional)'
                  : 'Setlist / style notes (optional)'}
              </label>
              <input
                id="ai-program-notes"
                type="text"
                maxLength={240}
                value={programNotes}
                onChange={(e) => setProgramNotes(e.target.value)}
                placeholder={
                  isPt
                    ? 'ex.: música popular, bailes, rock, baladas, noite de verão ao ar livre...'
                    : 'e.g. folk dance, pop/rock, ballads, summer outdoor night...'
                }
                className="h-9 w-full rounded-xl border border-white/15 bg-[#090C12] px-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            {/* Generate Program Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-slate-400">
                {isPt
                  ? `Usa automaticamente todas as ${fixtures.length} luzes conforme a posição no palco.`
                  : `Uses all ${fixtures.length} fixtures based on their Stage positions.`}
              </span>
              <button
                type="button"
                onClick={() => void handleGenerateProgram()}
                disabled={loading}
                className="flex min-h-[40px] items-center gap-2 rounded-xl bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-400 disabled:cursor-wait disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {isPt ? 'A montar programa...' : 'Building program...'}
                    </span>
                  </>
                ) : programDraft ? (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    <span>{isPt ? 'Gerar Novamente' : 'Regenerate Program'}</span>
                  </>
                ) : (
                  <>
                    <ListMusic className="h-4 w-4" />
                    <span>
                      {isPt ? 'Gerar Programa Completo' : 'Generate Full Program'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Generated Multi-Scene Show Program Preview */}
            {programDraft && (
              <div className="mt-4 space-y-3 rounded-xl border border-violet-500/35 bg-[#090D16] p-3.5 sm:p-4">
                {programFallbackNote && (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                    {programFallbackNote}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex-1">
                    <label
                      htmlFor="ai-program-name"
                      className="mb-1 block text-[11px] font-medium text-slate-400"
                    >
                      {isPt ? 'Nome do Programa / Bank' : 'Program / Bank Name'}
                    </label>
                    <input
                      id="ai-program-name"
                      type="text"
                      maxLength={32}
                      value={editableProgramName}
                      onChange={(e) => setEditableProgramName(e.target.value)}
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#101624] px-3 text-sm font-semibold text-white focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <span className="rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-1 font-mono-tabular font-semibold text-emerald-300">
                      {selectedProgramCount}/{programDraft.scenes.length}{' '}
                      {isPt ? 'cenas' : 'scenes'}
                    </span>
                  </div>
                </div>

                {programDraft.summary && (
                  <p className="rounded-lg border border-white/8 bg-[#101624] px-3 py-2 text-[11px] leading-relaxed text-slate-300">
                    {programDraft.summary}
                  </p>
                )}

                {/* Scene Cards Grid */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {programDraft.scenes.map((scene) => {
                    const checked = selectedSceneIds.has(scene.id);
                    const isPreviewing = previewingSceneId === scene.id;
                    const optics = [
                      scene.beamFx.goboSpin ? 'Gobo' : null,
                      scene.beamFx.prism ? (isPt ? 'Prisma' : 'Prism') : null,
                      scene.beamFx.irisPulse ? 'Íris' : null,
                      scene.beamFx.uvMode ? 'UV' : null,
                    ].filter(Boolean);

                    return (
                      <div
                        key={scene.id}
                        className={`flex flex-col overflow-hidden rounded-xl border transition-colors ${
                          checked
                            ? isPreviewing
                              ? 'border-sky-400 bg-[#131C30]'
                              : 'border-white/12 bg-[#101624]'
                            : 'border-white/6 bg-[#0B101B] opacity-55'
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className="h-1.5 w-full"
                          style={{
                            background: `linear-gradient(90deg, ${scene.colorFx.colors[0]}, ${scene.colorFx.colors[1]}, ${scene.colorFx.colors[2]})`,
                          }}
                        />
                        <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <label className="flex cursor-pointer items-start gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSceneSelection(scene.id)}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-emerald-500"
                              />
                              <div>
                                <div className="text-xs font-semibold text-white">
                                  {scene.name}
                                </div>
                                {scene.focusLabel && (
                                  <div className="text-[10px] font-medium text-amber-300">
                                    {scene.focusLabel}
                                  </div>
                                )}
                              </div>
                            </label>
                            <button
                              type="button"
                              onClick={() => handlePreviewProgramScene(scene)}
                              className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
                                isPreviewing
                                  ? 'border-sky-400 bg-sky-500/25 text-white'
                                  : 'border-sky-500/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/25 hover:text-white'
                              }`}
                            >
                              <Play className="h-2.5 w-2.5" />
                              <span>{isPt ? 'Testar' : 'Test'}</span>
                            </button>
                          </div>

                          <p className="text-[11px] leading-snug text-slate-400">
                            {scene.rationale}
                          </p>

                          <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 font-mono-tabular text-[10px] text-slate-300">
                            <span>{scene.bpm} BPM</span>
                            <span>·</span>
                            <span>{t.movePatterns[scene.moveFx.pattern]}</span>
                            <span>·</span>
                            <span>
                              {scene.activeFixtureCount}/{fixtures.length}{' '}
                              {isPt ? 'luzes' : 'lights'}
                            </span>
                            {optics.length > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-violet-300">
                                  {optics.join(' + ')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Save Program Controls */}
                <div className="space-y-2.5 border-t border-white/10 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#101624] px-3 py-2">
                    <label
                      htmlFor="ai-program-bank-dest"
                      className="text-[11px] font-medium text-slate-300"
                    >
                      {isPt ? 'Destino no Bank' : 'Save Destination'}
                    </label>
                    <select
                      id="ai-program-bank-dest"
                      value={programBankDest}
                      onChange={(e) => setProgramBankDest(e.target.value)}
                      className="h-8 rounded-lg border border-white/15 bg-[#090D16] px-2.5 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
                    >
                      <option value="new">
                        {isPt
                          ? '+ Criar novo Bank dedicado'
                          : '+ Create new dedicated Bank'}
                      </option>
                      {banks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {isPt ? 'Adicionar a: ' : 'Append to: '}
                          {b.name} ({b.scenes.length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={createAutoChase}
                        onChange={(e) => setCreateAutoChase(e.target.checked)}
                        className="h-3.5 w-3.5 accent-violet-500"
                      />
                      <span>
                        {isPt
                          ? 'Criar também Chase automático para este programa'
                          : 'Also create an automatic Chase for this program'}
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={selectedProgramCount === 0 || !onSaveShowProgram}
                      onClick={handleCommitShowProgram}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Check className="h-4 w-4 stroke-[2.5]" />
                      <span>
                        {isPt
                          ? `Guardar Programa (${selectedProgramCount} cenas)`
                          : `Save Program (${selectedProgramCount} scenes)`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================== TAB 2: SINGLE PRESET / SCENE ================== */}
        {mode === 'single' && (
          <>
            {/* Prompt Form */}
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="ai-preset-prompt-input"
                  className="mb-1.5 block text-xs font-medium text-slate-200"
                >
                  {t.aiPresetPromptLabel}
                </label>
                <textarea
                  id="ai-preset-prompt-input"
                  rows={3}
                  maxLength={400}
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !loading) {
                      e.preventDefault();
                      void handleGenerate();
                    }
                  }}
                  placeholder={t.aiPresetPromptPlaceholder}
                  className="w-full rounded-xl border border-white/15 bg-[#090C12] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              {/* Quick Ideas */}
              <div>
                <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
                  {t.aiPresetQuickStylesLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickIdeas.map((idea) => (
                    <button
                      key={idea.label}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setPrompt(idea.prompt);
                        setEnergy(idea.energy);
                        if (error) setError(null);
                      }}
                      className="rounded-lg border border-white/10 bg-[#151D2E] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/45 hover:text-white disabled:opacity-50"
                    >
                      {idea.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Energy Selector */}
              <div>
                <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
                  {t.aiPresetEnergyLabel}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {id: 'calm', label: t.aiPresetEnergyCalm},
                      {id: 'medium', label: t.aiPresetEnergyMedium},
                      {id: 'high', label: t.aiPresetEnergyHigh},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={loading}
                      onClick={() => setEnergy(opt.id)}
                      className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        energy === opt.id
                          ? 'border-violet-400 bg-violet-500/20 text-white'
                          : 'border-white/10 bg-[#0B101B] text-slate-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}

              {/* Generate Action */}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={loading}
                  className="flex min-h-[40px] items-center gap-2 rounded-xl bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-400 disabled:cursor-wait disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t.aiPresetGeneratingBtn}</span>
                    </>
                  ) : generated ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      <span>{t.aiPresetRegenerateBtn}</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      <span>{t.aiPresetGenerateBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Generated Preset / Scene Result Card */}
            {previewPreset && generated && (
              <div className="mt-5 space-y-3 rounded-xl border border-violet-500/35 bg-[#090D16] p-4">
                <div
                  aria-hidden="true"
                  className="h-1.5 w-full rounded-sm"
                  style={{
                    background: `linear-gradient(90deg, ${previewPreset.colorFx.colors[0]}, ${previewPreset.colorFx.colors[1]}, ${previewPreset.colorFx.colors[2]})`,
                  }}
                />

                {generated.fallbackNote && (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                    {generated.fallbackNote}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="ai-preset-name-edit"
                    className="mb-1 block text-[11px] font-medium text-slate-400"
                  >
                    {t.aiPresetNameLabel}
                  </label>
                  <input
                    id="ai-preset-name-edit"
                    type="text"
                    maxLength={32}
                    value={editableName}
                    onChange={(e) => setEditableName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#101624] px-3 text-sm font-semibold text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>

                {generated.rationale && (
                  <div className="rounded-lg border border-white/8 bg-[#101624] px-3 py-2 text-xs text-slate-300">
                    <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                      {t.aiPresetNoteLabel}
                    </span>
                    {generated.rationale}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-white/8 bg-[#101624] p-2.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                      {t.aiPresetMoveLabel}
                    </span>
                    <div className="mt-1 font-medium text-white">
                      {t.movePatterns[previewPreset.moveFx.pattern]}
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400">
                      {previewPreset.bpm} BPM · SPD {previewPreset.moveFx.speed}% · SZ{' '}
                      {previewPreset.moveFx.size}%
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/8 bg-[#101624] p-2.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                      {t.aiPresetColorLabel}
                    </span>
                    <div className="mt-1 font-medium text-white">
                      {t.colorPatterns[previewPreset.colorFx.pattern]}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {previewPreset.colorFx.colors.map((hex, idx) => (
                        <span
                          key={`${hex}-${idx}`}
                          className="inline-flex h-4 w-6 rounded border border-white/20"
                          style={{backgroundColor: hex}}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/8 bg-[#101624] p-2.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                      {t.aiPresetBeamLabel}
                    </span>
                    <div className="mt-1 font-mono-tabular text-white">
                      Dimmer {previewPreset.masterDimmer}% · Zoom{' '}
                      {previewPreset.beamFx.beamSpread}%
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {[
                        previewPreset.beamFx.goboSpin ? t.goboSpin : null,
                        previewPreset.beamFx.prism ? t.prism3x : null,
                        previewPreset.beamFx.irisPulse ? t.irisPulse : null,
                        previewPreset.beamFx.uvMode ? t.uvLight : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Standard Wash / Beam'}
                    </div>
                  </div>
                </div>

                {/* Save & Test Controls: Preset AND/OR Bank Scene */}
                <div className="space-y-2.5 border-t border-white/10 pt-3">
                  {banks.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#101624] px-3 py-2">
                      <label
                        htmlFor="ai-preset-bank-target"
                        className="text-[11px] font-medium text-slate-300"
                      >
                        {t.aiPresetBankTargetLabel}
                      </label>
                      <select
                        id="ai-preset-bank-target"
                        value={targetBankId}
                        onChange={(e) => setTargetBankId(e.target.value)}
                        className="h-8 rounded-lg border border-white/15 bg-[#090D16] px-2.5 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
                      >
                        {banks.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.scenes.length})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handlePreview}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 hover:text-white"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{t.aiPresetPreviewLiveBtn}</span>
                    </button>

                    {banks.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSaveAsScene}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-violet-500/50 bg-violet-500/20 px-3.5 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/35 hover:text-white"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>{t.aiPresetSaveSceneBtn}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveAndApply}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      <Check className="h-4 w-4 stroke-[2.5]" />
                      <span>{t.aiPresetSaveApplyBtn}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
