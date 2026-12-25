import {jsPDF} from 'jspdf';
import type {Fixture, SceneBank, ShowPreset} from '../types/dmx';

export interface ManualConfig {
  venueName: string;
  operatorName: string;
  customNotes: string;
  updatedAt?: string;
}

export interface GenerateManualInput {
  fixtures: Fixture[];
  presets: ShowPreset[];
  banks: SceneBank[];
  appVersion: string;
  config: ManualConfig;
}

export const DEFAULT_MANUAL_CONFIG: ManualConfig = {
  venueName: 'ONDAVIVA - Espetaculo Principal',
  operatorName: 'Tecnico de Iluminacao',
  customNotes:
    'Verificar sempre o terminador DMX de 120 Ohm no ultimo equipamento da linha (AF-250 CH 153). Manter o portatil ligado a corrente eletrica com suspensao desativada durante o espetaculo.',
};

/**
 * Normalizes strings for jsPDF's standard WinAnsi/Latin-1 Helvetica font
 * while preserving Portuguese accented characters cleanly.
 */
function pdfSafeText(input: string): string {
  return String(input ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2194/g, '<->')
    .replace(/\u2022/g, '-')
    .replace(/\u2126|\u03A9/g, 'Ohm')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    // Replace any character outside printable Latin-1 cleanly
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
}

function createHiResCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PDF illustrations');
  }
  return {canvas, ctx};
}

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 4,
  bidirectional = false,
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 12;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const drawHead = (px: number, py: number, ang: number) => {
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - head * Math.cos(ang - Math.PI / 6), py - head * Math.sin(ang - Math.PI / 6));
    ctx.lineTo(px - head * Math.cos(ang + Math.PI / 6), py - head * Math.sin(ang + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  };

  drawHead(x2, y2, angle);
  if (bidirectional) {
    drawHead(x1, y1, angle + Math.PI);
  }
  ctx.restore();
}

function drawHardwareAndLanDiagram(fixtures: Fixture[]): string {
  const {canvas, ctx} = createHiResCanvas(1400, 660);

  // Dark stage-console blueprint background
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, 1400, 660);

  // Subtle grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < 1400; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, 660);
    ctx.stroke();
  }
  for (let gy = 40; gy < 660; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(1400, gy);
    ctx.stroke();
  }

  // Title bar inside diagram
  drawRoundedBox(ctx, 24, 20, 1352, 54, 10, '#131C31', '#38BDF8', 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('ARQUITETURA OFFLINE: PORTATIL USB-DMX + REDE TABLET (SEM INTERNET)', 46, 55);

  // 1. Laptop Windows Host (Center-Left)
  drawRoundedBox(ctx, 48, 120, 320, 210, 14, '#162036', '#38BDF8', 3);
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('SERVIDOR PRINCIPAL (HOST)', 72, 152);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Portatil Windows 10/11', 72, 184);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '16px sans-serif';
  ctx.fillText('- Start-LightViana-Windows.bat', 72, 218);
  ctx.fillText('- Porta HTTP/WS: 3000', 72, 244);
  ctx.fillText('- Chrome / Edge (Web Serial)', 72, 270);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Motor DMX ativo mesmo minimizado', 72, 304);

  // 2. USB-DMX Interface
  drawArrow(ctx, 372, 225, 456, 225, '#38BDF8', 5);
  ctx.fillStyle = '#93C5FD';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Cabo USB', 382, 210);

  drawRoundedBox(ctx, 460, 135, 290, 180, 14, '#182238', '#F59E0B', 3);
  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('INTERFACE USB-DMX512', 484, 168);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Chip FTDI (FT232R)', 484, 198);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '15px sans-serif';
  ctx.fillText('Ex: DOREMiDi / Enttec Open DMX', 484, 228);
  ctx.fillText('250 kbps | Start Code 0x00', 484, 254);
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Arranque sempre em BLACKOUT', 484, 288);

  // 3. DMX Chain & Terminator
  drawArrow(ctx, 754, 225, 840, 225, '#F59E0B', 5);
  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('XLR 3-Pin', 762, 210);

  const maxCh = fixtures.reduce((acc, fx) => Math.max(acc, fx.dmxStart + fx.channelCount - 1), 1);
  drawRoundedBox(ctx, 844, 110, 508, 240, 14, '#131C31', '#10B981', 3);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`CADEIA DMX-512 (${fixtures.length} EQUIPAMENTOS | CH 001-${String(maxCh).padStart(3, '0')})`, 868, 144);

  const summaryItems = [
    `1. 8x LED Par 18x18W Shehds (CH 001 - 080) [Wash]`,
    `2. 2x CLS-4 Complete 11CH (CH 081 - 102) [Barras]`,
    `3. 2x MH-X25 LED Spot 12CH (CH 103 - 126) [Beams]`,
    `4. 2x 200W Beam Light 13CH (CH 127 - 152) [Beams]`,
    `5. 1x Stairville AF-250 Fumo (CH 153) [FX]`,
  ];
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '16px sans-serif';
  summaryItems.forEach((line, idx) => {
    ctx.fillText(line, 868, 182 + idx * 28);
  });
  drawRoundedBox(ctx, 868, 314, 460, 26, 6, '#7F1D1D', '#F87171', 1.5);
  ctx.fillStyle = '#FECACA';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('FIM DE LINHA: Terminador DMX 120 Ohm obrigatorio no ultimo aparelho', 882, 332);

  // 4. Lower LAN / Wi-Fi Offline Bridge (Laptop <-> Router <-> Tablet)
  drawArrow(ctx, 208, 334, 208, 430, '#38BDF8', 5, true);
  ctx.fillStyle = '#7DD3FC';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Cabo Ethernet (RJ45) ou Wi-Fi Local', 226, 388);

  drawRoundedBox(ctx, 48, 434, 430, 188, 14, '#162036', '#8B5CF6', 3);
  ctx.fillStyle = '#C4B5FD';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('REDE LOCAL SEM INTERNET', 72, 468);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Router Wi-Fi dedicado (2.4/5 GHz)', 72, 500);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '16px sans-serif';
  ctx.fillText('- Nao necessita de cartao SIM nem fibra/internet', 72, 532);
  ctx.fillText('- Distribui IPs locais (ex: 192.168.1.50)', 72, 558);
  ctx.fillText('- Liga o Portatil e o Tablet na mesma rede', 72, 584);

  drawArrow(ctx, 482, 528, 608, 528, '#A78BFA', 5, true);
  ctx.fillStyle = '#DDD6FE';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Wi-Fi LAN', 512, 512);
  ctx.fillText('WebSocket', 508, 554);

  drawRoundedBox(ctx, 612, 434, 740, 188, 14, '#162036', '#34D399', 3);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('CONTROLO REMOTO SEM FIOS (TEMPO REAL)', 636, 468);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Tablet Android / iPad (Modo Tablet)', 636, 500);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '16px sans-serif';
  ctx.fillText('- Ler QR Code no separador Rede & Wi-Fi ou abrir no browser:', 636, 532);
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('http://<IP-DO-PORTATIL>:3000/?room=MAIN-SHOW&mode=tablet', 636, 560);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '15px sans-serif';
  ctx.fillText('- Pode ser instalado como App PWA no ecra inicial do tablet para abrir rapido', 636, 590);

  return canvas.toDataURL('image/png');
}

function drawStageAndDmxMapDiagram(fixtures: Fixture[]): string {
  const {canvas, ctx} = createHiResCanvas(1400, 760);

  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, 1400, 760);

  drawRoundedBox(ctx, 24, 20, 1352, 52, 10, '#131C31', '#38BDF8', 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText('MAPA DE PALCO & DISTRIBUICAO DE CANAIS DMX-512', 46, 54);

  // Stage Floor Area
  drawRoundedBox(ctx, 24, 92, 1352, 400, 14, '#0F172A', 'rgba(148,163,184,0.35)', 2);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.fillRect(60, 132, 1280, 18);
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('TRAVESSA TRASEIRA / TRUSS PRINCIPAL (PARTE DE TRAS DO PALCO)', 70, 122);
  ctx.fillText('FRENTE DE PALCO / PUBLICO', 580, 474);

  // Draw each fixture at its xPos / yPos
  fixtures.forEach((fx, idx) => {
    const px = 80 + Math.max(0.03, Math.min(0.97, fx.xPos)) * 1240;
    // Offset overlapping yPos slightly by index so labels stay readable
    const staggerY = fx.yPos < 0.35 ? (idx % 2 === 0 ? 0 : 48) : 0;
    const py = 135 + Math.max(0.05, Math.min(0.92, fx.yPos)) * 280 + staggerY;

    const color =
      fx.group === 'beam'
        ? '#38BDF8'
        : fx.group === 'fx'
          ? '#A855F7'
          : fx.name.toLowerCase().includes('cls-4')
            ? '#10B981'
            : '#F59E0B';

    // Glow circle
    ctx.beginPath();
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Index number inside node
    ctx.fillStyle = '#090C12';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), px, py + 5);

    // Label box below/above
    const shortName = fx.name
      .replace('LED Par 18x18W', 'Par')
      .replace('CLS-4 Complete (11CH)', 'CLS-4')
      .replace('MH-X25 LED Spot', 'MH-X25')
      .replace('200W Beam Light', 'Beam200');
    const addrText = `CH ${String(fx.dmxStart).padStart(3, '0')}`;
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(shortName, px, py + 35);
    ctx.fillStyle = color;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(addrText, px, py + 49);
    ctx.textAlign = 'left';
  });

  // Legend
  const legendItems = [
    {label: 'Wash / LED Par (Shehds)', color: '#F59E0B'},
    {label: 'Barras / CLS-4 Complete', color: '#10B981'},
    {label: 'Beams / Moving Heads', color: '#38BDF8'},
    {label: 'FX / Maquina Fumo AF-250', color: '#A855F7'},
  ];
  legendItems.forEach((item, i) => {
    const lx = 48 + i * 330;
    ctx.beginPath();
    ctx.arc(lx, 520, 8, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(item.label, lx + 18, 525);
  });

  // DMX Universe Bar (CH 001..maxCh)
  drawRoundedBox(ctx, 24, 548, 1352, 188, 14, '#131C31', 'rgba(56,189,248,0.4)', 2);
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('OCUPACAO LINEAR DO UNIVERSO DMX 1 (CANAIS 001 A 160 / 512)', 48, 582);

  const scaleMax = Math.max(160, ...fixtures.map((f) => f.dmxStart + f.channelCount));
  const barX = 48;
  const barY = 610;
  const barW = 1304;
  const barH = 62;
  drawRoundedBox(ctx, barX, barY, barW, barH, 8, '#090C12', '#334155', 2);

  fixtures.forEach((fx, idx) => {
    const x1 = barX + ((fx.dmxStart - 1) / scaleMax) * barW;
    const w = Math.max(6, (fx.channelCount / scaleMax) * barW - 2);
    const fill =
      fx.group === 'beam'
        ? '#0284C7'
        : fx.group === 'fx'
          ? '#9333EA'
          : fx.name.toLowerCase().includes('cls-4')
            ? '#059669'
            : '#D97706';
    ctx.fillStyle = fill;
    ctx.fillRect(x1, barY + 4, w, barH - 8);
    ctx.strokeStyle = '#090C12';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x1, barY + 4, w, barH - 8);

    if (w > 24) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(String(fx.dmxStart), x1 + 4, barY + 26);
      ctx.font = '11px sans-serif';
      ctx.fillText(`#${idx + 1}`, x1 + 4, barY + 46);
    }
  });

  ctx.fillStyle = '#94A3B8';
  ctx.font = '14px sans-serif';
  ctx.fillText(
    'Nota: Cada bloco mostra o canal DMX inicial e o numero de ordem do equipamento. Canais acima de 154 ficam livres para futuras expansoes.',
    48,
    708,
  );

  return canvas.toDataURL('image/png');
}

function drawConsoleOverviewDiagram(): string {
  const {canvas, ctx} = createHiResCanvas(1400, 620);
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, 1400, 620);

  drawRoundedBox(ctx, 24, 20, 1352, 50, 10, '#131C31', '#38BDF8', 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('VISAO DA CONSOLA EM DIRETO & SEGURANCA BLACKOUT', 46, 53);

  // Top Bar mock
  drawRoundedBox(ctx, 24, 88, 1352, 62, 10, '#101829', 'rgba(255,255,255,0.16)', 2);
  const navItems = ['Consola em Direto', 'Banks & Scenes', 'Color Pad', 'Equipamentos', 'Edicao Live', 'Audio & Beat', 'Rede & Wi-Fi'];
  navItems.forEach((lbl, idx) => {
    const bx = 42 + idx * 172;
    drawRoundedBox(ctx, bx, 102, 160, 34, 8, idx === 0 ? '#0284C7' : '#1A243B');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(lbl, bx + 12, 124);
  });

  // Move FX Panel
  drawRoundedBox(ctx, 24, 170, 420, 260, 12, '#111827', '#38BDF8', 2);
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('1. MOVE FX (Moving Heads)', 44, 204);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '15px sans-serif';
  ctx.fillText('- Controla MH-X25 e 200W Beam', 44, 236);
  ctx.fillText('- Padroes: Circulo, Oito, Varredura, Ballyhoo', 44, 262);
  ctx.fillText('- Faders: Velocidade, Amplitude e Abertura', 44, 288);
  ctx.fillText('- Centro Pan / Tilt com Joystick', 44, 314);
  drawRoundedBox(ctx, 44, 340, 380, 70, 8, '#0B1220', '#1E3A8A', 1.5);
  ctx.fillStyle = '#93C5FD';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('MH-X25 #2 tem Tilt Invertido ativo de origem', 58, 368);
  ctx.fillText('para movimentos espelhados simetricos.', 58, 390);

  // Center Blackout & Flash FX
  drawRoundedBox(ctx, 464, 170, 472, 260, 12, '#111827', '#EF4444', 3);
  ctx.fillStyle = '#F87171';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('2. CENTRO FLASH & BLACKOUT DE SEGURANCA', 484, 204);
  drawRoundedBox(ctx, 488, 224, 424, 62, 10, '#991B1B', '#EF4444', 2.5);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('BLACKOUT ATIVO = TODAS AS LUZES A 0', 506, 262);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '15px sans-serif';
  ctx.fillText('- Ativa ao arrancar a aplicacao', 488, 314);
  ctx.fillText('- Ativa automaticamente ao ligar USB-DMX', 488, 340);
  ctx.fillText('- Ativa automaticamente ao restaurar Backup .json', 488, 366);
  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('- Botoes Flash: Blinder, Strobe, Fumo (AF-250), Freeze', 488, 400);

  // Color FX Panel
  drawRoundedBox(ctx, 956, 170, 420, 260, 12, '#111827', '#F59E0B', 2);
  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('3. COLOR FX & MASTER / GRUPOS', 976, 204);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '15px sans-serif';
  ctx.fillText('- Paleta ao vivo (Primaria, Secundaria, Acento)', 976, 236);
  ctx.fillText('- Padroes: Dual Chase, Arco-Iris, Strobe, Ember', 976, 262);
  ctx.fillText('- Faders Laterais: GERAL, Beams, Wash, FX, Fumo', 976, 288);
  ctx.fillText('- Modo UV dedicado e Canal DMX direto (1-512)', 976, 314);
  drawRoundedBox(ctx, 976, 340, 380, 70, 8, '#0B1220', '#78350F', 1.5);
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Os faders Wash e Geral controlam todos', 990, 368);
  ctx.fillText('os LED Par e CLS-4 em tempo real.', 990, 390);

  // Bottom Presets Dock (Toggle On/Off)
  drawRoundedBox(ctx, 24, 450, 1352, 146, 12, '#111827', '#10B981', 2.5);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('4. DOCK DE PRESETS (LIGAR / DESLIGAR NO MESMO BOTAO)', 46, 486);

  const presetsSample = ['Teste ONDAVIVA', 'Drop Ciano / Ambar', 'Festival Ballyhoo', 'Strobe Branco', 'Sunset Wash'];
  presetsSample.forEach((pName, i) => {
    const px = 46 + i * 260;
    const isActive = i === 0;
    drawRoundedBox(ctx, px, 506, 242, 66, 10, isActive ? '#064E3B' : '#1E293B', isActive ? '#34D399' : '#475569', 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(pName, px + 14, 534);
    ctx.fillStyle = isActive ? '#6EE7B7' : '#94A3B8';
    ctx.font = '13px sans-serif';
    ctx.fillText(isActive ? '1o Clique: ATIVO | 2o: DESLIGA TUDO' : 'Clique para ativar Preset', px + 14, 558);
  });

  return canvas.toDataURL('image/png');
}

function drawColorPadGroupsDiagram(): string {
  const {canvas, ctx} = createHiResCanvas(1400, 560);
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, 1400, 560);

  drawRoundedBox(ctx, 24, 20, 1352, 50, 10, '#131C31', '#38BDF8', 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('COLOR PAD: PALETA DE 14 CORES & 5 GRUPOS COM DIMMER INDIVIDUAL', 46, 53);

  // 14 Colors strip
  drawRoundedBox(ctx, 24, 90, 1352, 126, 12, '#111827', 'rgba(255,255,255,0.18)', 2);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('PALETA RAPIDA DE CORES (14 CORES + COR LIVRE + ESTROBO POR PAD)', 46, 122);

  const palette = [
    '#FFFFFF', '#EF4444', '#F97316', '#F59E0B', '#FACC15', '#84CC16', '#22C55E',
    '#10B981', '#06B6D4', '#0EA5E9', '#3B82F6', '#6366F1', '#A855F7', '#EC4899',
  ];
  palette.forEach((hex, i) => {
    const sx = 46 + i * 94;
    drawRoundedBox(ctx, sx, 140, 82, 56, 8, hex, '#FFFFFF', 1.5);
  });

  // 5 Equipment Groups cards
  const groups = [
    {
      title: '1. WASH (LED Par)',
      desc: 'LED Par 18x18W (CH 001-080)',
      color: '#F59E0B',
      extra: 'Dimmer 0-100% + 14 cores + UV',
    },
    {
      title: '2. WASH 2',
      desc: '2o Grupo Wash (Associavel)',
      color: '#EC4899',
      extra: 'Dimmer 0-100% + 14 cores + UV',
    },
    {
      title: '3. BEAMS (Spot+200W)',
      desc: 'MH-X25 + 200W Beam',
      color: '#38BDF8',
      extra: 'Dimmer 0-100% + Roda cores',
    },
    {
      title: '4. BARRAS (CLS-4)',
      desc: 'CLS-4 Complete 11CH',
      color: '#10B981',
      extra: 'Dimmer 0-100% + 14 cores',
    },
    {
      title: '5. BARRA ROTATIVA',
      desc: 'Barras Pixel / Rotativas',
      color: '#A855F7',
      extra: 'Dimmer 0-100% + 14 cores',
    },
  ];

  groups.forEach((g, idx) => {
    const cardW = 256;
    const gap = 18;
    const gx = 24 + idx * (cardW + gap);
    drawRoundedBox(ctx, gx, 238, cardW, 294, 12, '#131C31', g.color, 2.5);
    ctx.fillStyle = g.color;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(g.title, gx + 14, 274);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '13px sans-serif';
    ctx.fillText(g.desc, gx + 14, 302);

    // Draw Fader visualization
    drawRoundedBox(ctx, gx + 14, 326, cardW - 28, 34, 8, '#090C12', '#334155', 1.5);
    drawRoundedBox(ctx, gx + 18, 330, Math.round((cardW - 36) * 0.72), 26, 6, g.color);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('DIMMER: 75%', gx + cardW - 106, 348);

    // Mini palette grid inside card
    palette.slice(0, 7).forEach((hex, ci) => {
      drawRoundedBox(ctx, gx + 14 + ci * 33, 380, 28, 32, 6, hex);
    });
    palette.slice(7, 14).forEach((hex, ci) => {
      drawRoundedBox(ctx, gx + 14 + ci * 33, 420, 28, 32, 6, hex);
    });

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '12px sans-serif';
    ctx.fillText(g.extra, gx + 14, 488);
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('Botao ON/OFF individual', gx + 14, 512);
  });

  return canvas.toDataURL('image/png');
}

function addPageHeader(doc: jsPDF, title: string, pageNum: number, appVersion: string) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 18, 'F');
  doc.setFillColor(56, 189, 248);
  doc.rect(0, 17.5, 210, 0.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(pdfSafeText(`LightViana DMX ${appVersion} - ${title}`), 12, 11.5);
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Pag. ${pageNum}`, 198, 11.5, {align: 'right'});
}

export function generateUserManualPdf(input: GenerateManualInput): {
  filename: string;
  updatedAt: string;
} {
  const {fixtures, presets, banks, appVersion, config} = input;
  const now = new Date();
  const updatedAtStr = now.toLocaleString('pt-PT');
  const dateSlug = now.toISOString().slice(0, 10);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const hwDiagram = drawHardwareAndLanDiagram(fixtures);
  const stageDiagram = drawStageAndDmxMapDiagram(fixtures);
  const consoleDiagram = drawConsoleOverviewDiagram();
  const padDiagram = drawColorPadGroupsDiagram();

  // ==========================
  // PAGE 1: COVER + HARDWARE & OFFLINE ARCHITECTURE
  // ==========================
  doc.setFillColor(11, 17, 30);
  doc.rect(0, 0, 210, 56, 'F');
  doc.setFillColor(56, 189, 248);
  doc.rect(0, 56, 210, 1.5, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MANUAL OFICIAL DE OPERACAO & INSTALACAO', 14, 15);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(pdfSafeText(`LightViana DMX ${appVersion}`), 14, 27);

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(
    pdfSafeText(`Espetaculo / Local: ${config.venueName || DEFAULT_MANUAL_CONFIG.venueName}`),
    14,
    36,
  );
  doc.text(
    pdfSafeText(
      `Tecnico / Administrador: ${config.operatorName || DEFAULT_MANUAL_CONFIG.operatorName}   |   Atualizado: ${updatedAtStr}`,
    ),
    14,
    43,
  );
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(9.5);
  doc.text(
    pdfSafeText(
      `Rig configurado: ${fixtures.length} equipamentos DMX | ${presets.length} Presets | ${banks.length} Banks`,
    ),
    14,
    50,
  );

  // Diagram 1
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Ligacao Fisica USB-DMX e Rede Local Offline (Sem Internet)', 14, 67);

  doc.addImage(hwDiagram, 'PNG', 14, 71, 182, 86);

  // Required Hardware List
  let y = 166;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, y, 182, 114, 3, 3, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, 182, 114, 3, 3, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('2. Material Necessario para Funcionamento 100% Offline + Tablet', 19, y + 8);

  const hardwareItems: Array<[string, string]> = [
    [
      '1) Portatil Windows 10/11 (Host):',
      'Executa "Start-LightViana-Windows.bat" na porta 3000 com Google Chrome ou Microsoft Edge (suporta Web Serial API para USB-DMX). Ligar sempre a corrente.',
    ],
    [
      '2) Interface USB-DMX512 (Chip FTDI):',
      'Ex: DOREMiDi USB to DMX, Enttec Open DMX USB ou equivalente com chip FTDI FT232R (recomendado) ou CH340/CP210x. Evita falhas no Windows.',
    ],
    [
      '3) Cablagem DMX XLR 3-Pinos (110 Ohm):',
      'Cabos DMX blindados (nao usar cabos de microfone em linhas longas) ligando em cadeia do Portatil -> Pars -> CLS-4 -> Moving Heads -> Maquina de Fumo AF-250.',
    ],
    [
      '4) Terminador DMX 120 Ohm (XLR Macho):',
      'Ficha XLR com resistencia de 120 Ohm entre pinos 2 e 3 ligada na saida DMX OUT do ultimo equipamento (AF-250) para evitar reflexoes e cintilacao.',
    ],
    [
      '5) Router Wi-Fi Local (Sem Internet):',
      'Qualquer router Wi-Fi normal (2.4 GHz ou 5 GHz). Nao precisa de cabo de internet nem cartao SIM! Ligar Portatil e Tablet a este Wi-Fi.',
    ],
    [
      '6) Cabo Ethernet RJ45 (Recomendado):',
      'Para ligar o Portatil diretamente ao Router Wi-Fi (menor latencia para o Tablet). Em alternativa, pode usar Wi-Fi no portatil ou Hotspot Windows.',
    ],
    [
      '7) Tablet Android ou iPad:',
      'Liga ao Wi-Fi do router e abre o browser no QR Code / endereco local http://<IP-DO-PORTATIL>:3000/?room=MAIN-SHOW&mode=tablet.',
    ],
  ];

  let hy = y + 16;
  hardwareItems.forEach(([title, desc]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(3, 105, 161);
    doc.text(pdfSafeText(title), 19, hy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(pdfSafeText(desc), 170) as string[];
    doc.text(lines, 22, hy + 4.2);
    hy += 4.5 + lines.length * 4.1;
  });

  // ==========================
  // PAGE 2: STAGE MAP + FULL FIXTURE PATCH TABLE
  // ==========================
  doc.addPage();
  addPageHeader(doc, 'Mapa de Palco & Patch DMX', 2, appVersion);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('3. Planta de Palco & Ocupacao do Universo DMX-512', 14, 27);

  doc.addImage(stageDiagram, 'PNG', 14, 31, 182, 99);

  // Patch Table
  let ty = 138;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(
    pdfSafeText(`4. Tabela Oficial de Enderecamento DMX (${fixtures.length} Equipamentos)`),
    14,
    ty,
  );
  ty += 4;

  const drawPatchHeader = (startY: number) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(14, startY, 182, 7.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text('#', 16, startY + 5);
    doc.text('Equipamento', 24, startY + 5);
    doc.text('Modelo / Marca', 72, startY + 5);
    doc.text('Grupo', 120, startY + 5);
    doc.text('DMX', 140, startY + 5);
    doc.text('CH', 162, startY + 5);
    doc.text('Notas', 174, startY + 5);
    return startY + 7.5;
  };

  ty = drawPatchHeader(ty);
  fixtures.forEach((fx, idx) => {
    if (ty > 274) {
      doc.addPage();
      addPageHeader(doc, 'Tabela de Patch DMX (cont.)', doc.getNumberOfPages(), appVersion);
      ty = drawPatchHeader(26);
    }
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, ty, 182, 6.8, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(14, ty + 6.8, 196, ty + 6.8);

    const endCh = fx.dmxStart + fx.channelCount - 1;
    const grpLabel =
      fx.group === 'beam' ? 'Beam' : fx.group === 'fx' ? 'FX/Fumo' : 'Wash';
    const notes: string[] = [];
    if (fx.panInvert) notes.push('PanInv');
    if (fx.tiltInvert) notes.push('TiltInv');

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(String(idx + 1), 16, ty + 4.7);
    doc.text(pdfSafeText(fx.name).slice(0, 26), 24, ty + 4.7);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const modelStr = fx.manufacturer ? `${fx.model} (${fx.manufacturer})` : fx.model;
    doc.text(pdfSafeText(modelStr).slice(0, 28), 72, ty + 4.7);
    doc.text(grpLabel, 120, ty + 4.7);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(3, 105, 161);
    doc.text(
      `${String(fx.dmxStart).padStart(3, '0')}-${String(endCh).padStart(3, '0')}`,
      140,
      ty + 4.7,
    );

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(`${fx.channelCount}ch`, 162, ty + 4.7);
    doc.text(notes.join(',') || '-', 174, ty + 4.7);
    ty += 6.8;
  });

  // ==========================
  // PAGE 3: DETAILED CHANNEL MAPS PER MODEL
  // ==========================
  doc.addPage();
  addPageHeader(doc, 'Mapa de Canais por Modelo', doc.getNumberOfPages(), appVersion);

  let cy = 27;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('5. Mapa Detalhado de Canais DMX por Equipamento', 14, cy);
  cy += 6;

  // Group fixtures by model+channelCount signature so each distinct model profile prints cleanly
  const modelMap = new Map<string, {sample: Fixture; units: Fixture[]}>();
  fixtures.forEach((fx) => {
    const key = `${fx.model}__${fx.channelCount}`;
    const existing = modelMap.get(key);
    if (existing) {
      existing.units.push(fx);
    } else {
      modelMap.set(key, {sample: fx, units: [fx]});
    }
  });

  modelMap.forEach(({sample, units}) => {
    const labels =
      sample.channelLabels && sample.channelLabels.length > 0
        ? sample.channelLabels
        : Array.from({length: sample.channelCount}, (_, i) => `Canal ${i + 1}`);
    const chLines = labels.map((lbl, i) => `CH${i + 1}: ${lbl}`);
    const formattedText = pdfSafeText(chLines.join('   |   '));
    const wrapped = doc.splitTextToSize(formattedText, 172) as string[];
    const boxHeight = 16 + wrapped.length * 4.2;

    if (cy + boxHeight > 278) {
      doc.addPage();
      addPageHeader(doc, 'Mapa de Canais (cont.)', doc.getNumberOfPages(), appVersion);
      cy = 27;
    }

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, cy, 182, boxHeight, 2.5, 2.5, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, cy, 182, boxHeight, 2.5, 2.5, 'S');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const dmxList = units.map((u) => `#${u.dmxStart}`).join(', ');
    doc.text(
      pdfSafeText(
        `${sample.model}${sample.manufacturer ? ` (${sample.manufacturer})` : ''} - ${sample.channelCount} Canais`,
      ),
      18,
      cy + 6,
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(3, 105, 161);
    doc.text(
      pdfSafeText(`Unidades (${units.length}): Enderecos DMX ${dmxList}`),
      18,
      cy + 11.2,
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(51, 65, 85);
    doc.text(wrapped, 18, cy + 16.5);

    cy += boxHeight + 4.5;
  });

  // ==========================
  // PAGE 4: LIVE CONSOLE, BLACKOUT SAFETY & ANTI-STANDBY
  // ==========================
  doc.addPage();
  addPageHeader(doc, 'Consola em Direto & Seguranca', doc.getNumberOfPages(), appVersion);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('6. Operacao da Consola em Direto, Blackout e Anti-Suspensao', 14, 27);

  doc.addImage(consoleDiagram, 'PNG', 14, 31, 182, 81);

  let sy = 120;
  const safetySections: Array<{title: string; body: string[]}> = [
    {
      title: 'A. Protecao Blackout de Seguranca (Nunca dispara luzes sem ordem)',
      body: [
        '- Arranque da App: O sistema inicia sempre em BLACKOUT (todos os 512 canais a 0).',
        '- Ativacao USB-DMX: Ao clicar em "Ligar USB-DMX" e selecionar a porta COM, o BLACKOUT e forcado imediatamente antes de enviar qualquer trama DMX.',
        '- Restauro de Backup (.json): Mesmo que o ficheiro de backup tenha sido gravado com luzes ligadas, ao carregar o backup a consola ativa automaticamente o BLACKOUT.',
        '- Para acender as luzes em palco: Desligue o botao vermelho BLACKOUT no centro da consola.',
      ],
    },
    {
      title: 'B. Botoes de Presets (Modo Ligar / Desligar)',
      body: [
        '- 1o Clique num Preset: Ativa o preset selecionado (Move FX, Color FX, Dimmer e BPM).',
        '- 2o Clique no mesmo Preset ativo: Desliga o preset e fecha o dimmer geral, Move FX, Color FX e Beam FX de forma limpa sem deixar luzes presas acesas.',
      ],
    },
    {
      title: 'C. Funcionamento Continuo ao Minimizar ou Portatil em Standby',
      body: [
        '- A aplicacao usa Web Worker dedicado em segundo plano + Screen Wake Lock + Web Lock para continuar a calcular e enviar tramas USB-DMX mesmo se minimizar a janela do browser.',
        '- Recomendacao Windows (Espetaculo ao vivo): Em Definicoes do Windows -> Energia e Bateria -> "Quando ligado a corrente", definir Ecra = Nunca (ou 30 min) e Suspensao = Nunca, garantindo que o USB do Windows nao desliga a alimentacao da porta FTDI.',
      ],
    },
    {
      title: 'D. Audio & Beat Sync + Rede Offline Tablet',
      body: [
        '- Audio & Beat: Permite usar o microfone/placa de som do portatil ou o sintetizador BPM interno para sincronizar o ritmo das luzes sem internet.',
        '- Tablet via Wi-Fi sem internet: Abrir no Tablet o link http://<IP-DO-PORTATIL>:3000/?room=MAIN-SHOW&mode=tablet. Todos os faders, Color Pad e Presets sincronizam em tempo real.',
      ],
    },
  ];

  safetySections.forEach((sec) => {
    doc.setFillColor(248, 250, 252);
    const wrappedLines = sec.body.flatMap(
      (b) => doc.splitTextToSize(pdfSafeText(b), 174) as string[],
    );
    const h = 11 + wrappedLines.length * 4.2;
    doc.roundedRect(14, sy, 182, h, 2.5, 2.5, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, sy, 182, h, 2.5, 2.5, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(3, 105, 161);
    doc.text(pdfSafeText(sec.title), 18, sy + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.7);
    doc.setTextColor(30, 41, 59);
    doc.text(wrappedLines, 18, sy + 11.2);
    sy += h + 4;
  });

  // ==========================
  // PAGE 5: COLOR PAD, GROUPS, PRESETS & ADMIN NOTES
  // ==========================
  doc.addPage();
  addPageHeader(doc, 'Color Pad, Presets & Notas', doc.getNumberOfPages(), appVersion);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('7. Color Pad: 14 Cores & Grupos (Wash, Wash 2, Beams, Barras, Barra Rotativa)', 14, 27);

  doc.addImage(padDiagram, 'PNG', 14, 31, 182, 73);

  let py = 112;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(pdfSafeText(`8. Presets Guardados (${presets.length}) & Banks (${banks.length})`), 14, py);
  py += 5;

  const presetSummary = presets
    .slice(0, 12)
    .map((p, idx) => `${idx + 1}. ${p.name} (${p.bpm} BPM, Dimmer ${p.masterDimmer}%)`)
    .join('   |   ');
  const presetLines = doc.splitTextToSize(
    pdfSafeText(presetSummary || 'Sem presets registados.'),
    174,
  ) as string[];

  const bankSummary = banks
    .slice(0, 8)
    .map((b) => `${b.name} (${b.scenes.length} scenes)`)
    .join('   |   ');
  const bankLines = doc.splitTextToSize(
    pdfSafeText(`Banks: ${bankSummary || 'Nenhum bank.'}`),
    174,
  ) as string[];

  const pbHeight = 14 + (presetLines.length + bankLines.length) * 4.3;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, py, 182, pbHeight, 2.5, 2.5, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, py, 182, pbHeight, 2.5, 2.5, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(30, 41, 59);
  doc.text(presetLines, 18, py + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(3, 105, 161);
  doc.text(bankLines, 18, py + 9 + presetLines.length * 4.3);

  py += pbHeight + 8;

  // Custom Editable Notes section (updatable from Admin Settings)
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('9. Notas Tecnicas do Espetaculo (Editaveis em Definicoes -> Administrador)', 14, py);
  py += 5;

  const notesText = pdfSafeText(
    config.customNotes?.trim() || DEFAULT_MANUAL_CONFIG.customNotes,
  );
  const notesLines = doc.splitTextToSize(notesText, 174) as string[];
  const notesHeight = Math.max(26, 12 + notesLines.length * 4.6);

  doc.setFillColor(254, 252, 232);
  doc.roundedRect(14, py, 182, notesHeight, 3, 3, 'F');
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(14, py, 182, notesHeight, 3, 3, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  doc.text(notesLines, 18, py + 7.5);

  const safeSlug = (config.venueName || 'LightViana')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const filename = `Manual-Utilizador-${safeSlug || 'LightViana'}-${appVersion}-${dateSlug}.pdf`;
  doc.save(filename);

  return {
    filename,
    updatedAt: now.toISOString(),
  };
}
