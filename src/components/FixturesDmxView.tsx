import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileUp,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {DEFAULT_FIXTURES, resolveFixtureChannelRole} from '../engine/dmxEngine';
import {
  analyzeFixtureProfile,
  buildOflJsonFromFixture,
  ParsedFixtureProfile,
  parseCsvProfile,
  parseOflJsonProfile,
  parseSsl2Profile,
  SAMPLE_CSV_FIXTURE,
  SAMPLE_OFL_FIXTURE_JSON,
} from '../engine/fixtureImporter';
import {Fixture, FixtureGroup, FixtureType} from '../types/dmx';
import {FixtureThumbnail} from './FixtureThumbnail';
import {OnlineFixtureSearch} from './OnlineFixtureSearch';
import {RdmAutodiscoveryPanel} from './RdmAutodiscoveryPanel';
import {UsbDmxPanel} from './UsbDmxPanel';
import {ExternalLovableAppPage} from './ExternalLovableAppPage';
import {FixtureForgeStudio} from './FixtureForgeStudio';
import {UsbDmxController} from '../hooks/useUsbDmxOutput';
import {useLanguage} from '../i18n/LanguageContext';

export interface FixtureProbeRequest {
  dmxStart: number;
  channelCount: number;
  channelLabels?: string[];
  type: FixtureType;
}

interface FixturesDmxViewProps {
  fixtures: Fixture[];
  universeRef: React.MutableRefObject<Uint8Array>;
  onChangeFixtures: (next: Fixture[]) => void;
  usbDmx: UsbDmxController;
  probingFixture?: boolean;
  onProbeFixture?: (req: FixtureProbeRequest) => void;
  apiBaseUrl?: string;
}

const FIXTURE_TEMPLATES: Array<{
  id: string;
  type: FixtureType;
  manufacturer?: string;
  model: string;
  channelCount: number;
  group: FixtureGroup;
  channelLabels?: string[];
}> = [
  {id: 'probeam-230r', type: 'moving_head', model: 'ProBeam 230R', channelCount: 16, group: 'beam'},
  {id: 'quadpar-18x12', type: 'led_par', model: 'QuadPar 18x12W', channelCount: 7, group: 'wash'},
  {
    id: 'shehds-18x18-10ch',
    type: 'led_par',
    manufacturer: 'SHEHDS',
    model: '18x18W RGBWA+UV Flat Par (Mode D · d001)',
    channelCount: 10,
    group: 'wash',
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
  },
  {
    id: 'shehds-18x18-6ch',
    type: 'led_par',
    manufacturer: 'SHEHDS',
    model: '18x18W RGBWA+UV Flat Par (Mode A · A001)',
    channelCount: 6,
    group: 'wash',
    channelLabels: ['Red', 'Green', 'Blue', 'White', 'Amber', 'UV'],
  },
  {id: 'linearstrip-24', type: 'pixel_bar', model: 'LinearStrip 24', channelCount: 12, group: 'wash'},
  {id: 'dualcob-200w', type: 'blinder', model: 'DualCOB 200W', channelCount: 4, group: 'fx'},
  {
    id: 'lightmaxx-club-four-7ch',
    type: 'moving_head',
    manufacturer: 'lightmaXX',
    model: 'CLUB FOUR',
    channelCount: 7,
    group: 'fx',
    channelLabels: [
      'Mode select',
      'Pattern select',
      'X axis position',
      'Y axis position',
      'Scanning speed',
      'Dynamic patterns play speed',
      'Static pattern size',
    ],
  },
  {id: 'tourhaze-1500', type: 'fogger', model: 'TourHaze 1500', channelCount: 2, group: 'fx'},
];

const SHEHDS_MODE_A_LABELS = ['Red', 'Green', 'Blue', 'White', 'Amber', 'UV'];
const SHEHDS_MODE_D_LABELS = [
  'Dimmer',
  'Red',
  'Green',
  'Blue',
  'White',
  'Amber',
  'UV',
  'Strobe',
  'Color Macros',
  'Program Speed',
];

function isRgbwaUvParSwitchable(f: Fixture): boolean {
  if (f.type !== 'led_par') return false;
  if (f.channelCount !== 6 && f.channelCount !== 10) return false;
  const text = `${f.manufacturer || ''} ${f.model} ${f.name}`.toLowerCase();
  if (/\b(shehds|18x18|rgbwa)\b/i.test(text)) return true;
  if (Array.isArray(f.channelLabels) && f.channelLabels.length > 0) {
    const roles = f.channelLabels.slice(0, f.channelCount).map((lbl) => resolveFixtureChannelRole(lbl));
    return (
      roles.includes('red') &&
      roles.includes('green') &&
      roles.includes('blue') &&
      roles.includes('white') &&
      roles.includes('amber') &&
      roles.includes('uv')
    );
  }
  return false;
}

const TYPE_GROUP: Record<FixtureType, FixtureGroup> = {
  moving_head: 'beam',
  led_par: 'wash',
  pixel_bar: 'wash',
  blinder: 'fx',
  fogger: 'fx',
};

export function FixturesDmxView({
  fixtures,
  universeRef,
  onChangeFixtures,
  usbDmx,
  probingFixture = false,
  onProbeFixture,
  apiBaseUrl = '',
}: FixturesDmxViewProps) {
  const {t, language} = useLanguage();
  const [universeSnapshot, setUniverseSnapshot] = useState<number[]>(() =>
    Array.from(universeRef.current),
  );
  const [hoveredCh, setHoveredCh] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | FixtureGroup>('all');
  const [newTemplateId, setNewTemplateId] = useState<string>(FIXTURE_TEMPLATES[0].id);
  const [newName, setNewName] = useState('');
  const [expandedFixtureId, setExpandedFixtureId] = useState<string | null>(null);

  // Fixture Importer state (OFL JSON, CSV, SSL2)
  const [importedProfile, setImportedProfile] = useState<ParsedFixtureProfile | null>(null);
  const [selectedModeIdx, setSelectedModeIdx] = useState(0);
  const [importTypeOverride, setImportTypeOverride] = useState<FixtureType>('moving_head');
  const [importChannelOverride, setImportChannelOverride] = useState(16);
  const [importQty, setImportQty] = useState(1);
  const [importStartAddress, setImportStartAddress] = useState(1);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [profileSourceTab, setProfileSourceTab] = useState<'online' | 'upload'>('online');
  const [fixturesSubPage, setFixturesSubPage] = useState<'patch' | 'forge' | 'external'>('patch');
  const [patchFeedback, setPatchFeedback] = useState<{level: 'ok' | 'error'; text: string} | null>(
    null,
  );
  const [dmxMatrixCollapsed, setDmxMatrixCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('lightviana_dmx_matrix_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleDmxMatrixCollapsed = () => {
    setDmxMatrixCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('lightviana_dmx_matrix_collapsed_v1', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Poll DMX universe at ~15fps only while the matrix is expanded
  useEffect(() => {
    if (dmxMatrixCollapsed) return;
    setUniverseSnapshot(Array.from(universeRef.current));
    const id = window.setInterval(() => {
      setUniverseSnapshot(Array.from(universeRef.current));
    }, 66);
    return () => window.clearInterval(id);
  }, [universeRef, dmxMatrixCollapsed]);

  const channelOwnerMap = useMemo(() => {
    const map = new Map<number, Fixture>();
    fixtures.forEach((f) => {
      for (let c = f.dmxStart; c < f.dmxStart + f.channelCount && c <= 512; c += 1) {
        map.set(c, f);
      }
    });
    return map;
  }, [fixtures]);

  const nextFreeAddress = useMemo(() => {
    let maxEnd = 1;
    fixtures.forEach((f) => {
      maxEnd = Math.max(maxEnd, f.dmxStart + f.channelCount);
    });
    return Math.min(512, maxEnd);
  }, [fixtures]);

  const filteredFixtures = useMemo(() => {
    return fixtures.filter((f) => {
      if (groupFilter !== 'all' && f.group !== groupFilter) return false;
      if (
        search.trim() &&
        !f.name.toLowerCase().includes(search.toLowerCase()) &&
        !f.model.toLowerCase().includes(search.toLowerCase()) &&
        !(f.manufacturer || '').toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [fixtures, groupFilter, search]);

  const handleAddFixture = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl =
      FIXTURE_TEMPLATES.find((item) => item.id === newTemplateId) ?? FIXTURE_TEMPLATES[0];
    if (nextFreeAddress + tpl.channelCount - 1 > 512) return;

    const sameTypeCount = fixtures.filter((f) => f.type === tpl.type).length + 1;
    const xPos = Number((0.15 + ((fixtures.length * 0.17) % 0.7)).toFixed(2));
    const yPos = tpl.type === 'pixel_bar' || tpl.type === 'fogger' ? 0.8 : 0.14;
    const defaultPrefix = tpl.manufacturer
      ? `${tpl.manufacturer} ${tpl.model.split(' ')[0]}`
      : t.fixtureTypeLabels[tpl.type];

    const created: Fixture = {
      id: `fix-${Date.now()}`,
      name: newName.trim() || `${defaultPrefix} #${sameTypeCount}`,
      model: tpl.model,
      manufacturer: tpl.manufacturer,
      type: tpl.type,
      group: tpl.group,
      dmxStart: nextFreeAddress,
      channelCount: tpl.channelCount,
      channelLabels: tpl.channelLabels ? [...tpl.channelLabels] : undefined,
      xPos,
      yPos,
      panInvert: false,
      tiltInvert: false,
    };
    onChangeFixtures([...fixtures, created]);
    setNewName('');
  };

  const processImportedFile = async (file: File) => {
    setImportError(null);
    setImportNotice(null);
    const lower = file.name.toLowerCase();

    try {
      let parsed: ParsedFixtureProfile;
      if (lower.endsWith('.json')) {
        const text = await file.text();
        parsed = parseOflJsonProfile(text, file.name);
      } else if (lower.endsWith('.csv')) {
        const text = await file.text();
        parsed = parseCsvProfile(text, file.name);
      } else if (lower.endsWith('.ssl2') || lower.endsWith('.ssl')) {
        const buf = await file.arrayBuffer();
        parsed = parseSsl2Profile(buf, file.name);
      } else {
        throw new Error(t.importUnsupportedErr);
      }

      setImportedProfile(parsed);
      setSelectedModeIdx(0);
      setImportTypeOverride(parsed.type);
      setImportChannelOverride(parsed.modes[0]?.channelCount ?? 7);
      setImportQty(1);
      setImportStartAddress(nextFreeAddress);
    } catch (err) {
      setImportedProfile(null);
      setImportError(
        err instanceof Error ? err.message : t.importReadErr,
      );
    }
  };

  const activeImportedMode = importedProfile?.modes[selectedModeIdx] ?? importedProfile?.modes[0];

  const detectionReport = useMemo(() => {
    if (!importedProfile) return null;
    return analyzeFixtureProfile({
      profile: importedProfile,
      selectedType: importTypeOverride,
      channelLabels: activeImportedMode?.channelLabels ?? [],
      channelCount: importChannelOverride,
      startAddress: importStartAddress,
      quantity: importQty,
      existingFixtures: fixtures,
      usbConnected: usbDmx.status === 'streaming',
      lang: language,
    });
  }, [
    importedProfile,
    importTypeOverride,
    activeImportedMode,
    importChannelOverride,
    importStartAddress,
    importQty,
    fixtures,
    usbDmx.status,
    language,
  ]);

  const handlePatchImported = () => {
    if (!importedProfile) return;
    const mode = importedProfile.modes[selectedModeIdx] ?? importedProfile.modes[0];
    const chCount = Math.max(1, Math.min(64, importChannelOverride));
    const qty = Math.max(1, Math.min(8, importQty));
    const startAddr = Math.max(1, Math.min(512, importStartAddress));

    if (startAddr + chCount * qty - 1 > 512) {
      setImportError(t.importInsufficientChErr(chCount * qty, startAddr));
      return;
    }

    if (detectionReport && detectionReport.conflicts.length > 0) {
      setImportError(
        detectionReport.checks.find((c) => c.id === 'universe')?.detail ??
          t.importInsufficientChErr(chCount * qty, startAddr),
      );
      return;
    }

    const added: Fixture[] = [];
    let cursorAddr = startAddr;
    for (let i = 0; i < qty; i += 1) {
      const idxTotal = fixtures.length + i;
      const xPos = Number((0.14 + ((idxTotal * 0.16) % 0.74)).toFixed(2));
      const yPos =
        importTypeOverride === 'pixel_bar' || importTypeOverride === 'fogger' ? 0.8 : 0.14;
      const suffix = qty > 1 ? ` #${i + 1}` : '';

      added.push({
        id: `imp-${Date.now()}-${i}`,
        name: `${importedProfile.name}${suffix}`,
        model: importedProfile.model,
        manufacturer: importedProfile.manufacturer,
        type: importTypeOverride,
        group: TYPE_GROUP[importTypeOverride],
        dmxStart: cursorAddr,
        channelCount: chCount,
        channelLabels: mode?.channelLabels.slice(0, chCount),
        xPos,
        yPos,
        panInvert: false,
        tiltInvert: false,
      });
      cursorAddr += chCount;
    }

    onChangeFixtures([...fixtures, ...added]);
    setImportNotice(
      t.importPatchedNotice(
        qty,
        importedProfile.name,
        chCount,
        String(startAddr).padStart(3, '0'),
      ),
    );
    setImportedProfile(null);
  };

  const downloadSample = (content: string, fileName: string, mime: string) => {
    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSwitchLedParMode = (f: Fixture, targetMode: 'A' | 'D') => {
    const nextCh = targetMode === 'A' ? 6 : 10;
    const nextLabels = targetMode === 'A' ? [...SHEHDS_MODE_A_LABELS] : [...SHEHDS_MODE_D_LABELS];
    const nextStart = Math.max(1, Math.min(512 - nextCh + 1, f.dmxStart));
    const nextEnd = nextStart + nextCh - 1;

    const conflicting = fixtures.find((other) => {
      if (other.id === f.id) return false;
      const otherEnd = other.dmxStart + other.channelCount - 1;
      return nextStart <= otherEnd && nextEnd >= other.dmxStart;
    });

    if (conflicting) {
      setPatchFeedback({
        level: 'error',
        text: t.modeSwitchOverlapErr(conflicting.name, nextStart, nextEnd),
      });
      return;
    }

    onChangeFixtures(
      fixtures.map((item) =>
        item.id === f.id
          ? {
              ...item,
              dmxStart: nextStart,
              channelCount: nextCh,
              channelLabels: nextLabels,
            }
          : item,
      ),
    );
    const modeLabel = targetMode === 'A' ? 'Modo A · A001 (6CH)' : 'Modo D · d001 (10CH)';
    setPatchFeedback({
      level: 'ok',
      text: t.modeSwitchedNotice(
        f.name,
        modeLabel,
        String(nextStart).padStart(3, '0'),
        String(nextEnd).padStart(3, '0'),
      ),
    });
  };

  const hoveredOwner = hoveredCh ? channelOwnerMap.get(hoveredCh) : undefined;
  const hoveredVal = hoveredCh ? universeSnapshot[hoveredCh - 1] ?? 0 : 0;

  return (
    <div className="space-y-3">
      {/* Sub-page Switcher: Fixtures & DMX Patch vs FixtureForge Studio vs Lovable Web App */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0F1522] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0B101B] p-1">
          <button
            type="button"
            onClick={() => setFixturesSubPage('patch')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              fixturesSubPage === 'patch'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>{t.fixturesSubTabPatch}</span>
          </button>

          <button
            type="button"
            onClick={() => setFixturesSubPage('forge')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              fixturesSubPage === 'forge'
                ? 'bg-teal-400 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{t.fixturesSubTabForge}</span>
          </button>

          <button
            type="button"
            onClick={() => setFixturesSubPage('external')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              fixturesSubPage === 'external'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span>{t.fixturesSubTabExternalApp}</span>
          </button>
        </div>
      </div>

      {fixturesSubPage === 'forge' ? (
        <FixtureForgeStudio
          nextFreeAddress={nextFreeAddress}
          onPatchFixture={(created) => onChangeFixtures([...fixtures, created])}
          apiBaseUrl={apiBaseUrl}
        />
      ) : fixturesSubPage === 'external' ? (
        <ExternalLovableAppPage />
      ) : (
        <>
      {/* Live 512 DMX Universe Matrix */}
      <section className="rounded-xl border border-white/10 bg-[#0F1522] p-3.5">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${
            dmxMatrixCollapsed ? '' : 'mb-3'
          }`}
        >
          <button
            type="button"
            onClick={toggleDmxMatrixCollapsed}
            aria-expanded={!dmxMatrixCollapsed}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0B101B] text-slate-300 transition-colors hover:border-sky-500/50 hover:text-white">
              {dmxMatrixCollapsed ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronUp className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {t.dmxMatrixTitle}
              </h2>
              {!dmxMatrixCollapsed && (
                <p className="text-xs text-slate-400">
                  {t.dmxMatrixSubtitle}
                </p>
              )}
            </div>
          </button>

          <div className="flex items-center gap-2.5">
            {!dmxMatrixCollapsed && (
              <div className="text-xs text-slate-300 font-mono-tabular">
                {hoveredCh ? (
                  <span>
                    CH {String(hoveredCh).padStart(3, '0')} ·{' '}
                    {hoveredOwner ? hoveredOwner.name : t.dmxFreeChannel} · {hoveredVal} (
                    {Math.round((hoveredVal / 255) * 100)}%)
                  </span>
                ) : (
                  <span className="text-slate-400">
                    {t.dmxHoverHint}
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={toggleDmxMatrixCollapsed}
              aria-expanded={!dmxMatrixCollapsed}
              className="flex min-h-[30px] items-center gap-1 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-500/45 hover:text-white whitespace-nowrap"
            >
              {dmxMatrixCollapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>{language === 'pt-PT' ? 'Expandir' : 'Expand'}</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>{language === 'pt-PT' ? 'Minimizar' : 'Minimize'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {!dmxMatrixCollapsed && (
          <div className="grid grid-cols-16 gap-1 sm:grid-cols-32">
            {universeSnapshot.map((val, idx) => {
              const ch = idx + 1;
              const isPatched = channelOwnerMap.has(ch);
              const pct = val / 255;
              return (
                <button
                  key={ch}
                  type="button"
                  onMouseEnter={() => setHoveredCh(ch)}
                  onFocus={() => setHoveredCh(ch)}
                  aria-label={`CH ${ch}: ${val}`}
                  className={`h-4 rounded-[2px] border transition-colors ${
                    hoveredCh === ch
                      ? 'border-white'
                      : isPatched
                        ? 'border-sky-500/35'
                        : 'border-white/5'
                  }`}
                  style={{
                    backgroundColor:
                      val > 0
                        ? `rgba(14, 165, 233, ${0.18 + pct * 0.82})`
                        : isPatched
                          ? '#172033'
                          : '#0B101B',
                  }}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Direct USB-DMX Hardware Output + RDM Autodiscovery side-by-side on laptops */}
      <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-2">
        <UsbDmxPanel usbDmx={usbDmx} variant="compact" />
        <RdmAutodiscoveryPanel
          fixtures={fixtures}
          onAddFixtures={(added) => onChangeFixtures([...fixtures, ...added])}
        />
      </div>

      {/* Fixture Patch & Add / Import Forms */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Patch Table */}
        <section className="rounded-xl border border-white/10 bg-[#0F1522] p-3.5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                {t.patchedFixturesTitle}
              </h2>
              <span className="text-xs text-slate-400 font-mono-tabular">
                · {fixtures.length} {t.totalLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchFixturesPlaceholder}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B101B] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-[#0B101B] p-1">
                {(
                  [
                    {id: 'all', label: t.filterAll},
                    {id: 'beam', label: t.filterBeams},
                    {id: 'wash', label: t.filterWash},
                    {id: 'fx', label: t.filterFx},
                  ] as const
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setGroupFilter(grp.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      groupFilter === grp.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setPatchFeedback(null);
                  onChangeFixtures(DEFAULT_FIXTURES);
                }}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#151D2E] px-3 text-xs font-medium text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.resetRigBtn}</span>
              </button>
            </div>
          </div>

          {patchFeedback && (
            <div
              className={`mb-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                patchFeedback.level === 'error'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              <span>{patchFeedback.text}</span>
              <button
                type="button"
                onClick={() => setPatchFeedback(null)}
                aria-label={t.discardProfileAria}
                className="rounded p-0.5 opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {filteredFixtures.length === 0 ? (
            <div className="rounded-lg border border-white/8 bg-[#0B101B] py-10 text-center">
              <p className="text-sm text-slate-300">
                {t.noFixtureMatch}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setGroupFilter('all');
                }}
                className="mt-2 text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                {t.clearFiltersBtn}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="w-9 py-2.5 pr-2 text-center font-medium">#</th>
                    <th className="py-2.5 pr-3 font-medium">{t.colFixture}</th>
                    <th className="py-2.5 px-3 font-medium">{t.colDmxAddr}</th>
                    <th className="py-2.5 px-3 font-medium">{t.colChannels}</th>
                    <th className="py-2.5 px-3 font-medium">{t.colInvert}</th>
                    <th className="py-2.5 pl-3 text-right font-medium">{t.colAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {filteredFixtures.map((f, rowIdx) => {
                    const isExpanded = expandedFixtureId === f.id;
                    const patchNum = fixtures.findIndex((item) => item.id === f.id) + 1 || rowIdx + 1;
                    return (
                      <tr key={f.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-2 text-center font-mono-tabular text-[11px] font-semibold text-slate-400">
                          {String(patchNum).padStart(2, '0')}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <FixtureThumbnail fixture={f} size="sm" />
                            <div className="min-w-0">
                              <div className="font-medium text-white">{f.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {f.manufacturer ? `${f.manufacturer} · ` : ''}
                                {f.model} · {f.group}
                            {f.rdmUid ? (
                              <span className="font-mono-tabular text-sky-400">
                                {' '}
                                · RDM {f.rdmUid}
                              </span>
                            ) : null}
                          </div>
                          {f.channelLabels && f.channelLabels.length > 0 && (
                            <div className="mt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedFixtureId(isExpanded ? null : f.id)
                                }
                                className="text-[11px] font-medium text-sky-400 hover:text-sky-300"
                              >
                                {isExpanded ? t.hideChannelMap : t.showChannelMap}
                              </button>
                              {isExpanded && (
                                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300 font-mono-tabular">
                                  {f.channelLabels.map((lbl, cIdx) => (
                                    <span key={cIdx}>
                                      CH{cIdx + 1}: {lbl}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={1}
                            max={512 - f.channelCount + 1}
                            value={f.dmxStart}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(512 - f.channelCount + 1, Number(e.target.value) || 1),
                              );
                              onChangeFixtures(
                                fixtures.map((item) =>
                                  item.id === f.id ? {...item, dmxStart: val} : item,
                                ),
                              );
                            }}
                            aria-label={`${t.colDmxAddr} ${f.name}`}
                            className="font-mono-tabular h-8 w-16 rounded border border-white/10 bg-[#0B101B] px-2 text-xs text-sky-300 focus:border-sky-500 focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-300">
                          <div>
                            {f.channelCount}ch ({String(f.dmxStart).padStart(3, '0')}–
                            {String(f.dmxStart + f.channelCount - 1).padStart(3, '0')})
                          </div>
                          {isRgbwaUvParSwitchable(f) && (
                            <div className="mt-1 inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0B101B] p-0.5">
                              <button
                                type="button"
                                onClick={() => handleSwitchLedParMode(f, 'A')}
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                  f.channelCount === 6
                                    ? 'bg-sky-500 text-slate-950'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                A001 · 6CH
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSwitchLedParMode(f, 'D')}
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                  f.channelCount === 10
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                d001 · 10CH
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {f.type === 'moving_head' ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onChangeFixtures(
                                    fixtures.map((item) =>
                                      item.id === f.id
                                        ? {...item, panInvert: !item.panInvert}
                                        : item,
                                    ),
                                  )
                                }
                                className={`rounded border px-2 py-1 text-[11px] font-medium ${
                                  f.panInvert
                                    ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                                    : 'border-white/10 text-slate-400 hover:text-white'
                                }`}
                              >
                                Pan
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onChangeFixtures(
                                    fixtures.map((item) =>
                                      item.id === f.id
                                        ? {...item, tiltInvert: !item.tiltInvert}
                                        : item,
                                    ),
                                  )
                                }
                                className={`rounded border px-2 py-1 text-[11px] font-medium ${
                                  f.tiltInvert
                                    ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                                    : 'border-white/10 text-slate-400 hover:text-white'
                                }`}
                              >
                                Tilt
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const {fileName, json} = buildOflJsonFromFixture(f, language);
                                downloadSample(json, fileName, 'application/json');
                                setImportError(null);
                                setImportNotice(t.fixtureDownloadedNotice(f.name, fileName));
                              }}
                              title={t.downloadFixtureTitle}
                              aria-label={t.downloadFixtureAria(f.name)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-white/10 bg-[#0B101B] px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-500/45 hover:text-sky-300 whitespace-nowrap shrink-0"
                            >
                              <Download className="h-3.5 w-3.5 shrink-0" />
                              <span>{t.downloadFixtureBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChangeFixtures(fixtures.filter((item) => item.id !== f.id))
                              }
                              aria-label={`Remover ${f.name}`}
                              className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Column: Online Search / Import Profile + Quick Add Fixture */}
        <div className="space-y-3 lg:col-span-4">
          {/* Online Search & File Import Card */}
          <section className="rounded-xl border border-white/10 bg-[#0F1522] p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                {t.fixtureLibraryTitle}
              </h2>
              <div className="flex items-center gap-1 rounded-lg bg-[#0B101B] p-1">
                <button
                  type="button"
                  onClick={() => setProfileSourceTab('online')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    profileSourceTab === 'online'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.onlineSearchTab}
                </button>
                <button
                  type="button"
                  onClick={() => setProfileSourceTab('upload')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    profileSourceTab === 'upload'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.uploadFileTab}
                </button>
              </div>
            </div>

            {profileSourceTab === 'online' ? (
              <OnlineFixtureSearch
                onSelectProfile={(parsed) => {
                  setImportError(null);
                  setImportNotice(null);
                  setImportedProfile(parsed);
                  setSelectedModeIdx(0);
                  setImportTypeOverride(parsed.type);
                  setImportChannelOverride(parsed.modes[0]?.channelCount ?? 7);
                  setImportQty(1);
                  setImportStartAddress(nextFreeAddress);
                }}
              />
            ) : (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void processImportedFile(file);
                  }}
                  className={`rounded-lg border border-dashed p-4 text-center transition-colors ${
                    isDraggingFile
                      ? 'border-sky-400 bg-sky-500/10'
                      : 'border-white/15 bg-[#0B101B]'
                  }`}
                >
                  <FileUp className="mx-auto h-5 w-5 text-sky-400" />
                  <p className="mt-1.5 text-xs text-slate-300">
                    {t.dropProfileHint}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2.5 min-h-[36px] rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-white hover:border-sky-500/50"
                  >
                    {t.selectProfileFileBtn}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.csv,.ssl,.ssl2"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void processImportedFile(file);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>{t.samplesLabel}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadSample(
                          SAMPLE_OFL_FIXTURE_JSON,
                          'chauvet-intimidator-spot-255.json',
                          'application/json',
                        )
                      }
                      className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                    >
                      <Download className="h-3 w-3" />
                      <span>OFL .json</span>
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadSample(SAMPLE_CSV_FIXTURE, 'par-7ch-dmx.csv', 'text/csv')
                      }
                      className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300"
                    >
                      <Download className="h-3 w-3" />
                      <span>DMX .csv</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {importError && (
              <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {importError}
              </p>
            )}

            {importNotice && (
              <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {importNotice}
              </p>
            )}

            {importedProfile && detectionReport && (
              <div className="mt-3 space-y-3 rounded-lg border border-white/12 bg-[#151D2E] p-3">
                {/* Header: Detected Equipment Identity + Readiness Verdict */}
                <div className="flex items-start justify-between gap-2.5 border-b border-white/8 pb-2.5">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <FixtureThumbnail
                      type={importTypeOverride}
                      model={importedProfile.model}
                      name={importedProfile.name}
                      color={
                        detectionReport.overallStatus === 'error'
                          ? '#F43F5E'
                          : detectionReport.overallStatus === 'warning'
                            ? '#F59E0B'
                            : '#38BDF8'
                      }
                      active
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">
                        {importedProfile.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {importedProfile.manufacturer} · {importedProfile.sourceFormat.toUpperCase()}
                      </div>
                      <div
                        className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium ${
                          detectionReport.overallStatus === 'ok'
                            ? 'text-emerald-300'
                            : detectionReport.overallStatus === 'warning'
                              ? 'text-amber-300'
                              : 'text-rose-300'
                        }`}
                      >
                        {detectionReport.overallStatus === 'ok' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : detectionReport.overallStatus === 'warning' ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>
                          {detectionReport.overallStatus === 'ok'
                            ? t.detectStatusOk
                            : detectionReport.overallStatus === 'warning'
                              ? t.detectStatusWarn
                              : t.detectStatusErr}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setImportedProfile(null)}
                    aria-label={t.discardProfileAria}
                    className="shrink-0 rounded p-1 text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Detected Capabilities Summary */}
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {t.detectSectionTitle}
                  </div>
                  <div className="text-[11px] text-slate-200">
                    <span>{detectionReport.detectedCategoryLabel}</span>
                    <span className="text-slate-500"> · </span>
                    <span className="font-mono-tabular text-sky-300">
                      {detectionReport.colorSystemLabel}
                    </span>
                    <span className="text-slate-500"> · </span>
                    <span className="font-mono-tabular text-slate-300">
                      {t.detectChannelsRecognized(
                        detectionReport.mappedCount,
                        detectionReport.channels.length,
                      )}
                    </span>
                  </div>
                </div>

                {/* Diagnostic Verification Checks */}
                <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-[#0B101B] px-2.5">
                  {detectionReport.checks.map((chk) => (
                    <div key={chk.id} className="flex items-start gap-2 py-2">
                      {chk.level === 'ok' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : chk.level === 'warning' ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-slate-100">
                          {chk.title}
                        </div>
                        <div className="text-[10px] leading-relaxed text-slate-400">
                          {chk.detail}
                        </div>
                        {chk.id === 'universe' &&
                          (detectionReport.conflicts.length > 0 ||
                            detectionReport.outOfUniverseBounds) && (
                            <button
                              type="button"
                              onClick={() => {
                                setImportError(null);
                                setImportStartAddress(nextFreeAddress);
                              }}
                              className="mt-1 inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-sky-500/20 whitespace-nowrap shrink-0"
                            >
                              {t.detectUseFreeAddrBtn} (CH{' '}
                              {String(nextFreeAddress).padStart(3, '0')})
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                </div>

                {importedProfile.note && (
                  <p className="text-[11px] leading-relaxed text-amber-200/90">
                    {importedProfile.note}
                  </p>
                )}

                {/* DMX Mode selector */}
                {importedProfile.modes.length > 1 && (
                  <div>
                    <label
                      htmlFor="import-mode"
                      className="mb-1 block text-[11px] font-medium text-slate-300"
                    >
                      {t.dmxModeLabel}
                    </label>
                    <select
                      id="import-mode"
                      value={selectedModeIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setSelectedModeIdx(idx);
                        setImportChannelOverride(
                          importedProfile.modes[idx]?.channelCount ?? 7,
                        );
                      }}
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    >
                      {importedProfile.modes.map((m, idx) => (
                        <option key={idx} value={idx}>
                          {m.modeName} ({m.channelCount}ch)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Configuration Grid */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label
                      htmlFor="import-type"
                      className="mb-1 block text-[11px] font-medium text-slate-300"
                    >
                      {t.stageBehaviorLabel}
                    </label>
                    <select
                      id="import-type"
                      value={importTypeOverride}
                      onChange={(e) => setImportTypeOverride(e.target.value as FixtureType)}
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    >
                      {(Object.keys(t.fixtureTypeLabels) as FixtureType[]).map((ft) => (
                        <option key={ft} value={ft}>
                          {t.fixtureTypeLabels[ft]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="import-qty"
                      className="mb-1 block text-[11px] font-medium text-slate-300"
                    >
                      {t.qtyLabel}
                    </label>
                    <input
                      id="import-qty"
                      type="number"
                      min={1}
                      max={8}
                      value={importQty}
                      onChange={(e) =>
                        setImportQty(Math.max(1, Math.min(8, Number(e.target.value) || 1)))
                      }
                      className="font-mono-tabular h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="import-channels"
                      className="mb-1 block text-[11px] font-medium text-slate-300"
                    >
                      {t.channelCountLabel}
                    </label>
                    <input
                      id="import-channels"
                      type="number"
                      min={1}
                      max={64}
                      value={importChannelOverride}
                      onChange={(e) =>
                        setImportChannelOverride(
                          Math.max(1, Math.min(64, Number(e.target.value) || 1)),
                        )
                      }
                      className="font-mono-tabular h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-sky-300 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="import-start-addr"
                      className="mb-1 block text-[11px] font-medium text-slate-300"
                    >
                      {t.detectStartAddrLabel}
                    </label>
                    <input
                      id="import-start-addr"
                      type="number"
                      min={1}
                      max={512}
                      value={importStartAddress}
                      onChange={(e) => {
                        setImportError(null);
                        setImportStartAddress(
                          Math.max(1, Math.min(512, Number(e.target.value) || 1)),
                        );
                      }}
                      className={`font-mono-tabular h-9 w-full rounded-lg border bg-[#0B101B] px-2.5 text-xs focus:outline-none ${
                        detectionReport.conflicts.length > 0 ||
                        detectionReport.outOfUniverseBounds
                          ? 'border-rose-500/60 text-rose-300 focus:border-rose-400'
                          : 'border-white/10 text-sky-300 focus:border-sky-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Detected Channel Role Map */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>{t.detectChannelMapTitle}</span>
                    <span className="font-mono-tabular">
                      CH {String(importStartAddress).padStart(3, '0')}–
                      {String(
                        Math.min(512, importStartAddress + importChannelOverride - 1),
                      ).padStart(3, '0')}
                    </span>
                  </div>
                  <div className="max-h-32 divide-y divide-white/5 overflow-y-auto rounded-lg border border-white/8 bg-[#0B101B] px-2.5 py-1 text-[11px] font-mono-tabular">
                    {detectionReport.channels.map((ch) => (
                      <div
                        key={ch.index}
                        className="flex items-center justify-between gap-2 py-1"
                      >
                        <span className="min-w-0 truncate text-slate-300">
                          <span className="text-slate-500">
                            CH {String(ch.index).padStart(2, '0')}
                          </span>{' '}
                          · {ch.label}
                        </span>
                        <span
                          className={`shrink-0 text-[10px] ${
                            ch.role === 'unknown' ? 'text-slate-500' : 'text-sky-300'
                          }`}
                        >
                          {t.detectRoleLabels[ch.role] ?? ch.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons: 2.5s Live DMX Test + Patch */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {onProbeFixture && (
                    <button
                      type="button"
                      onClick={() =>
                        onProbeFixture({
                          dmxStart: importStartAddress,
                          channelCount: importChannelOverride,
                          channelLabels: activeImportedMode?.channelLabels.slice(
                            0,
                            importChannelOverride,
                          ),
                          type: importTypeOverride,
                        })
                      }
                      disabled={detectionReport.outOfUniverseBounds}
                      className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-40 ${
                        probingFixture
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-white/15 bg-[#0B101B] text-slate-200 hover:border-sky-500/50 hover:text-white'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {probingFixture
                          ? t.detectTestingFixtureBtn
                          : t.detectTestFixtureBtn}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handlePatchImported}
                    disabled={
                      detectionReport.outOfUniverseBounds ||
                      detectionReport.conflicts.length > 0
                    }
                    className="flex min-h-[40px] flex-[1.2] items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>
                      {t.patchImportedBtn(
                        importQty,
                        String(importStartAddress).padStart(3, '0'),
                      )}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Add Built-in Fixture */}
          <section className="rounded-xl border border-white/10 bg-[#0F1522] p-3.5">
            <h2 className="font-display text-base font-semibold text-white">
              {t.quickAddTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {t.quickAddSubtitle}
            </p>

            <form onSubmit={handleAddFixture} className="mt-3.5 space-y-3">
              <div>
                <label
                  htmlFor="fixture-profile"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  {t.fixtureProfileLabel}
                </label>
                <select
                  id="fixture-profile"
                  value={newTemplateId}
                  onChange={(e) => setNewTemplateId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#0B101B] px-3 text-xs text-white focus:border-sky-500 focus:outline-none"
                >
                  {FIXTURE_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.manufacturer ? `${tpl.manufacturer} · ` : `${t.fixtureTypeLabels[tpl.type]} (`}
                      {tpl.model}
                      {tpl.manufacturer ? ` · ${tpl.channelCount}ch` : ` · ${tpl.channelCount}ch)`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fixture-name"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  {t.customNameLabel}
                </label>
                <input
                  id="fixture-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.customNamePlaceholder}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#0B101B] px-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/8 bg-[#0B101B] px-3 py-2.5 text-xs">
                <span className="text-slate-400">{t.nextFreeDmxLabel}</span>
                <span className="font-mono-tabular font-semibold text-sky-300">
                  CH {String(nextFreeAddress).padStart(3, '0')}
                </span>
              </div>

              <button
                type="submit"
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <Plus className="h-4 w-4" />
                <span>{t.patchToUniverseBtn}</span>
              </button>
            </form>
          </section>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
