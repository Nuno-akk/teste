import type {Fixture, FixtureGroup, FixtureType} from '../types/dmx.ts';
import type {AppLanguage} from '../i18n/translations.ts';
import {
  type FixtureChannelRole,
  getFixtureChannelLabels,
  resolveFixtureChannelRole,
} from './dmxEngine.ts';

export interface ParsedFixtureMode {
  modeName: string;
  channelCount: number;
  channelLabels: string[];
}

export interface ParsedFixtureProfile {
  sourceFormat: 'ofl-json' | 'csv' | 'ssl2';
  name: string;
  manufacturer: string;
  model: string;
  type: FixtureType;
  group: FixtureGroup;
  modes: ParsedFixtureMode[];
  note?: string;
}

export type DiagnosticLevel = 'ok' | 'warning' | 'error';

export interface FixtureDiagnosticCheck {
  id: string;
  level: DiagnosticLevel;
  title: string;
  detail: string;
}

export interface DetectedChannelInfo {
  index: number; // 1-based channel inside fixture
  label: string;
  role: FixtureChannelRole;
}

export interface FixtureDetectionReport {
  overallStatus: DiagnosticLevel;
  detectedCategoryLabel: string;
  colorSystemLabel: string;
  hasDimmerChannel: boolean;
  hasPanTilt: boolean;
  hasStrobe: boolean;
  mappedCount: number;
  unknownCount: number;
  channels: DetectedChannelInfo[];
  conflicts: Fixture[];
  outOfUniverseBounds: boolean;
  checks: FixtureDiagnosticCheck[];
}

function classifyFixture(
  categories: string[],
  channelNames: string[],
  fileName: string,
): {type: FixtureType; group: FixtureGroup} {
  const joinedCats = categories.join(' ').toLowerCase();
  const joinedCh = channelNames.join(' ').toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (
    joinedCats.includes('smoke') ||
    joinedCats.includes('haze') ||
    joinedCats.includes('fog') ||
    /\b(fog|haze|smoke)\b/.test(joinedCh) ||
    /\b(fog|haze|smoke)\b/.test(lowerName)
  ) {
    return {type: 'fogger', group: 'fx'};
  }

  if (
    joinedCats.includes('blinder') ||
    (joinedCats.includes('strobe') && !joinedCats.includes('par') && !joinedCats.includes('wash')) ||
    lowerName.includes('blinder')
  ) {
    return {type: 'blinder', group: 'fx'};
  }

  if (
    joinedCats.includes('moving head') ||
    joinedCats.includes('scanner') ||
    (joinedCh.includes('pan') && joinedCh.includes('tilt'))
  ) {
    return {type: 'moving_head', group: 'beam'};
  }

  if (
    joinedCats.includes('pixel bar') ||
    joinedCats.includes('led bar') ||
    /\b(bar|strip|batten)\b/.test(lowerName)
  ) {
    return {type: 'pixel_bar', group: 'wash'};
  }

  return {type: 'led_par', group: 'wash'};
}

interface OflAvailableChannel {
  name?: string;
  capability?: {
    type?: string;
    color?: string;
  };
  capabilities?: Array<{
    type?: string;
    color?: string;
  }>;
}

interface OflJsonShape {
  name?: string;
  shortName?: string;
  manufacturerKey?: string;
  categories?: string[];
  meta?: {
    manufacturer?: string;
  };
  availableChannels?: Record<string, OflAvailableChannel>;
  modes?: Array<{
    name?: string;
    shortName?: string;
    channels?: Array<string | null | Record<string, unknown>>;
  }>;
}

function enrichOflChannelLabel(
  rawKey: string,
  available?: Record<string, OflAvailableChannel>,
): string {
  const cleanKey = rawKey.trim();
  if (!available) return cleanKey;
  const def = available[cleanKey];
  if (!def || typeof def !== 'object') return cleanKey;

  const baseName = typeof def.name === 'string' && def.name.trim() ? def.name.trim() : cleanKey;
  if (resolveFixtureChannelRole(baseName) !== 'unknown') {
    return baseName;
  }

  const cap = def.capability || def.capabilities?.[0];
  if (cap?.color) {
    return `${baseName} (${cap.color})`;
  }
  if (cap?.type) {
    const t = cap.type.toLowerCase();
    if (t === 'intensity') return `${baseName} (Dimmer)`;
    if (t === 'pan') return `${baseName} (Pan)`;
    if (t === 'tilt') return `${baseName} (Tilt)`;
    if (t === 'shutterstrobe') return `${baseName} (Strobe)`;
  }
  return baseName;
}

export function parseOflJsonProfile(
  rawText: string,
  fileName: string,
): ParsedFixtureProfile {
  const data = JSON.parse(rawText) as OflJsonShape;
  if (!data || typeof data !== 'object') {
    throw new Error('Estrutura JSON inválida.');
  }

  const baseName = fileName.replace(/\.json$/i, '');
  const fixtureName = (data.name || data.shortName || baseName).trim();
  const manufacturer = (
    data.meta?.manufacturer ||
    data.manufacturerKey ||
    'Open Fixture Library'
  ).trim();

  const rawModes = Array.isArray(data.modes) ? data.modes : [];
  const modes: ParsedFixtureMode[] = rawModes
    .filter((m) => Array.isArray(m.channels) && m.channels.length > 0)
    .map((m, idx) => {
      const labels: string[] = [];
      for (let chIdx = 0; chIdx < (m.channels || []).length; chIdx += 1) {
        const entry = (m.channels || [])[chIdx];
        if (typeof entry === 'string' && entry.trim()) {
          labels.push(enrichOflChannelLabel(entry, data.availableChannels));
        } else if (entry === null) {
          labels.push(`CH não utilizado ${chIdx + 1}`);
        } else if (entry && typeof entry === 'object') {
          const repeatCount = Array.isArray((entry as {repeatFor?: unknown[]}).repeatFor)
            ? ((entry as {repeatFor: unknown[]}).repeatFor.length || 1)
            : 1;
          const templateChannels = Array.isArray((entry as {templateChannels?: unknown[]}).templateChannels)
            ? ((entry as {templateChannels: unknown[]}).templateChannels as unknown[])
            : [];
          if (templateChannels.length > 0) {
            for (let r = 0; r < repeatCount; r += 1) {
              for (const tc of templateChannels) {
                const rawTc = typeof tc === 'string' ? tc : `Pixel CH ${labels.length + 1}`;
                const cleanTc = rawTc.replace(/\$pixelKey/gi, String(r + 1));
                labels.push(cleanTc);
              }
            }
          } else {
            labels.push(`Aux ${chIdx + 1}`);
          }
        } else {
          labels.push(`CH ${chIdx + 1}`);
        }
      }

      const rawModeName = (m.name || m.shortName || `Modo ${idx + 1} (${labels.length}ch)`).trim();
      const roles = labels.map((lbl) => resolveFixtureChannelRole(lbl));
      const isModeA6 =
        labels.length === 6 &&
        roles[0] === 'red' &&
        roles.includes('amber') &&
        roles.includes('uv') &&
        !roles.includes('dimmer');
      const isModeD10 =
        labels.length === 10 &&
        roles[0] === 'dimmer' &&
        roles.includes('red') &&
        roles.includes('amber') &&
        roles.includes('uv') &&
        roles.includes('strobe');
      const modeName =
        isModeA6 && !/\bA001\b/i.test(rawModeName)
          ? `${rawModeName} · Mode A (A001)`
          : isModeD10 && !/\bd001\b/i.test(rawModeName)
            ? `${rawModeName} · Mode D (d001)`
            : rawModeName;

      return {
        modeName,
        channelCount: Math.min(64, labels.length),
        channelLabels: labels,
      };
    });

  if (modes.length === 0) {
    throw new Error(
      'Nenhum modo/canal DMX encontrado. Era esperado um perfil Open Fixture Library (.json).',
    );
  }

  const allLabels = modes.flatMap((m) => m.channelLabels);
  const {type, group} = classifyFixture(
    Array.isArray(data.categories) ? data.categories : [],
    allLabels,
    fixtureName,
  );

  return {
    sourceFormat: 'ofl-json',
    name: fixtureName,
    manufacturer,
    model: fixtureName,
    type,
    group,
    modes,
  };
}

export function parseCsvProfile(
  rawText: string,
  fileName: string,
): ParsedFixtureProfile {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    throw new Error('O ficheiro CSV está vazio.');
  }

  const baseName = fileName.replace(/\.csv$/i, '');
  const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const firstCols = lines[0].split(delimiter).map((s) => s.trim().toLowerCase());
  const hasHeader = firstCols.some(
    (c) => c === 'channel' || c === 'canal' || c === 'ch' || c === 'name' || c === 'nome' || c === 'function',
  );

  const dataLines = hasHeader ? lines.slice(1) : lines;
  if (dataLines.length === 0) {
    throw new Error('O CSV contém apenas cabeçalhos e nenhuma linha de canais.');
  }

  const channelLabels: string[] = [];
  for (const row of dataLines) {
    const cols = row.split(delimiter).map((s) => s.trim().replace(/^["']|["']$/g, ''));
    if (cols.length === 1) {
      channelLabels.push(cols[0]);
    } else {
      const firstIsNum = /^\d+$/.test(cols[0]);
      channelLabels.push(firstIsNum ? cols[1] || `CH ${cols[0]}` : cols[0]);
    }
  }

  const {type, group} = classifyFixture([], channelLabels, baseName);

  return {
    sourceFormat: 'csv',
    name: baseName,
    manufacturer: 'CSV Personalizado',
    model: baseName,
    type,
    group,
    modes: [
      {
        modeName: `Mapa CSV (${channelLabels.length}ch)`,
        channelCount: Math.max(1, Math.min(64, channelLabels.length)),
        channelLabels,
      },
    ],
  };
}

export function parseSsl2Profile(
  buffer: ArrayBuffer,
  fileName: string,
): ParsedFixtureProfile {
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) {
    throw new Error('O ficheiro SSL2 está vazio.');
  }
  const cleanName = fileName.replace(/\.ssl2?$/i, '').replace(/[_-]+/g, ' ').trim();

  // Extract printable ASCII tokens from SSL2 header to help identify manufacturer/model if visible
  let ascii = '';
  for (let i = 0; i < Math.min(bytes.length, 4096); i += 1) {
    const b = bytes[i];
    ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : ' ';
  }

  const {type, group} = classifyFixture([], [ascii], cleanName);
  const defaultChannels =
    type === 'moving_head'
      ? 16
      : type === 'pixel_bar'
        ? 12
        : type === 'led_par'
          ? 7
          : type === 'blinder'
            ? 4
            : 2;

  return {
    sourceFormat: 'ssl2',
    name: cleanName || 'Equipamento SSL2',
    manufacturer: 'Nicolaudie SSL2',
    model: cleanName || 'Perfil SSL2',
    type,
    group,
    modes: [
      {
        modeName: `Perfil SSL2 (${defaultChannels}ch predefinidos)`,
        channelCount: defaultChannels,
        channelLabels: Array.from({length: defaultChannels}, (_, i) => `SSL2 CH ${i + 1}`),
      },
    ],
    note: 'O formato SSL2 usa codificação binária proprietária Nicolaudie. Verifica ou ajusta o tipo de equipamento e o número de canais antes de endereçar.',
  };
}

export function analyzeFixtureProfile(options: {
  profile: ParsedFixtureProfile;
  selectedType: FixtureType;
  channelLabels: string[];
  channelCount: number;
  startAddress: number;
  quantity: number;
  existingFixtures: Fixture[];
  usbConnected: boolean;
  lang: AppLanguage;
}): FixtureDetectionReport {
  const {
    profile,
    selectedType,
    channelLabels,
    channelCount,
    startAddress,
    quantity,
    existingFixtures,
    usbConnected,
    lang,
  } = options;
  const isPt = lang === 'pt-PT';

  const activeLabels = Array.from({length: channelCount}, (_, idx) => {
    return channelLabels[idx] || `CH ${idx + 1}`;
  });

  const channels: DetectedChannelInfo[] = activeLabels.map((label, idx) => ({
    index: idx + 1,
    label,
    role: resolveFixtureChannelRole(label),
  }));

  const roles = new Set(channels.map((c) => c.role));
  const hasDimmerChannel = roles.has('dimmer');
  const hasRed = roles.has('red');
  const hasGreen = roles.has('green');
  const hasBlue = roles.has('blue');
  const hasWhite = roles.has('white');
  const hasAmber = roles.has('amber');
  const hasUv = roles.has('uv');
  const hasPanTilt = roles.has('pan') && roles.has('tilt');
  const hasStrobe = roles.has('strobe');

  const mappedCount = channels.filter((c) => c.role !== 'unknown').length;
  const unknownCount = channels.length - mappedCount;

  const colorParts: string[] = [];
  if (hasRed) colorParts.push('R');
  if (hasGreen) colorParts.push('G');
  if (hasBlue) colorParts.push('B');
  if (hasWhite) colorParts.push('W');
  if (hasAmber) colorParts.push('A');
  if (hasUv) colorParts.push('+UV');

  const colorSystemLabel =
    colorParts.length > 0
      ? colorParts.join('').replace('RGBWA+UV', 'RGBWA+UV')
      : hasDimmerChannel
        ? isPt
          ? 'Dimmer / Monocromático'
          : 'Dimmer / Monochrome'
        : isPt
          ? 'Sem canais de cor mapeados'
          : 'No mapped color channels';

  const detectedCategoryLabel = (() => {
    if (selectedType === 'moving_head') {
      return isPt ? 'Cabeça Móvel (Beam / Spot)' : 'Moving Head (Beam / Spot)';
    }
    if (selectedType === 'pixel_bar') {
      return isPt ? 'Barra Pixel / Wash Linear' : 'Pixel Bar / Linear Wash';
    }
    if (selectedType === 'blinder') {
      return isPt ? 'Blinder / Strobe FX' : 'Blinder / Strobe FX';
    }
    if (selectedType === 'fogger') {
      return isPt ? 'Máquina de Fumo / Haze' : 'Fog / Haze Machine';
    }
    return isPt
      ? `Par LED / Wash (${colorParts.length > 0 ? colorSystemLabel : 'DMX'})`
      : `LED Par / Wash (${colorParts.length > 0 ? colorSystemLabel : 'DMX'})`;
  })();

  const totalSlots = channelCount * quantity;
  const endAddress = startAddress + totalSlots - 1;
  const outOfUniverseBounds = startAddress < 1 || endAddress > 512;

  const occupiedMap = new Map<number, Fixture>();
  for (const fx of existingFixtures) {
    for (let ch = fx.dmxStart; ch < fx.dmxStart + fx.channelCount && ch <= 512; ch += 1) {
      if (!occupiedMap.has(ch)) occupiedMap.set(ch, fx);
    }
  }

  const conflictMap = new Map<string, Fixture>();
  if (startAddress >= 1) {
    for (let ch = startAddress; ch <= Math.min(512, endAddress); ch += 1) {
      const owner = occupiedMap.get(ch);
      if (owner) conflictMap.set(owner.id, owner);
    }
  }
  const conflicts = Array.from(conflictMap.values());

  const checks: FixtureDiagnosticCheck[] = [];

  // 1. File / Format check
  if (profile.sourceFormat === 'ssl2') {
    checks.push({
      id: 'format',
      level: 'warning',
      title: isPt ? 'Perfil binário SSL2 detetado' : 'Binary SSL2 profile detected',
      detail: isPt
        ? `Tipo inferido como "${detectedCategoryLabel}" com ${channelCount} canais. Confirma o mapa de canais antes de endereçar.`
        : `Inferred as "${detectedCategoryLabel}" (${channelCount}ch). Confirm channel count before patching.`,
    });
  } else {
    checks.push({
      id: 'format',
      level: 'ok',
      title: isPt
        ? `Perfil ${profile.sourceFormat.toUpperCase()} válido`
        : `Valid ${profile.sourceFormat.toUpperCase()} profile`,
      detail: isPt
        ? `${profile.manufacturer} · ${profile.modes.length} modo(s) DMX lido(s) com ${channelCount} canais selecionados.`
        : `${profile.manufacturer} · ${profile.modes.length} DMX mode(s) parsed with ${channelCount} active channels.`,
    });
  }

  // 2. Channel role detection check
  if (selectedType === 'moving_head') {
    if (hasPanTilt && (hasDimmerChannel || (hasRed && hasGreen && hasBlue))) {
      checks.push({
        id: 'channels',
        level: 'ok',
        title: isPt ? 'Canais de movimento e luz detetados' : 'Movement & light channels detected',
        detail: isPt
          ? `Pan/Tilt + ${hasDimmerChannel ? 'Dimmer' : colorSystemLabel} reconhecidos (${mappedCount}/${channels.length} canais).`
          : `Pan/Tilt + ${hasDimmerChannel ? 'Dimmer' : colorSystemLabel} recognized (${mappedCount}/${channels.length} channels).`,
      });
    } else {
      checks.push({
        id: 'channels',
        level: 'warning',
        title: isPt ? 'Mapeamento parcial de Cabeça Móvel' : 'Partial Moving Head channel map',
        detail: isPt
          ? !hasPanTilt
            ? 'Canais Pan/Tilt não foram identificados nos nomes de canal.'
            : `Falta canal Dimmer ou RGB explícito (${mappedCount}/${channels.length} mapeados).`
          : !hasPanTilt
            ? 'Pan/Tilt channels were not detected in channel labels.'
            : `Missing explicit Dimmer or RGB channels (${mappedCount}/${channels.length} mapped).`,
      });
    }
  } else if (selectedType === 'led_par' || selectedType === 'pixel_bar') {
    if (hasRed && hasGreen && hasBlue) {
      checks.push({
        id: 'channels',
        level: 'ok',
        title: isPt
          ? `Canais ${colorSystemLabel} prontos para presets`
          : `${colorSystemLabel} channels ready for presets`,
        detail: isPt
          ? `${mappedCount}/${channels.length} canais reconhecidos · ${
              hasDimmerChannel
                ? 'Dimmer dedicado detetado.'
                : 'Sem canal Dimmer (escala RGB automática).'
            }`
          : `${mappedCount}/${channels.length} channels recognized · ${
              hasDimmerChannel
                ? 'Dedicated Dimmer detected.'
                : 'No Dimmer channel (automatic RGB scaling).'
            }`,
      });
    } else if (hasDimmerChannel || hasWhite || hasAmber || hasUv) {
      checks.push({
        id: 'channels',
        level: 'warning',
        title: isPt ? 'Canais de cor parciais detetados' : 'Partial color channels detected',
        detail: isPt
          ? `Apenas ${colorSystemLabel} reconhecido (${mappedCount}/${channels.length} canais).`
          : `Only ${colorSystemLabel} detected (${mappedCount}/${channels.length} channels).`,
      });
    } else {
      checks.push({
        id: 'channels',
        level: 'warning',
        title: isPt ? 'Canais RGB/Dimmer não reconhecidos' : 'RGB/Dimmer channels not recognized',
        detail: isPt
          ? 'Os nomes dos canais não correspondem a Red/Green/Blue/Dimmer. Podes controlar manualmente nos faders.'
          : 'Channel names do not match Red/Green/Blue/Dimmer. Manual fader control will still work.',
      });
    }
  } else if (selectedType === 'fogger') {
    checks.push({
      id: 'channels',
      level: mappedCount > 0 ? 'ok' : 'warning',
      title: isPt ? 'Canais de fumo verificados' : 'Smoke/Haze channels checked',
      detail: isPt
        ? `${channelCount} canal(is) atribuído(s) ao grupo Fumo/FX.`
        : `${channelCount} channel(s) assigned to Smoke/FX group.`,
    });
  } else {
    checks.push({
      id: 'channels',
      level: hasDimmerChannel || hasStrobe || mappedCount > 0 ? 'ok' : 'warning',
      title: isPt ? 'Canais Blinder/FX verificados' : 'Blinder/FX channels checked',
      detail: isPt
        ? `${mappedCount}/${channels.length} canais mapeados para disparo FX.`
        : `${mappedCount}/${channels.length} channels mapped for FX triggers.`,
    });
  }

  // 3. DMX Universe bounds & conflict check
  if (outOfUniverseBounds) {
    checks.push({
      id: 'universe',
      level: 'error',
      title: isPt ? 'Excede o limite de 512 canais DMX' : 'Exceeds 512 DMX channel limit',
      detail: isPt
        ? `Endereços CH ${String(startAddress).padStart(3, '0')}–${String(endAddress).padStart(3, '0')} ultrapassam o canal 512.`
        : `Addresses CH ${String(startAddress).padStart(3, '0')}–${String(endAddress).padStart(3, '0')} exceed channel 512.`,
    });
  } else if (conflicts.length > 0) {
    const names = conflicts.map((c) => `${c.name} (CH ${String(c.dmxStart).padStart(3, '0')})`).join(', ');
    checks.push({
      id: 'universe',
      level: 'error',
      title: isPt
        ? `Conflito de endereços DMX (${conflicts.length})`
        : `DMX address conflict (${conflicts.length})`,
      detail: isPt
        ? `Sobreposição com: ${names}. Altera o endereço inicial ou usa o próximo canal livre.`
        : `Overlaps with: ${names}. Change start address or use next free channel.`,
    });
  } else {
    checks.push({
      id: 'universe',
      level: 'ok',
      title: isPt ? 'Endereçamento DMX sem conflitos' : 'Clean DMX address allocation',
      detail: isPt
        ? `CH ${String(startAddress).padStart(3, '0')}–${String(endAddress).padStart(3, '0')} (${totalSlots}ch) livre no Universo 1.`
        : `CH ${String(startAddress).padStart(3, '0')}–${String(endAddress).padStart(3, '0')} (${totalSlots}ch) is free in Universe 1.`,
    });
  }

  // 4. Hardware link status check
  checks.push({
    id: 'hardware',
    level: usbConnected ? 'ok' : 'warning',
    title: usbConnected
      ? isPt
        ? 'Cabo USB-DMX ligado para teste real'
        : 'USB-DMX cable connected for live test'
      : isPt
        ? 'USB-DMX desligado (modo palco virtual)'
        : 'USB-DMX disconnected (virtual stage ready)',
    detail: usbConnected
      ? isPt
        ? 'Podes testar a resposta física da luz antes de guardar no universo.'
        : 'You can send a live test signal to verify the physical fixture right now.'
      : isPt
        ? 'Liga o cabo USB-DMX acima se quiseres testar a luz física; o visualizador e a matriz 512 estão ativos.'
        : 'Connect your USB-DMX cable above to test physical hardware; stage & 512 matrix are active.',
  });

  const hasError = checks.some((c) => c.level === 'error');
  const hasBlockingOrContentWarning = checks
    .filter((c) => c.id !== 'hardware')
    .some((c) => c.level === 'warning');
  const overallStatus: DiagnosticLevel = hasError
    ? 'error'
    : hasBlockingOrContentWarning
      ? 'warning'
      : 'ok';

  return {
    overallStatus,
    detectedCategoryLabel,
    colorSystemLabel,
    hasDimmerChannel,
    hasPanTilt,
    hasStrobe,
    mappedCount,
    unknownCount,
    channels,
    conflicts,
    outOfUniverseBounds,
    checks,
  };
}

export const SAMPLE_OFL_FIXTURE_JSON = JSON.stringify(
  {
    $schema:
      'https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/schemas/fixture.json',
    name: 'Intimidator Spot 255 IRC',
    categories: ['Moving Head', 'Color Changer'],
    meta: {
      manufacturer: 'Chauvet DJ',
    },
    modes: [
      {
        name: '13-Channel',
        shortName: '13ch',
        channels: [
          'Pan',
          'Pan fine',
          'Tilt',
          'Tilt fine',
          'Pan/Tilt speed',
          'Color wheel',
          'Shutter',
          'Dimmer',
          'Gobo wheel',
          'Gobo rotation',
          'Prism',
          'Control',
          'Movement macros',
        ],
      },
      {
        name: '8-Channel',
        shortName: '8ch',
        channels: [
          'Pan',
          'Tilt',
          'Color wheel',
          'Shutter',
          'Dimmer',
          'Gobo wheel',
          'Gobo rotation',
          'Prism',
        ],
      },
    ],
  },
  null,
  2,
);

export const SAMPLE_CSV_FIXTURE = [
  'channel,name',
  '1,Dimmer',
  '2,Red',
  '3,Green',
  '4,Blue',
  '5,White',
  '6,Strobe',
  '7,Macro',
].join('\n');

const TYPE_TO_OFL_CATEGORIES: Record<FixtureType, string[]> = {
  moving_head: ['Moving Head', 'Color Changer'],
  led_par: ['Color Changer', 'Par'],
  pixel_bar: ['Pixel Bar', 'Color Changer'],
  blinder: ['Blinder', 'Dimmer'],
  fogger: ['Smoke'],
};

export function buildOflJsonFromFixture(
  fixture: Fixture,
  lang: AppLanguage = 'en',
): {fileName: string; json: string} {
  const channels = getFixtureChannelLabels(fixture, lang).slice(
    0,
    Math.max(1, fixture.channelCount),
  );
  const manufacturer = (fixture.manufacturer || 'LightViana').trim();
  const modelName = (fixture.model || fixture.name).trim();
  const rawSlug = `${manufacturer !== 'LightViana' ? `${manufacturer}-` : ''}${fixture.name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const fileName = `${rawSlug || 'fixture'}-${fixture.channelCount}ch.json`;

  const payload = {
    $schema:
      'https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/schemas/fixture.json',
    name: modelName,
    shortName: fixture.name,
    categories: TYPE_TO_OFL_CATEGORIES[fixture.type] ?? ['Color Changer'],
    meta: {
      manufacturer,
      lastModifyDate: new Date().toISOString().slice(0, 10),
    },
    modes: [
      {
        name: `${fixture.channelCount}-Channel`,
        shortName: `${fixture.channelCount}ch`,
        channels,
      },
    ],
  };

  return {
    fileName,
    json: JSON.stringify(payload, null, 2),
  };
}
