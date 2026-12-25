import {useMemo, useState} from 'react';
import {
  AlertCircle,
  Cable,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildForgePdfReportBytes,
  exportForgeFixture,
  FORGE_CATEGORIES,
  FORGE_CHANNEL_TYPES,
  FORGE_EXPORT_FORMATS,
  FORGE_SAMPLE_FIXTURES,
  ForgeChannel,
  ForgeChannelType,
  ForgeExportFormat,
  ForgeFixture,
  forgeFixtureToLightVianaFixture,
  importForgeFixtureFile,
} from '../engine/fixtureForge';
import {useLanguage} from '../i18n/LanguageContext';
import type {Fixture} from '../types/dmx';
import {postAiJson} from '../utils/aiApiClient';

interface FixtureForgeStudioProps {
  nextFreeAddress: number;
  onPatchFixture: (fixture: Fixture) => void;
  apiBaseUrl?: string;
}

function getChannelTypeStyle(type: ForgeChannelType): string {
  switch (type) {
    case 'Dimmer':
      return 'border-amber-400/35 bg-amber-400/10 text-amber-300';
    case 'Color':
      return 'border-pink-400/35 bg-pink-400/10 text-pink-300';
    case 'Pan':
    case 'Tilt':
      return 'border-sky-400/35 bg-sky-400/10 text-sky-300';
    case 'Beam':
    case 'Gobo':
    case 'Strobe':
      return 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300';
    default:
      return 'border-slate-400/30 bg-slate-400/10 text-slate-300';
  }
}

export function FixtureForgeStudio({
  nextFreeAddress,
  onPatchFixture,
  apiBaseUrl = '',
}: FixtureForgeStudioProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';

  const [fixture, setFixture] = useState<ForgeFixture>(() =>
    structuredClone(FORGE_SAMPLE_FIXTURES[0]),
  );
  const [activeModeIndex, setActiveModeIndex] = useState(0);
  const [sourceTab, setSourceTab] = useState<'manual' | 'convert'>('manual');
  const [manualText, setManualText] = useState('');
  const [manualFile, setManualFile] = useState<{
    name: string;
    base64?: string;
    text?: string;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const [exportFormat, setExportFormat] = useState<ForgeExportFormat>('ofv');
  const [copied, setCopied] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    type: 'ok' | 'err';
    message: string;
  } | null>(null);

  const safeModeIndex = Math.min(
    activeModeIndex,
    Math.max(0, fixture.modes.length - 1),
  );
  const activeMode = fixture.modes[safeModeIndex] ?? fixture.modes[0];
  const channels = activeMode?.channels ?? [];

  const exportedOutput = useMemo(
    () => exportForgeFixture(fixture, exportFormat, safeModeIndex),
    [fixture, exportFormat, safeModeIndex],
  );

  const showNotice = (type: 'ok' | 'err', message: string) => {
    setStatusNotice({type, message});
  };

  const handleManualFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showNotice(
        'err',
        isPt
          ? 'O ficheiro excede o limite de 10 MB.'
          : 'File exceeds the 10 MB limit.',
      );
      return;
    }

    const reader = new FileReader();
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      reader.onload = () => {
        const base64 = String(reader.result ?? '').split(',')[1] ?? '';
        setManualFile({name: file.name, base64});
        showNotice(
          'ok',
          isPt
            ? `Manual PDF carregado: ${file.name}`
            : `PDF manual loaded: ${file.name}`,
        );
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        const text = String(reader.result ?? '');
        setManualFile({name: file.name, text});
        setManualText(text);
        showNotice(
          'ok',
          isPt
            ? `Manual carregado: ${file.name}`
            : `Manual loaded: ${file.name}`,
        );
      };
      reader.readAsText(file);
    }
  };

  const handleGenerateFromManual = async () => {
    if (!manualFile?.base64 && !manualText.trim()) {
      showNotice(
        'err',
        isPt
          ? 'Carrega um manual PDF/TXT ou cola a tabela de canais DMX.'
          : 'Upload a PDF/TXT manual or paste a DMX channel table first.',
      );
      return;
    }

    setIsGenerating(true);
    setStatusNotice(null);
    try {
      const result = await postAiJson<ForgeFixture>(
        '/api/ai/parse-fixture-manual',
        {
          ...(manualText.trim() ? {manualText: manualText.trim()} : {}),
          ...(manualFile?.base64 ? {pdfBase64: manualFile.base64} : {}),
          ...(manualFile?.name ? {filename: manualFile.name} : {}),
        },
        apiBaseUrl,
      );

      if (result.networkError) {
        throw new Error(
          isPt
            ? 'O servidor LightViana com ligação à internet é necessário para ler manuais com IA.'
            : 'An active LightViana server with internet access is required to parse manuals with AI.',
        );
      }

      if (!result.ok) {
        if (result.data.code === 'GEMINI_API_KEY_MISSING') {
          throw new Error(
            isPt
              ? 'GEMINI_API_KEY não está configurada no servidor. Configura a chave para ler manuais com IA.'
              : 'GEMINI_API_KEY is not configured on the server.',
          );
        }
        throw new Error(
          result.data.error ||
            (isPt ? 'Erro ao processar manual.' : 'Failed to parse manual.'),
        );
      }

      const data = result.data as ForgeFixture;
      setFixture(data);
      setActiveModeIndex(0);
      showNotice(
        'ok',
        isPt
          ? `Fixture "${data.manufacturer} ${data.model}" gerada com sucesso.`
          : `Fixture "${data.manufacturer} ${data.model}" generated successfully.`,
      );
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error
          ? err.message
          : isPt
            ? 'Erro ao processar manual.'
            : 'Failed to process manual.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportExistingFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = importForgeFixtureFile(String(reader.result ?? ''), file.name);
        setFixture(parsed);
        setActiveModeIndex(0);
        showNotice(
          'ok',
          isPt
            ? `Fixture importada: ${parsed.manufacturer} ${parsed.model}`
            : `Fixture imported: ${parsed.manufacturer} ${parsed.model}`,
        );
      } catch {
        showNotice(
          'err',
          isPt
            ? 'Não foi possível ler este ficheiro de fixture.'
            : 'Could not read this fixture file.',
        );
      }
    };
    reader.readAsText(file);
  };

  const updateChannels = (nextChannels: ForgeChannel[]) => {
    setFixture((prev) => ({
      ...prev,
      modes: prev.modes.map((m, idx) =>
        idx === safeModeIndex ? {...m, channels: nextChannels} : m,
      ),
    }));
  };

  const updateChannelField = <K extends keyof ForgeChannel>(
    rowIdx: number,
    key: K,
    val: ForgeChannel[K],
  ) => {
    updateChannels(
      channels.map((ch, idx) => (idx === rowIdx ? {...ch, [key]: val} : ch)),
    );
  };

  const handleAddChannel = () => {
    const num = channels.length + 1;
    updateChannels([
      ...channels,
      {
        number: num,
        name: `Canal ${num}`,
        type: 'Dimmer',
        defaultValue: 0,
        capabilities: [{min: 0, max: 255, label: '0% - 100%'}],
      },
    ]);
  };

  const handleRemoveChannel = (rowIdx: number) => {
    updateChannels(
      channels
        .filter((_, idx) => idx !== rowIdx)
        .map((ch, idx) => ({...ch, number: idx + 1})),
    );
  };

  const handleAddMode = () => {
    const idx = fixture.modes.length;
    setFixture((prev) => ({
      ...prev,
      modes: [
        ...prev.modes,
        {
          name: `Modo ${idx + 1}`,
          channels: [
            {
              number: 1,
              name: 'Dimmer',
              type: 'Dimmer',
              defaultValue: 0,
              capabilities: [{min: 0, max: 255, label: '0% - 100%'}],
            },
          ],
        },
      ],
    }));
    setActiveModeIndex(idx);
  };

  const handleDownloadFixture = () => {
    const blob = new Blob([exportedOutput.content], {
      type: exportedOutput.mimeType,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportedOutput.filename;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(
      'ok',
      isPt
        ? `Ficheiro ${exportedOutput.filename} transferido.`
        : `File ${exportedOutput.filename} downloaded.`,
    );
  };

  const handleDownloadPdfReport = () => {
    try {
      const {bytes, filename} = buildForgePdfReportBytes(fixture);
      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/pdf',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showNotice(
        'ok',
        isPt
          ? 'Relatório PDF transferido com todos os modos da fixture.'
          : 'PDF report downloaded with all fixture modes.',
      );
    } catch {
      showNotice(
        'err',
        isPt
          ? 'Não foi possível gerar o relatório PDF.'
          : 'Failed to generate PDF report.',
      );
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(exportedOutput.content);
      setCopied(true);
      showNotice(
        'ok',
        isPt
          ? 'Código copiado para a área de transferência.'
          : 'Code copied to clipboard.',
      );
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-secure context
    }
  };

  const handlePatchToLightViana = () => {
    const chCount = Math.max(1, channels.length);
    if (nextFreeAddress + chCount - 1 > 512) {
      showNotice(
        'err',
        isPt
          ? `Sem espaço suficiente no Universo 1 (precisa de ${chCount}ch a partir do CH ${nextFreeAddress}).`
          : `Insufficient DMX space in Universe 1 (needs ${chCount}ch from CH ${nextFreeAddress}).`,
      );
      return;
    }
    const created = forgeFixtureToLightVianaFixture(
      fixture,
      safeModeIndex,
      nextFreeAddress,
    );
    onPatchFixture(created);
    showNotice(
      'ok',
      isPt
        ? `"${created.name}" (${created.channelCount}ch) endereçado no CH ${String(nextFreeAddress).padStart(3, '0')} do LightViana.`
        : `"${created.name}" (${created.channelCount}ch) patched at CH ${String(nextFreeAddress).padStart(3, '0')}.`,
    );
  };

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0F1522] px-4 py-3">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            FixtureForge DMX
          </h2>
          <p className="text-xs text-slate-400">
            {isPt
              ? 'Estúdio de fixtures · Leitor de manuais & conversor OFV.json / SSL2 / QXF / GDTF'
              : 'Fixture studio · Manual reader & OFV.json / SSL2 / QXF / GDTF converter'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label
            htmlFor="forge-preset-select"
            className="text-xs text-slate-400 whitespace-nowrap"
          >
            {isPt ? 'Fixtures de exemplo:' : 'Sample fixtures:'}
          </label>
          <select
            id="forge-preset-select"
            value={`${fixture.manufacturer}::${fixture.model}`}
            onChange={(e) => {
              const found = FORGE_SAMPLE_FIXTURES.find(
                (item) => `${item.manufacturer}::${item.model}` === e.target.value,
              );
              if (found) {
                setFixture(structuredClone(found));
                setActiveModeIndex(0);
                setStatusNotice(null);
              }
            }}
            className="h-9 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-teal-400 focus:outline-none"
          >
            {!FORGE_SAMPLE_FIXTURES.some(
              (item) =>
                `${item.manufacturer}::${item.model}` ===
                `${fixture.manufacturer}::${fixture.model}`,
            ) && (
              <option value={`${fixture.manufacturer}::${fixture.model}`}>
                {fixture.manufacturer} — {fixture.model}
              </option>
            )}
            {FORGE_SAMPLE_FIXTURES.map((item) => (
              <option
                key={`${item.manufacturer}-${item.model}`}
                value={`${item.manufacturer}::${item.model}`}
              >
                {item.manufacturer} — {item.model}
              </option>
            ))}
          </select>

          <a
            href="https://beam-manual-to-fixture.lovable.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#151D2E] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/50 hover:text-white whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5 text-teal-400" />
            <span>{isPt ? 'Abrir Web' : 'Open Web'}</span>
          </a>
        </div>
      </section>

      {statusNotice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            statusNotice.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {statusNotice.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{statusNotice.message}</span>
        </div>
      )}

      {/* Workspace Summary */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {isPt ? 'Área de trabalho' : 'Workspace'}
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold text-white">
            {fixture.model || (isPt ? 'Nova fixture' : 'New fixture')}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {fixture.manufacturer} <span className="mx-1.5 text-slate-600">/</span>{' '}
            {fixture.category}
          </p>
        </div>

        <dl className="flex gap-8 border-l border-white/10 pl-6">
          <div>
            <dt className="text-xs text-slate-400">
              {isPt ? 'Modos' : 'Modes'}
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-xl font-semibold text-white">
              {String(fixture.modes.length).padStart(2, '0')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">
              {isPt ? 'Canais ativos' : 'Active channels'}
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-xl font-semibold text-teal-400">
              {String(channels.length).padStart(2, '0')}
            </dd>
          </div>
        </dl>
      </div>

      {/* Source Tabs: Manual DMX vs Importar Fixture */}
      <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0F1522]">
        <div className="flex border-b border-white/10">
          <button
            type="button"
            onClick={() => setSourceTab('manual')}
            className={`inline-flex items-center gap-2 border-b-2 px-5 py-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              sourceTab === 'manual'
                ? 'border-teal-400 text-teal-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>{isPt ? 'Manual DMX' : 'DMX Manual'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSourceTab('convert')}
            className={`inline-flex items-center gap-2 border-b-2 px-5 py-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              sourceTab === 'convert'
                ? 'border-teal-400 text-teal-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>{isPt ? 'Importar fixture' : 'Import fixture'}</span>
          </button>
        </div>

        {sourceTab === 'manual' ? (
          <div className="grid gap-4 p-4 lg:grid-cols-2">
            <div className="flex flex-col justify-between gap-4 rounded-lg border border-dashed border-white/15 bg-[#0B101B] p-4">
              <div>
                <p className="text-sm font-medium text-white">
                  {isPt ? 'Manual do equipamento' : 'Equipment manual'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {isPt
                    ? 'PDF, TXT, Markdown ou CSV · Até 10 MB'
                    : 'PDF, TXT, Markdown or CSV · Up to 10 MB'}
                </p>
              </div>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#151D2E] px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-teal-400/50 hover:text-white">
                <FileText className="h-4 w-4 text-teal-400" />
                <span className="truncate">
                  {manualFile?.name ??
                    (isPt
                      ? 'Selecionar ficheiro PDF / TXT'
                      : 'Select PDF / TXT file')}
                </span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md,.csv"
                  onChange={handleManualFileSelect}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col gap-3">
              <textarea
                rows={4}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={
                  isPt
                    ? 'Ou cola aqui a tabela de canais DMX do manual (ex: CH1 Pan, CH2 Tilt, CH3 Dimmer, CH4 Strobe 0-9 Off / 10-255 Slow-Fast...)'
                    : 'Or paste the DMX channel table here (e.g. CH1 Pan, CH2 Tilt, CH3 Dimmer, CH4 Strobe 0-9 Off / 10-255 Slow-Fast...)'
                }
                className="w-full rounded-lg border border-white/10 bg-[#0B101B] p-3 font-mono-tabular text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleGenerateFromManual()}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-teal-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>
                    {isGenerating
                      ? isPt
                        ? 'A analisar manual...'
                        : 'Analyzing manual...'
                      : isPt
                        ? 'Gerar fixture'
                        : 'Generate fixture'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm font-medium text-white">
              {isPt
                ? 'Importa um ficheiro de fixture existente para converter'
                : 'Import an existing fixture file to convert'}
            </p>
            <p className="text-xs text-slate-400">
              {isPt ? 'Suporta ' : 'Supports '}
              <span className="font-mono-tabular text-slate-300">.ofv.json</span>,{' '}
              <span className="font-mono-tabular text-slate-300">.json</span> (OFL),{' '}
              <span className="font-mono-tabular text-slate-300">.ssl2</span>,{' '}
              <span className="font-mono-tabular text-slate-300">.qxf</span> (QLC+),{' '}
              <span className="font-mono-tabular text-slate-300">.xml</span> (GDTF){' '}
              {isPt ? 'e' : 'and'}{' '}
              <span className="font-mono-tabular text-slate-300">.csv</span>.
            </p>
            <label className="mt-1 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-teal-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-300">
              <Upload className="h-4 w-4" />
              <span>
                {isPt
                  ? 'Escolher ficheiro de fixture'
                  : 'Choose fixture file'}
              </span>
              <input
                type="file"
                accept=".json,.ssl2,.qxf,.xml,.csv"
                onChange={handleImportExistingFile}
                className="hidden"
              />
            </label>
          </div>
        )}
      </section>

      {/* Equipment Metadata */}
      <section className="rounded-xl border border-white/10 bg-[#0F1522] p-4">
        <div className="mb-3.5 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-teal-400" />
          <h3 className="text-sm font-semibold text-white">
            {isPt ? 'Dados do equipamento' : 'Equipment details'}
          </h3>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            <span>{isPt ? 'Marca / Fabricante' : 'Brand / Manufacturer'}</span>
            <input
              type="text"
              value={fixture.manufacturer}
              onChange={(e) =>
                setFixture((prev) => ({...prev, manufacturer: e.target.value}))
              }
              className="h-9 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-teal-400 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            <span>{isPt ? 'Modelo do Equipamento' : 'Fixture Model'}</span>
            <input
              type="text"
              value={fixture.model}
              onChange={(e) =>
                setFixture((prev) => ({...prev, model: e.target.value}))
              }
              className="h-9 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-teal-400 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            <span>{isPt ? 'Categoria' : 'Category'}</span>
            <select
              value={fixture.category}
              onChange={(e) =>
                setFixture((prev) => ({...prev, category: e.target.value}))
              }
              className="h-9 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-teal-400 focus:outline-none"
            >
              {FORGE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            <span>{isPt ? 'Potência (W)' : 'Power (W)'}</span>
            <input
              type="number"
              min={0}
              value={fixture.powerWatts ?? ''}
              onChange={(e) =>
                setFixture((prev) => {
                  const next = {...prev};
                  if (e.target.value) {
                    next.powerWatts = Number(e.target.value);
                  } else {
                    delete next.powerWatts;
                  }
                  return next;
                })
              }
              className="h-9 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 font-mono-tabular text-xs text-white focus:border-teal-400 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            <span>{isPt ? 'Peso (kg)' : 'Weight (kg)'}</span>
            <input
              type="number"
              min={0}
              step="0.1"
              value={fixture.weightKg ?? ''}
              onChange={(e) =>
                setFixture((prev) => {
                  const next = {...prev};
                  if (e.target.value) {
                    next.weightKg = Number(e.target.value);
                  } else {
                    delete next.weightKg;
                  }
                  return next;
                })
              }
              className="h-9 rounded-lg border border-white/10 bg-[#0B101B] px-2.5 font-mono-tabular text-xs text-white focus:border-teal-400 focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* DMX Modes & Channels Table */}
      <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0F1522]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Cable className="h-4 w-4 text-teal-400" />
            <h3 className="mr-2 text-sm font-semibold text-white">
              {isPt ? 'Modos e canais DMX' : 'DMX modes & channels'}
            </h3>

            {fixture.modes.map((m, idx) => (
              <button
                key={`${m.name}-${idx}`}
                type="button"
                onClick={() => setActiveModeIndex(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  idx === safeModeIndex
                    ? 'bg-teal-400 font-semibold text-slate-950'
                    : 'bg-[#151D2E] text-slate-300 hover:text-white'
                }`}
              >
                {m.name} ({m.channels.length}ch)
              </button>
            ))}

            <button
              type="button"
              onClick={handleAddMode}
              className="inline-flex items-center gap-1 rounded-md border border-dashed border-white/20 px-2.5 py-1 text-xs text-slate-300 hover:border-teal-400/50 hover:text-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isPt ? 'Modo' : 'Mode'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddChannel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-teal-400/50 hover:text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-teal-400" />
            <span>{isPt ? 'Adicionar canal' : 'Add channel'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#0B101B] uppercase text-slate-400">
                <th className="w-16 px-4 py-2.5 font-mono-tabular">CH</th>
                <th className="px-4 py-2.5">
                  {isPt ? 'Função / Canal' : 'Function / Channel'}
                </th>
                <th className="w-36 px-4 py-2.5">{isPt ? 'Tipo' : 'Type'}</th>
                <th className="w-24 px-4 py-2.5 font-mono-tabular">
                  {isPt ? 'Padrão' : 'Default'}
                </th>
                <th className="px-4 py-2.5">
                  {isPt ? 'Faixas DMX (0–255)' : 'DMX Ranges (0–255)'}
                </th>
                <th className="w-12 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {channels.map((ch, rowIdx) => (
                <tr key={`${ch.number}-${rowIdx}`} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2 font-mono-tabular font-semibold text-teal-400">
                    {String(ch.number).padStart(2, '0')}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      value={ch.name}
                      onChange={(e) =>
                        updateChannelField(rowIdx, 'name', e.target.value)
                      }
                      aria-label={`Channel ${ch.number} name`}
                      className="w-full min-w-36 rounded border border-transparent bg-transparent px-2 py-1 text-xs text-white focus:border-teal-400 focus:bg-[#0B101B] focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <select
                      value={ch.type}
                      onChange={(e) =>
                        updateChannelField(
                          rowIdx,
                          'type',
                          e.target.value as ForgeChannelType,
                        )
                      }
                      aria-label={`Channel ${ch.number} type`}
                      className={`rounded border px-2 py-1 text-xs font-medium focus:outline-none ${getChannelTypeStyle(
                        ch.type,
                      )}`}
                    >
                      {FORGE_CHANNEL_TYPES.map((ct) => (
                        <option
                          key={ct}
                          value={ct}
                          className="bg-[#0F1522] text-white"
                        >
                          {ct}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      max={255}
                      value={ch.defaultValue}
                      onChange={(e) =>
                        updateChannelField(
                          rowIdx,
                          'defaultValue',
                          Math.max(0, Math.min(255, Number(e.target.value) || 0)),
                        )
                      }
                      aria-label={`Channel ${ch.number} default`}
                      className="w-16 rounded border border-white/10 bg-[#0B101B] px-2 py-1 font-mono-tabular text-xs text-white focus:border-teal-400 focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1.5">
                      {ch.capabilities.map((cap, capIdx) => (
                        <span
                          key={`${cap.min}-${cap.max}-${capIdx}`}
                          className="inline-flex items-center gap-1 rounded bg-[#151D2E] px-2 py-0.5 font-mono-tabular text-[11px] text-slate-200"
                        >
                          <span className="text-slate-400">
                            {String(cap.min).padStart(3, '0')}-
                            {String(cap.max).padStart(3, '0')}
                          </span>
                          <span className="font-sans">{cap.label}</span>
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveChannel(rowIdx)}
                      aria-label={`Remove channel ${ch.number}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export & Report */}
      <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0F1522]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FORGE_EXPORT_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setExportFormat(fmt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  exportFormat === fmt.id
                    ? 'bg-teal-400 font-semibold text-slate-950'
                    : 'bg-[#151D2E] text-slate-300 hover:text-white'
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePatchToLightViana}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {isPt
                  ? `Endereçar no LightViana (CH ${String(nextFreeAddress).padStart(3, '0')})`
                  : `Patch to LightViana (CH ${String(nextFreeAddress).padStart(3, '0')})`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdfReport}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B101B] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/50 hover:text-white whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5 text-teal-400" />
              <span>
                {isPt ? 'Baixar relatório PDF' : 'Download PDF report'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>{copied ? (isPt ? 'Copiado' : 'Copied') : isPt ? 'Copiar' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadFixture}
              title={exportedOutput.filename}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-teal-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-300 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isPt ? 'Baixar fixture' : 'Download fixture'}</span>
            </button>
          </div>
        </div>

        <pre className="max-h-72 overflow-auto bg-[#090C12] p-4 font-mono-tabular text-xs leading-relaxed text-slate-300">
          <code>{exportedOutput.content}</code>
        </pre>
      </section>
    </div>
  );
}
