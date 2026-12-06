import { useEffect, useState } from 'react';
import { Database, ExternalLink, KeyRound, Music2, RefreshCw, Save, ShieldCheck, Palette } from 'lucide-react';
import type { AIProvider, AppSettings } from '../../shared/types';
import { GoldButton, GrimoireCard, SectionHeading, SecondaryButton, inputClass, labelClass } from '../components/GrimoireUI';

type Notice = { text: string; error?: boolean } | null;

const providerDetails: Record<AIProvider, { label: string; keyUrl: string; keyLink: string }> = {
  google: {
    label: 'Google Gemini',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    keyLink: 'Obter chave no Google AI Studio',
  },
  claude: {
    label: 'Claude',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyLink: 'Obter chave no console Anthropic',
  },
  groq: {
    label: 'Groq',
    keyUrl: 'https://console.groq.com/keys',
    keyLink: 'Obter chave no console Groq',
  },
};

export function SettingsPage({
  onNotify,
  onAiKeyStatusChange,
}: {
  onNotify: (message: string, tone?: 'success' | 'error') => void;
  onAiKeyStatusChange?: (configured: boolean) => void;
}) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [models, setModels] = useState<Array<{ id: string; label: string }>>([]);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState('');
  const [aiStatus, setAiStatus] = useState<Notice>(null);
  const [musicStatus, setMusicStatus] = useState<Notice>(null);
  const selectedProvider = settings?.aiProvider;
  const [diagnostics, setDiagnostics] = useState<{
    databaseIntegrity: string;
    schemaVersion: number;
    protectedStorageAvailable: boolean;
    dataDirectoryWritable: boolean;
  } | null>(null);

  const refresh = async (): Promise<AppSettings> => {
    const nextSettings = await window.rpgApi.settings.get();
    setSettings(nextSettings);
    document.documentElement.dataset.theme = nextSettings.theme;
    return nextSettings;
  };
  useEffect(() => {
    void refresh().catch((error) => onNotify(String(error), 'error'));
  }, []);
  useEffect(() => {
    if (!selectedProvider) return;
    void window.rpgApi.ai.models(selectedProvider).then(setModels).catch((error) => onNotify(String(error), 'error'));
  }, [selectedProvider, onNotify]);

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try { await action(); } catch (error) { onNotify(error instanceof Error ? error.message : String(error), 'error'); }
    finally { setBusy(''); }
  };

  if (!settings) return <div className="py-20 text-center text-sm text-[#a99b84]">Carregando configurações locais…</div>;
  const provider = settings.aiProvider;
  const providerInfo = providerDetails[provider];
  const model = settings.aiModels[provider];
  const keyConfigured = settings.configuredProviders[provider];
  return <div>
    <SectionHeading title="Configurações" subtitle="Integrações, dados locais e preferências do RPG Music Forge." />
    <div className="space-y-5">
      <GrimoireCard className="p-6">
        <div className="mb-5 flex items-center gap-3"><KeyRound className="h-5 w-5 text-[#d8b162]" /><div><h2 className="font-display text-lg">Inteligência Artificial</h2><p className="text-xs text-[#9d917e]">A chave é guardada no processo principal, protegida pelo sistema operacional.</p></div></div>
        <label className={labelClass}>Provedor de IA</label>
        <select
          className={`${inputClass} mt-2`}
          value={provider}
          onChange={(event) => {
            const nextProvider = event.target.value as AIProvider;
            setApiKey('');
            setAiStatus(null);
            setSettings({
              ...settings,
              aiProvider: nextProvider,
            });
          }}
        >
          <option value="google">Google Gemini</option>
          <option value="claude">Claude</option>
          <option value="groq">Groq</option>
        </select>
        <label className={`${labelClass} mt-4 block`}>Modelo {providerInfo.label}</label>
        <select className={`${inputClass} mt-2`} value={model} onChange={(event) => setSettings({ ...settings, aiModels: { ...settings.aiModels, [provider]: event.target.value } })}>
          {models.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}
        </select>
        <label className={`${labelClass} mt-4 block`}>Chave de API {keyConfigured && <span className="font-normal normal-case text-emerald-400">· chave salva</span>}</label>
        <input className={`${inputClass} mt-2`} type="password" autoComplete="new-password" placeholder={keyConfigured ? 'Deixe vazio para manter a chave salva' : `Cole sua chave ${providerInfo.label}`} value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
        <p className="mt-2 rounded-md border border-amber-800/40 bg-amber-950/20 p-3 text-xs leading-5 text-[#d7cbb8]">
          <span className="font-semibold text-amber-200">! Como obter a chave:</span> acesse a página oficial do provedor, crie uma chave de API e cole-a aqui. A chave fica criptografada neste computador e não é enviada ao chat.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><a className="inline-flex items-center gap-1 text-xs text-[#d8b162] hover:underline" href={providerInfo.keyUrl} target="_blank" rel="noreferrer">{providerInfo.keyLink} <ExternalLink className="h-3 w-3" /></a><div className="flex gap-2"><SecondaryButton disabled={!!busy} onClick={() => void run('ai-test', async () => { const result = await window.rpgApi.ai.testConnection({ provider, apiKey: apiKey || undefined, model }); setAiStatus({ text: result.message, error: !result.ok }); })}>{busy === 'ai-test' ? 'Testando…' : 'Testar conexão'}</SecondaryButton><GoldButton disabled={!!busy} onClick={() => void run('ai-save', async () => { await window.rpgApi.settings.save({ aiProvider: provider, aiModel: model, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) }); setApiKey(''); const updated = await refresh(); onAiKeyStatusChange?.(updated.configuredProviders[updated.aiProvider]); onNotify(`${providerInfo.label} configurado.`); })}><Save className="h-4 w-4" /> Salvar</GoldButton></div></div>
        {aiStatus && <p className={`mt-3 text-sm ${aiStatus.error ? 'text-red-300' : 'text-emerald-300'}`}>{aiStatus.text}</p>}
      </GrimoireCard>

      <GrimoireCard className="p-6">
        <div className="mb-3 flex items-center gap-3"><Music2 className="h-5 w-5 text-[#d8b162]" /><div><h2 className="font-display text-lg">Catálogo Musical</h2><p className="text-xs text-[#9d917e]">MusicBrainz com contingência Apple/iTunes · sem login · limites respeitados.</p></div></div>
        <p className="text-sm text-[#c2b8a7]">MusicBrainz fornece metadados abertos (CC0) e capas do Cover Art Archive. Se estiver fora do ar, buscamos artistas e faixas no catálogo Apple e mostramos links para a loja; capas Apple não são exibidas.</p>
        <div className="mt-4 flex items-center justify-between gap-3"><a className="text-xs text-[#d8b162] hover:underline" href="https://musicbrainz.org/doc/MusicBrainz_API" target="_blank" rel="noreferrer">Documentação do provedor</a><SecondaryButton disabled={!!busy} onClick={() => void run('music-test', async () => { const result = await window.rpgApi.music.testConnection(); setMusicStatus({ text: result.message, error: !result.ok }); })}><RefreshCw className="h-4 w-4" /> {busy === 'music-test' ? 'Testando…' : 'Testar catálogo'}</SecondaryButton></div>
        {musicStatus && <p className={`mt-3 text-sm ${musicStatus.error ? 'text-red-300' : 'text-emerald-300'}`}>{musicStatus.text}</p>}
      </GrimoireCard>

      <GrimoireCard className="p-6">
        <div className="mb-4 flex items-center gap-3"><Database className="h-5 w-5 text-[#d8b162]" /><div><h2 className="font-display text-lg">Aplicativo e dados</h2><p className="text-xs text-[#9d917e]">Banco SQLite local, backups e diagnóstico básico.</p></div></div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-64 flex-1"><label className={labelClass}><Palette className="mr-1 inline h-3.5 w-3.5" /> Tema da aplicação</label><select className={`${inputClass} mt-2`} value={settings.theme} onChange={(e) => { const theme = e.target.value as AppSettings['theme']; setSettings({ ...settings, theme }); document.documentElement.dataset.theme = theme; }}><option value="dark_grimoire">Grimório Escuro</option><option value="obsidian_parchment">Obsidiana e Pergaminho</option></select></div>
          <SecondaryButton disabled={!!busy} onClick={() => void run('theme-save', async () => { await window.rpgApi.settings.save({ theme: settings.theme }); onNotify('Tema salvo.'); })}><Save className="h-4 w-4" /> Salvar tema</SecondaryButton>
        </div>
        <div className="rounded-lg border border-[#332d24] bg-[#171512] p-3"><p className="text-xs text-[#8e826e]">Diretório de dados</p><p className="mt-1 break-all text-sm text-[#e4d9c5]">{settings.dataDir}</p></div>
        <div className="mt-4 flex flex-wrap gap-2"><SecondaryButton disabled={!!busy} onClick={() => void run('backup', async () => { const file = await window.rpgApi.backup.create(); onNotify(file ? `Backup criado em ${file}` : 'Backup criado.'); })}><Database className="h-4 w-4" /> Criar backup</SecondaryButton><SecondaryButton disabled={!!busy} onClick={() => void run('restore', async () => { if (await window.rpgApi.backup.restore()) { await refresh(); onNotify('Backup restaurado.'); } })}><RefreshCw className="h-4 w-4" /> Restaurar backup</SecondaryButton><SecondaryButton disabled={!!busy} onClick={() => void window.rpgApi.settings.openDataDir()}><ExternalLink className="h-4 w-4" /> Abrir pasta</SecondaryButton></div>
        <div className="mt-4 flex items-center gap-2 text-xs text-[#9d917e]"><ShieldCheck className="h-4 w-4 text-emerald-400" /> Versão {settings.appVersion} · persistência local ativa · sem servidor local</div>
        <div className="mt-4 border-t border-[#332d24] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-sm font-medium text-[#e4d9c5]">Diagnóstico básico</h3><p className="text-xs text-[#9d917e]">Integridade SQLite, permissões locais e armazenamento protegido.</p></div>
            <SecondaryButton disabled={!!busy} onClick={() => void run('diagnostics', async () => setDiagnostics(await window.rpgApi.diagnostics.run()))}>{busy === 'diagnostics' ? 'Verificando…' : 'Executar diagnóstico'}</SecondaryButton>
          </div>
          {diagnostics && <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#bfb5a4] sm:grid-cols-2">
            <div>Integridade SQLite: <span className={diagnostics.databaseIntegrity === 'ok' ? 'text-emerald-300' : 'text-red-300'}>{diagnostics.databaseIntegrity}</span></div>
            <div>Versão do esquema: {diagnostics.schemaVersion}</div>
            <div>Diretório de dados gravável: {diagnostics.dataDirectoryWritable ? 'Sim' : 'Não'}</div>
            <div>Proteção de segredos disponível: {diagnostics.protectedStorageAvailable ? 'Sim' : 'Não'}</div>
          </dl>}
        </div>
      </GrimoireCard>
    </div>
  </div>;
}
