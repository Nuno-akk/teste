import type {Fixture, FixtureGroup, FixtureType} from '../types/dmx.ts';

export type ForgeChannelType =
  | 'Dimmer'
  | 'Color'
  | 'Pan'
  | 'Tilt'
  | 'Gobo'
  | 'Strobe'
  | 'Beam'
  | 'Effect'
  | 'Control';

export interface ForgeCapability {
  min: number;
  max: number;
  label: string;
}

export interface ForgeChannel {
  number: number;
  name: string;
  type: ForgeChannelType;
  defaultValue: number;
  capabilities: ForgeCapability[];
}

export interface ForgeMode {
  name: string;
  channels: ForgeChannel[];
}

export interface ForgeFixture {
  manufacturer: string;
  model: string;
  category: string;
  powerWatts?: number;
  weightKg?: number;
  modes: ForgeMode[];
}

export type ForgeExportFormat = 'ofv' | 'ssl2' | 'qxf' | 'gdtf' | 'csv';

export const FORGE_CHANNEL_TYPES: ForgeChannelType[] = [
  'Dimmer',
  'Color',
  'Pan',
  'Tilt',
  'Gobo',
  'Strobe',
  'Beam',
  'Effect',
  'Control',
];

export const FORGE_CATEGORIES = [
  'Moving Head',
  'Color Changer',
  'Strobe',
  'Dimmer',
  'Laser',
  'Effect',
  'Smoke',
  'Other',
];

export const FORGE_EXPORT_FORMATS: Array<{
  id: ForgeExportFormat;
  label: string;
  ext: string;
}> = [
  {id: 'ofv', label: 'OFV.json', ext: '.ofv.json'},
  {id: 'ssl2', label: 'SSL2 (Sunlite / Daslight)', ext: '.ssl2'},
  {id: 'qxf', label: 'QXF (QLC+)', ext: '.qxf'},
  {id: 'gdtf', label: 'GDTF XML', ext: '_description.xml'},
  {id: 'csv', label: 'CSV Chart', ext: '_dmx.csv'},
];

export const FORGE_SAMPLE_FIXTURES: ForgeFixture[] = [
  {
    manufacturer: 'Generic Pro',
    model: 'Beam 230W 7R',
    category: 'Moving Head',
    powerWatts: 350,
    weightKg: 17.5,
    modes: [
      {
        name: '16 Canais (Padrão)',
        channels: [
          {
            number: 1,
            name: 'Color Wheel',
            type: 'Color',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 9, label: 'Open / White'},
              {min: 10, max: 19, label: 'Red'},
              {min: 20, max: 29, label: 'Blue'},
              {min: 30, max: 255, label: 'Color Rainbow'},
            ],
          },
          {
            number: 2,
            name: 'Strobe / Shutter',
            type: 'Strobe',
            defaultValue: 255,
            capabilities: [
              {min: 0, max: 3, label: 'Closed'},
              {min: 4, max: 103, label: 'Strobe Slow-Fast'},
              {min: 104, max: 255, label: 'Open'},
            ],
          },
          {
            number: 3,
            name: 'Dimmer',
            type: 'Dimmer',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: '0% - 100%'}],
          },
          {
            number: 4,
            name: 'Gobo Wheel',
            type: 'Gobo',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 7, label: 'Open'},
              {min: 8, max: 127, label: 'Static Gobos 1-17'},
              {min: 128, max: 255, label: 'Gobo Rotation'},
            ],
          },
          {
            number: 5,
            name: 'Prism',
            type: 'Beam',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 127, label: 'Off'},
              {min: 128, max: 255, label: '8-Facet Prism'},
            ],
          },
          {
            number: 6,
            name: 'Prism Rotation',
            type: 'Beam',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Index / Rotation'}],
          },
          {
            number: 7,
            name: 'Frost',
            type: 'Beam',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: '0% - 100% Frost'}],
          },
          {
            number: 8,
            name: 'Focus',
            type: 'Beam',
            defaultValue: 128,
            capabilities: [{min: 0, max: 255, label: 'Near - Far'}],
          },
          {
            number: 9,
            name: 'Pan',
            type: 'Pan',
            defaultValue: 128,
            capabilities: [{min: 0, max: 255, label: '0° - 540°'}],
          },
          {
            number: 10,
            name: 'Pan Fine',
            type: 'Pan',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: '16-bit Pan Fine'}],
          },
          {
            number: 11,
            name: 'Tilt',
            type: 'Tilt',
            defaultValue: 128,
            capabilities: [{min: 0, max: 255, label: '0° - 270°'}],
          },
          {
            number: 12,
            name: 'Tilt Fine',
            type: 'Tilt',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: '16-bit Tilt Fine'}],
          },
          {
            number: 13,
            name: 'Pan/Tilt Speed',
            type: 'Control',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Fast - Slow'}],
          },
          {
            number: 14,
            name: 'Lamp Control',
            type: 'Control',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 99, label: 'Idle'},
              {min: 100, max: 105, label: 'Lamp Off'},
              {min: 200, max: 205, label: 'Lamp On'},
            ],
          },
          {
            number: 15,
            name: 'Reset',
            type: 'Control',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 199, label: 'Idle'},
              {min: 200, max: 255, label: 'System Reset'},
            ],
          },
          {
            number: 16,
            name: 'Auto Programs',
            type: 'Effect',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Internal Macros'}],
          },
        ],
      },
    ],
  },
  {
    manufacturer: 'StageLED',
    model: 'Par LED 18x18W RGBWA+UV',
    category: 'Color Changer',
    powerWatts: 220,
    weightKg: 3.8,
    modes: [
      {
        name: '10 Canais',
        channels: [
          {
            number: 1,
            name: 'Master Dimmer',
            type: 'Dimmer',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: '0% - 100%'}],
          },
          {
            number: 2,
            name: 'Red',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Red 0-100%'}],
          },
          {
            number: 3,
            name: 'Green',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Green 0-100%'}],
          },
          {
            number: 4,
            name: 'Blue',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Blue 0-100%'}],
          },
          {
            number: 5,
            name: 'White',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'White 0-100%'}],
          },
          {
            number: 6,
            name: 'Amber',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Amber 0-100%'}],
          },
          {
            number: 7,
            name: 'UV',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'UV 0-100%'}],
          },
          {
            number: 8,
            name: 'Strobe',
            type: 'Strobe',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 9, label: 'No Strobe'},
              {min: 10, max: 255, label: 'Strobe Slow-Fast'},
            ],
          },
          {
            number: 9,
            name: 'Color Macros',
            type: 'Effect',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Preset Colors / Fade'}],
          },
          {
            number: 10,
            name: 'Macro Speed',
            type: 'Control',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Slow - Fast'}],
          },
        ],
      },
      {
        name: '6 Canais (RGBWA+UV)',
        channels: [
          {
            number: 1,
            name: 'Red',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Red 0-100%'}],
          },
          {
            number: 2,
            name: 'Green',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Green 0-100%'}],
          },
          {
            number: 3,
            name: 'Blue',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Blue 0-100%'}],
          },
          {
            number: 4,
            name: 'White',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'White 0-100%'}],
          },
          {
            number: 5,
            name: 'Amber',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Amber 0-100%'}],
          },
          {
            number: 6,
            name: 'UV',
            type: 'Color',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'UV 0-100%'}],
          },
        ],
      },
    ],
  },
  {
    manufacturer: 'FlashPro',
    model: 'Strobe 1000W LED',
    category: 'Strobe',
    powerWatts: 1000,
    weightKg: 6.2,
    modes: [
      {
        name: '4 Canais',
        channels: [
          {
            number: 1,
            name: 'Dimmer',
            type: 'Dimmer',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: '0% - 100%'}],
          },
          {
            number: 2,
            name: 'Strobe Rate',
            type: 'Strobe',
            defaultValue: 0,
            capabilities: [
              {min: 0, max: 5, label: 'Off'},
              {min: 6, max: 255, label: '0.5Hz - 30Hz'},
            ],
          },
          {
            number: 3,
            name: 'Pulse Duration',
            type: 'Beam',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Short - Blinder'}],
          },
          {
            number: 4,
            name: 'FX Macros',
            type: 'Effect',
            defaultValue: 0,
            capabilities: [{min: 0, max: 255, label: 'Lightning / Ramp / Random'}],
          },
        ],
      },
    ],
  },
];

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'fixture'
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function inferForgeChannelType(name: string): ForgeChannelType {
  const lower = name.toLowerCase();
  if (/pan/.test(lower)) return 'Pan';
  if (/tilt/.test(lower)) return 'Tilt';
  if (/dimmer|intensity|master|brightness/.test(lower)) return 'Dimmer';
  if (/strobe|shutter|flash/.test(lower)) return 'Strobe';
  if (/gobo/.test(lower)) return 'Gobo';
  if (/red|green|blue|white|amber|uv|cyan|magenta|yellow|color|colour|cto|ctb/.test(lower)) {
    return 'Color';
  }
  if (/prism|focus|zoom|frost|iris|beam|pulse/.test(lower)) return 'Beam';
  if (/reset|lamp|speed|control|function|mode|maintenance/.test(lower)) return 'Control';
  return 'Effect';
}

function toOflCapabilityType(type: ForgeChannelType, name: string): string {
  switch (type) {
    case 'Dimmer':
      return 'Intensity';
    case 'Pan':
      return 'Pan';
    case 'Tilt':
      return 'Tilt';
    case 'Strobe':
      return 'ShutterStrobe';
    case 'Color':
      return /red|green|blue|white|amber|uv|cyan|magenta|yellow/i.test(name)
        ? 'ColorIntensity'
        : 'ColorPreset';
    case 'Gobo':
      return 'WheelSlot';
    case 'Beam':
      return 'BeamAngle';
    case 'Control':
      return 'Maintenance';
    default:
      return 'Generic';
  }
}

export function serializeForgeToOfvJson(fixture: ForgeFixture): string {
  const availableChannels: Record<string, unknown> = {};
  for (const mode of fixture.modes) {
    for (const ch of mode.channels) {
      if (availableChannels[ch.name]) continue;
      const caps =
        ch.capabilities.length > 0
          ? ch.capabilities
          : [{min: 0, max: 255, label: ch.name}];
      availableChannels[ch.name] = {
        defaultValue: ch.defaultValue,
        ...(caps.length === 1
          ? {
              capability: {
                type: toOflCapabilityType(ch.type, ch.name),
                comment: caps[0]?.label ?? ch.name,
              },
            }
          : {
              capabilities: caps.map((c) => ({
                dmxRange: [c.min, c.max],
                type: toOflCapabilityType(ch.type, c.label),
                comment: c.label,
              })),
            }),
      };
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const doc = {
    $schema:
      'https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/schemas/fixture.json',
    name: fixture.model,
    manufacturer: fixture.manufacturer,
    categories: [fixture.category],
    meta: {
      authors: ['FixtureForge DMX'],
      createDate: today,
      lastModifyDate: today,
    },
    physical: {
      ...(fixture.powerWatts ? {power: fixture.powerWatts} : {}),
      ...(fixture.weightKg ? {weight: fixture.weightKg} : {}),
    },
    availableChannels,
    modes: fixture.modes.map((m) => ({
      name: m.name,
      shortName: `${m.channels.length}ch`,
      channels: m.channels.map((c) => c.name),
    })),
  };
  return JSON.stringify(doc, null, 2);
}

export function serializeForgeToSsl2(fixture: ForgeFixture, activeModeIdx = 0): string {
  const mode = fixture.modes[activeModeIdx] ?? fixture.modes[0];
  const lines = [
    '[SSL2_HEADER]',
    'Magic=SSL2',
    'Version=2.0',
    `Manufacturer=${fixture.manufacturer}`,
    `Fixture=${fixture.model}`,
    `Category=${fixture.category}`,
    `Mode=${mode?.name ?? 'Default'}`,
    `ChannelCount=${mode?.channels.length ?? 0}`,
    '',
  ];
  for (const ch of mode?.channels ?? []) {
    lines.push(`[CHANNEL_${ch.number}]`);
    lines.push(`Name=${ch.name}`);
    lines.push(`Type=${ch.type}`);
    lines.push(`Default=${ch.defaultValue}`);
    for (const cap of ch.capabilities) {
      lines.push(`Preset=${cap.min}-${cap.max}:${cap.label}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function serializeForgeToQxf(fixture: ForgeFixture): string {
  const uniqueChannels = new Map<string, ForgeChannel>();
  for (const mode of fixture.modes) {
    for (const ch of mode.channels) {
      if (!uniqueChannels.has(ch.name)) uniqueChannels.set(ch.name, ch);
    }
  }

  const channelsXml = Array.from(uniqueChannels.values())
    .map((ch) => {
      const caps =
        ch.capabilities.length > 0
          ? ch.capabilities
          : [{min: 0, max: 255, label: ch.name}];
      const capXml = caps
        .map(
          (c) =>
            `  <Capability Min="${c.min}" Max="${c.max}">${escapeXml(c.label)}</Capability>`,
        )
        .join('\n');
      return ` <Channel Name="${escapeXml(ch.name)}" Default="${ch.defaultValue}">\n  <Group Byte="0">${escapeXml(ch.type)}</Group>\n${capXml}\n </Channel>`;
    })
    .join('\n');

  const modesXml = fixture.modes
    .map((m) => {
      const mCh = m.channels
        .map((c, idx) => `  <Channel Number="${idx}">${escapeXml(c.name)}</Channel>`)
        .join('\n');
      return ` <Mode Name="${escapeXml(m.name)}">\n${mCh}\n </Mode>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE FixtureDefinition>',
    '<FixtureDefinition xmlns="http://www.qlcplus.org/FixtureDefinition">',
    ' <Creator>',
    '  <Name>FixtureForge DMX</Name>',
    '  <Version>1.0</Version>',
    ' </Creator>',
    ` <Manufacturer>${escapeXml(fixture.manufacturer)}</Manufacturer>`,
    ` <Model>${escapeXml(fixture.model)}</Model>`,
    ` <Type>${escapeXml(fixture.category)}</Type>`,
    channelsXml,
    modesXml,
    '</FixtureDefinition>',
  ].join('\n');
}

export function serializeForgeToGdtf(fixture: ForgeFixture): string {
  const modesXml = fixture.modes
    .map((m) => {
      const chXml = m.channels
        .map(
          (c) =>
            `        <DMXChannel DMXBreak="1" Offset="${c.number}" InitialFunction="Body_${escapeXml(slugify(c.name))}" Geometry="Body">\n          <LogicalChannel Attribute="${escapeXml(c.type)}" />\n        </DMXChannel>`,
        )
        .join('\n');
      return `      <DMXMode Name="${escapeXml(m.name)}" Geometry="Body">\n        <DMXChannels>\n${chXml}\n        </DMXChannels>\n      </DMXMode>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<GDTF DataVersion="1.2">',
    `  <FixtureType Name="${escapeXml(fixture.model)}" ShortName="${escapeXml(fixture.model)}" Manufacturer="${escapeXml(fixture.manufacturer)}">`,
    '    <DMXModes>',
    modesXml,
    '    </DMXModes>',
    '  </FixtureType>',
    '</GDTF>',
  ].join('\n');
}

export function serializeForgeToCsv(fixture: ForgeFixture, activeModeIdx = 0): string {
  const mode = fixture.modes[activeModeIdx] ?? fixture.modes[0];
  const rows = ['Channel,Name,Type,Default,DMX_Ranges'];
  for (const ch of mode?.channels ?? []) {
    const ranges = ch.capabilities
      .map((c) => `${c.min}-${c.max}: ${c.label}`)
      .join(' | ');
    rows.push(
      `${ch.number},"${ch.name.replace(/"/g, '""')}",${ch.type},${ch.defaultValue},"${ranges.replace(/"/g, '""')}"`,
    );
  }
  return rows.join('\n');
}

export function exportForgeFixture(
  fixture: ForgeFixture,
  format: ForgeExportFormat,
  activeModeIdx = 0,
): {content: string; filename: string; mimeType: string} {
  const base = `${slugify(fixture.manufacturer)}_${slugify(fixture.model)}`;
  switch (format) {
    case 'ofv':
      return {
        content: serializeForgeToOfvJson(fixture),
        filename: `${base}.ofv.json`,
        mimeType: 'application/json',
      };
    case 'ssl2':
      return {
        content: serializeForgeToSsl2(fixture, activeModeIdx),
        filename: `${base}.ssl2`,
        mimeType: 'application/octet-stream',
      };
    case 'qxf':
      return {
        content: serializeForgeToQxf(fixture),
        filename: `${base}.qxf`,
        mimeType: 'application/xml',
      };
    case 'gdtf':
      return {
        content: serializeForgeToGdtf(fixture),
        filename: `${base}_description.xml`,
        mimeType: 'application/xml',
      };
    case 'csv':
      return {
        content: serializeForgeToCsv(fixture, activeModeIdx),
        filename: `${base}_dmx.csv`,
        mimeType: 'text/csv',
      };
  }
}

export function importForgeFixtureFile(text: string, filename: string): ForgeFixture {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) return parseForgeJson(text, filename);
  if (lower.endsWith('.qxf') || lower.endsWith('.xml')) return parseForgeXml(text, filename);
  if (lower.endsWith('.ssl2')) return parseForgeSsl2(text, filename);
  if (lower.endsWith('.csv')) return parseForgeCsv(text, filename);
  try {
    return parseForgeJson(text, filename);
  } catch {
    return text.trim().startsWith('<')
      ? parseForgeXml(text, filename)
      : parseForgeSsl2(text, filename);
  }
}

function parseForgeJson(text: string, filename: string): ForgeFixture {
  const json = JSON.parse(text) as Record<string, unknown>;
  const manufacturer =
    typeof json.manufacturer === 'string' && json.manufacturer.trim()
      ? json.manufacturer.trim()
      : 'Unknown';
  const model =
    typeof json.name === 'string' && json.name.trim()
      ? json.name.trim()
      : filename.replace(/\.(ofv\.)?json$/i, '');
  const categories = Array.isArray(json.categories) ? json.categories : [];
  const category =
    typeof categories[0] === 'string' && categories[0].trim()
      ? categories[0]
      : 'Other';
  const physical = (json.physical ?? {}) as Record<string, unknown>;
  const powerWatts =
    typeof physical.power === 'number' && physical.power > 0 ? physical.power : undefined;
  const weightKg =
    typeof physical.weight === 'number' && physical.weight > 0 ? physical.weight : undefined;

  const available = (json.availableChannels ?? {}) as Record<
    string,
    {
      defaultValue?: number;
      capability?: {type?: string; comment?: string};
      capabilities?: Array<{dmxRange?: [number, number]; type?: string; comment?: string}>;
    }
  >;
  const rawModes = Array.isArray(json.modes)
    ? (json.modes as Array<{name?: string; channels?: string[]}>)
    : [];

  const buildChannel = (name: string, idx: number): ForgeChannel => {
    const chDef = available[name];
    const defaultValue = typeof chDef?.defaultValue === 'number' ? chDef.defaultValue : 0;
    const rawCaps = Array.isArray(chDef?.capabilities) ? chDef.capabilities : [];
    const capabilities: ForgeCapability[] =
      rawCaps.length > 0
        ? rawCaps.map((c) => {
            const range = Array.isArray(c.dmxRange) ? c.dmxRange : [0, 255];
            return {
              min: Number(range[0] ?? 0),
              max: Number(range[1] ?? 255),
              label: typeof c.comment === 'string' && c.comment ? c.comment : name,
            };
          })
        : [
            {
              min: 0,
              max: 255,
              label:
                typeof chDef?.capability?.comment === 'string' && chDef.capability.comment
                  ? chDef.capability.comment
                  : name,
            },
          ];

    return {
      number: idx + 1,
      name,
      type: inferForgeChannelType(name),
      defaultValue,
      capabilities,
    };
  };

  const modes: ForgeMode[] =
    rawModes.length > 0
      ? rawModes.map((m, idx) => {
          const chNames = Array.isArray(m.channels) ? m.channels : [];
          return {
            name: typeof m.name === 'string' && m.name ? m.name : `Modo ${idx + 1}`,
            channels: chNames.map((chName, cIdx) => buildChannel(String(chName), cIdx)),
          };
        })
      : [
          {
            name: 'Default',
            channels: Object.keys(available).map((chName, cIdx) =>
              buildChannel(chName, cIdx),
            ),
          },
        ];

  return {
    manufacturer,
    model,
    category,
    powerWatts,
    weightKg,
    modes,
  };
}

function parseForgeXml(text: string, filename: string): ForgeFixture {
  const manufacturer =
    text.match(/<Manufacturer>([^<]+)<\/Manufacturer>/i)?.[1]?.trim() ??
    text.match(/Manufacturer="([^"]+)"/i)?.[1]?.trim() ??
    'Unknown';
  const model =
    text.match(/<Model>([^<]+)<\/Model>/i)?.[1]?.trim() ??
    text.match(/<FixtureType[^>]*Name="([^"]+)"/i)?.[1]?.trim() ??
    filename.replace(/\.(qxf|xml)$/i, '');

  const channels: ForgeChannel[] = [];
  const chRegex = /<Channel\s+Name="([^"]+)"[^>]*>([\s\S]*?)<\/Channel>/gi;
  let match: RegExpExecArray | null;
  let seq = 1;
  while ((match = chRegex.exec(text)) !== null) {
    const chName = match[1] || `Channel ${seq}`;
    const body = match[2] || '';
    const caps: ForgeCapability[] = [];
    const capRegex = /<Capability\s+Min="(\d+)"\s+Max="(\d+)"[^>]*>([^<]*)<\/Capability>/gi;
    let capMatch: RegExpExecArray | null;
    while ((capMatch = capRegex.exec(body)) !== null) {
      caps.push({
        min: Number(capMatch[1]),
        max: Number(capMatch[2]),
        label: capMatch[3] || chName,
      });
    }
    channels.push({
      number: seq++,
      name: chName,
      type: inferForgeChannelType(chName),
      defaultValue: 0,
      capabilities: caps.length > 0 ? caps : [{min: 0, max: 255, label: chName}],
    });
  }

  // Fallback for GDTF <DMXChannel Offset="..." ...>
  if (channels.length === 0) {
    const gdtfRegex = /<DMXChannel[^>]*Offset="(\d+)"[^>]*>([\s\S]*?)<\/DMXChannel>/gi;
    while ((match = gdtfRegex.exec(text)) !== null) {
      const offset = Number(match[1]) || seq;
      const body = match[2] || '';
      const attr = body.match(/Attribute="([^"]+)"/i)?.[1] || `Channel ${offset}`;
      channels.push({
        number: offset,
        name: attr,
        type: inferForgeChannelType(attr),
        defaultValue: 0,
        capabilities: [{min: 0, max: 255, label: attr}],
      });
      seq += 1;
    }
  }

  return {
    manufacturer,
    model,
    category: 'Other',
    modes: [{name: `${channels.length || 1} Canais`, channels}],
  };
}

function parseForgeSsl2(text: string, filename: string): ForgeFixture {
  const manufacturer =
    text.match(/Manufacturer=(.+)/i)?.[1]?.trim() ?? 'Unknown';
  const model =
    text.match(/Fixture=(.+)/i)?.[1]?.trim() ?? filename.replace(/\.ssl2$/i, '');
  const category =
    text.match(/Category=(.+)/i)?.[1]?.trim() ?? 'Other';
  const channels: ForgeChannel[] = [];

  text
    .split(/\[CHANNEL_\d+\]/i)
    .slice(1)
    .forEach((block, idx) => {
      const name = block.match(/Name=(.+)/i)?.[1]?.trim() ?? `Channel ${idx + 1}`;
      const def = Number(block.match(/Default=(\d+)/i)?.[1] ?? 0);
      const rawType = block.match(/Type=(.+)/i)?.[1]?.trim();
      const validType = FORGE_CHANNEL_TYPES.includes(rawType as ForgeChannelType)
        ? (rawType as ForgeChannelType)
        : inferForgeChannelType(name);
      const caps: ForgeCapability[] = [];
      for (const line of block.split(/\r?\n/)) {
        const m = line.match(/^Preset=(\d+)-(\d+):(.+)$/i);
        if (m) {
          caps.push({
            min: Number(m[1]),
            max: Number(m[2]),
            label: m[3]?.trim() ?? name,
          });
        }
      }
      channels.push({
        number: idx + 1,
        name,
        type: validType,
        defaultValue: Number.isNaN(def) ? 0 : Math.max(0, Math.min(255, def)),
        capabilities: caps.length > 0 ? caps : [{min: 0, max: 255, label: name}],
      });
    });

  return {
    manufacturer,
    model,
    category,
    modes: [{name: `${channels.length} Canais`, channels}],
  };
}

function parseForgeCsv(text: string, filename: string): ForgeFixture {
  const rows = text.trim().split(/\r?\n/).slice(1);
  const channels: ForgeChannel[] = rows
    .map((line, idx) => {
      const cols = line
        .split(',')
        .map((c) => c.replace(/^"|"$/g, '').trim());
      const name = cols[1] || `Channel ${idx + 1}`;
      return {
        number: Number(cols[0]) || idx + 1,
        name,
        type: inferForgeChannelType(name),
        defaultValue: Number(cols[3]) || 0,
        capabilities: [{min: 0, max: 255, label: cols[4] || name}],
      };
    })
    .filter((c) => c.name.length > 0);

  return {
    manufacturer: 'CSV Import',
    model: filename.replace(/\.csv$/i, ''),
    category: 'Other',
    modes: [{name: `${channels.length} Canais`, channels}],
  };
}

/**
 * Converts a FixtureForge studio fixture + active mode into a LightViana universe Fixture
 * ready for one-click patching.
 */
export function forgeFixtureToLightVianaFixture(
  forge: ForgeFixture,
  modeIdx: number,
  dmxStart: number,
): Fixture {
  const mode = forge.modes[modeIdx] ?? forge.modes[0];
  const channels = mode?.channels ?? [];
  const lowerCat = forge.category.toLowerCase();
  const hasPanTilt = channels.some((c) => c.type === 'Pan' || c.type === 'Tilt');

  let type: FixtureType = 'led_par';
  let group: FixtureGroup = 'wash';
  if (lowerCat.includes('smoke')) {
    type = 'fogger';
    group = 'fx';
  } else if (lowerCat.includes('strobe') || lowerCat.includes('blinder')) {
    type = 'blinder';
    group = 'fx';
  } else if (lowerCat.includes('moving') || hasPanTilt) {
    type = 'moving_head';
    group = 'beam';
  } else if (lowerCat.includes('laser') || lowerCat.includes('effect')) {
    type = 'blinder';
    group = 'fx';
  }

  return {
    id: `forge-${Date.now()}`,
    name: `${forge.manufacturer} ${forge.model}`.trim().slice(0, 42),
    model: forge.model.trim() || 'Custom Fixture',
    manufacturer: forge.manufacturer.trim() || 'Generic',
    type,
    group,
    dmxStart,
    channelCount: Math.max(1, channels.length),
    channelLabels: channels.map((c) => c.name),
    xPos: 0.5,
    yPos: type === 'fogger' ? 0.8 : 0.16,
    panInvert: false,
    tiltInvert: false,
  };
}

/**
 * Pure client-side PDF 1.4 report generator using standard Helvetica (WinAnsi Latin-1 encoding)
 * so Portuguese accents render crisply offline with zero external dependencies.
 */
function encodePdfLatin1(text: string): string {
  const normalized = text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/\s+/g, ' ');
  let out = '';
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code === 40 || code === 41 || code === 92) {
      out += `\\${normalized[i]}`;
    } else if (code >= 32 && code <= 255) {
      if (code <= 126) {
        out += normalized[i];
      } else {
        out += `\\${code.toString(8).padStart(3, '0')}`;
      }
    } else {
      out += '?';
    }
  }
  return out;
}

function wrapLine(text: string, maxChars: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export function buildForgePdfReportBytes(fixture: ForgeFixture): {
  bytes: Uint8Array;
  filename: string;
} {
  const pageStreams: string[] = [];
  let ops: string[] = [];
  let y = 800;

  const pushPage = () => {
    if (ops.length > 0) pageStreams.push(ops.join('\n'));
    ops = [];
    y = 800;
  };

  const addText = (x: number, yPos: number, size: number, bold: boolean, txt: string) => {
    const fontKey = bold ? '/F2' : '/F1';
    ops.push(
      `BT ${fontKey} ${size} Tf 1 0 0 1 ${x} ${yPos} Tm (${encodePdfLatin1(txt)}) Tj ET`,
    );
  };

  const drawRect = (x: number, yTop: number, w: number, h: number, strokeWidth = 0.4) => {
    ops.push(`${strokeWidth} w 0.35 0.42 0.52 RG ${x} ${yTop - h} ${w} ${h} re S`);
  };

  const colWidths = [36, 122, 62, 46, 68, 177]; // sum = 511
  const colMaxChars = [6, 23, 11, 8, 12, 34];

  const drawRow = (cells: string[], isHeader = false) => {
    const wrapped = cells.map((cell, idx) => wrapLine(cell, colMaxChars[idx] ?? 20));
    const maxLines = Math.max(...wrapped.map((w) => w.length));
    const rowHeight = maxLines * 12 + 8;

    if (y - rowHeight < 58) {
      pushPage();
      addText(42, y, 12, true, 'FixtureForge DMX | Relatório da fixture');
      y -= 18;
      if (!isHeader) {
        drawRow(['Canal', 'Nome', 'Tipo', 'Padrão', 'Faixa DMX', 'Parâmetro / função'], true);
      }
    }

    let xCursor = 42;
    wrapped.forEach((lines, colIdx) => {
      const w = colWidths[colIdx] ?? 60;
      drawRect(xCursor, y, w, rowHeight, isHeader ? 0.8 : 0.35);
      lines.forEach((ln, lineIdx) => {
        addText(xCursor + 4, y - 12 - lineIdx * 12, 8.5, isHeader, ln);
      });
      xCursor += w;
    });

    y -= rowHeight;
  };

  // Page 1 header
  addText(42, y, 16, true, 'FixtureForge DMX | Relatório da fixture');
  y -= 24;
  addText(42, y, 13, true, `${fixture.manufacturer} — ${fixture.model}`);
  y -= 16;
  addText(42, y, 10, false, `Categoria: ${fixture.category}`);
  y -= 14;
  if (fixture.powerWatts !== undefined) {
    addText(42, y, 10, false, `Potência: ${fixture.powerWatts} W`);
    y -= 14;
  }
  if (fixture.weightKg !== undefined) {
    addText(42, y, 10, false, `Peso: ${fixture.weightKg} kg`);
    y -= 14;
  }
  addText(42, y, 10, false, `Modos: ${fixture.modes.length}`);
  y -= 18;

  fixture.modes.forEach((mode, mIdx) => {
    if (mIdx > 0 || y < 170) {
      pushPage();
      addText(42, y, 12, true, 'FixtureForge DMX | Relatório da fixture');
      y -= 20;
    } else {
      y -= 6;
    }

    addText(
      42,
      y,
      11.5,
      true,
      `Modo ${mIdx + 1}: ${mode.name} — ${mode.channels.length} canais`,
    );
    y -= 16;

    drawRow(['Canal', 'Nome', 'Tipo', 'Padrão', 'Faixa DMX', 'Parâmetro / função'], true);
    if (mode.channels.length === 0) {
      drawRow(['—', 'Nenhum canal', '—', '—', '—', '—']);
    } else {
      for (const ch of mode.channels) {
        const caps =
          ch.capabilities.length > 0
            ? ch.capabilities
            : [{min: 0, max: 255, label: 'Sem parâmetros cadastrados'}];
        for (const cap of caps) {
          drawRow([
            String(ch.number),
            ch.name,
            ch.type,
            String(ch.defaultValue),
            `${cap.min}-${cap.max}`,
            cap.label,
          ]);
        }
      }
    }
  });

  pushPage();

  // Add footer page numbers to all pages
  const totalPages = pageStreams.length;
  const finalStreams = pageStreams.map((stream, idx) => {
    const footer = `BT /F1 8 Tf 1 0 0 1 42 30 Tm (${encodePdfLatin1(`FixtureForge DMX * Página ${idx + 1} de ${totalPages}`)}) Tj ET`;
    return `${stream}\n${footer}`;
  });

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  // 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  // 2: Pages (placeholder, updated after page IDs known)
  objects.push('');
  // 3: Font Helvetica (WinAnsiEncoding)
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj',
  );
  // 4: Font Helvetica-Bold (WinAnsiEncoding)
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj',
  );

  const pageObjIds: number[] = [];
  let nextObjId = 5;
  for (const contentStream of finalStreams) {
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjIds.push(pageId);
    objects.push(
      `${contentId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj`,
    );
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj`,
    );
  }

  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  const fileSlug = `${slugify(fixture.manufacturer)}_${slugify(fixture.model)}`;
  return {
    bytes,
    filename: `${fileSlug}_relatorio-dmx.pdf`,
  };
}
