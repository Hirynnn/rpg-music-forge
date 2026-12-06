import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, KeyRound, Loader2 } from 'lucide-react';
import { AppLayout, type NavSection } from './layouts/AppLayout';
import { HomePage } from './pages/HomePage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CharactersPage } from './pages/CharactersPage';
import { CharacterWizardPage } from './pages/CharacterWizardPage';
import { CharacterSheetPage } from './pages/CharacterSheetPage';
import { SettingsPage } from './pages/SettingsPage';
import { GoldButton, GrimoireCard, SecondaryButton, inputClass, labelClass } from './components/GrimoireUI';
import type { AIProvider, Campaign, Character } from '../shared/types';

type AppRoute = NavSection | 'sheet';

export function RpgMusicForgeApp() {
  const [nav, setNav] = useState<AppRoute>('home');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [wizardCampaignId, setWizardCampaignId] = useState<string | null>(null);
  const [characterId, setCharacterId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiKeyMissing, setAiKeyMissing] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupApiKey, setSetupApiKey] = useState('');
  const [setupProvider, setSetupProvider] = useState<AIProvider>('google');
  const [setupModel, setSetupModel] = useState('gemini-3.8-flash');
  const [setupModels, setSetupModels] = useState<Array<{ id: string; label: string }>>([]);
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupStatus, setSetupStatus] = useState<{ text: string; error: boolean } | null>(null);

  const notify = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ text, error: tone === 'error' });
    window.setTimeout(() => setNotice(null), 5000);
  }, []);
  const refresh = useCallback(async () => {
    const [nextCampaigns, nextCharacters] = await Promise.all([window.rpgApi.campaigns.list(), window.rpgApi.characters.list()]);
    setCampaigns(nextCampaigns as Campaign[]);
    setCharacters(nextCharacters as Character[]);
  }, []);
  useEffect(() => {
    void refresh().catch((error) => notify(error instanceof Error ? error.message : String(error), 'error')).finally(() => setLoading(false));
    void window.rpgApi.settings.get().then((settings) => {
      document.documentElement.dataset.theme = settings.theme;
      setSetupProvider(settings.aiProvider);
      setSetupModel(settings.aiModels[settings.aiProvider]);
      const missingKey = !settings.configuredProviders[settings.aiProvider];
      setAiKeyMissing(missingKey);
      if (missingKey) setSetupOpen(true);
    });
  }, [refresh, notify]);

  useEffect(() => {
    void window.rpgApi.ai.models(setupProvider).then(setSetupModels).catch((error) =>
      notify(error instanceof Error ? error.message : String(error), 'error')
    );
  }, [setupProvider, notify]);

  useEffect(() => {
    if (nav !== 'settings') return;
    void window.rpgApi.settings.get().then((settings) => {
      setAiKeyMissing(!settings.configuredProviders[settings.aiProvider]);
    });
  }, [nav]);

  const saveFirstApiKey = async () => {
    const apiKey = setupApiKey.trim();
    if (!apiKey) {
      setSetupStatus({ text: 'Cole sua chave da API antes de continuar.', error: true });
      return;
    }

    setSetupBusy(true);
    setSetupStatus(null);
    try {
      const test = await window.rpgApi.ai.testConnection({ provider: setupProvider, apiKey, model: setupModel });
      if (!test.ok) {
        setSetupStatus({ text: test.message, error: true });
        return;
      }
      await window.rpgApi.settings.save({ aiProvider: setupProvider, apiKey, aiModel: setupModel });
      setAiKeyMissing(false);
      setSetupOpen(false);
      setSetupApiKey('');
      notify('Chave de IA configurada e protegida com sucesso.');
    } catch (error) {
      setSetupStatus({
        text: error instanceof Error ? error.message : 'Não foi possível salvar a chave.',
        error: true,
      });
    } finally {
      setSetupBusy(false);
    }
  };

  const newCharacter = (campaignId: string | null = null) => { setWizardCampaignId(campaignId); setNav('wizard'); };
  const openCharacter = (id: string) => { setCharacterId(id); setNav('sheet'); };

  let page;
  if (loading) page = <div className="py-24 text-center text-sm text-[#a99b84]">Abrindo a biblioteca local…</div>;
  else if (nav === 'home') page = <HomePage campaigns={campaigns} characters={characters} onNewCampaign={() => { setSelectedCampaignId(null); setNav('campaigns'); }} onNewCharacter={() => newCharacter()} onOpenCampaign={(id) => { setSelectedCampaignId(id); setNav('campaigns'); }} onOpenCharacter={openCharacter} onNavigate={setNav} />;
  else if (nav === 'campaigns') page = <CampaignsPage campaigns={campaigns} selectedCampaignId={selectedCampaignId} onSelectCampaign={setSelectedCampaignId} onRefresh={refresh} onCreateCharacterForCampaign={(id) => newCharacter(id)} onOpenCharacter={openCharacter} onNotify={notify} />;
  else if (nav === 'characters') page = <CharactersPage characters={characters} campaigns={campaigns} onOpenCharacter={openCharacter} onNewCharacter={() => newCharacter()} onRefresh={refresh} onNotify={notify} />;
  else if (nav === 'wizard') page = <CharacterWizardPage key={wizardCampaignId || 'independent'} campaigns={campaigns} initialCampaignId={wizardCampaignId} onCreatedCharacter={(id) => { void refresh(); openCharacter(id); }} onRefreshCampaigns={refresh} onNotify={notify} />;
  else if (nav === 'sheet' && characterId) page = <CharacterSheetPage characterId={characterId} onBack={() => setNav('characters')} onRefreshList={refresh} onNotify={notify} />;
  else page = <SettingsPage onNotify={notify} onAiKeyStatusChange={setAiKeyMissing} />;

  return <AppLayout activeNav={nav === 'sheet' ? 'characters' : nav} aiKeyMissing={aiKeyMissing} onNavigate={(next) => { setNav(next); if (next !== 'wizard') setWizardCampaignId(null); }}>
    {notice && <div role="status" className={`mb-4 rounded-lg border px-4 py-3 text-sm ${notice.error ? 'border-red-900 bg-red-950/50 text-red-200' : 'border-emerald-900 bg-emerald-950/40 text-emerald-200'}`}>{notice.text}</div>}
    {page}
    {setupOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
        <GrimoireCard className="w-full max-w-xl border-[#c89d4a]/55 p-6 shadow-2xl">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-amber-700/60 bg-amber-950/40 text-amber-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f4d799]">Configure sua chave de IA</h2>
              <p className="mt-2 text-sm leading-6 text-[#c6baa6]">
                Escolha um provedor para gerar personagens, histórias e talentos musicais. A chave fica protegida no computador e não é exibida no código ou nos logs.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-amber-800/40 bg-amber-950/20 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-amber-200">
              <KeyRound className="h-4 w-4" /> Como obter a chave
            </p>
            <ol className="mt-2 space-y-1 text-xs leading-5 text-[#d7cbb8]">
              <li>1. Escolha Google Gemini, Claude ou Groq abaixo.</li>
              <li>2. Abra a página oficial do provedor e crie uma chave de API.</li>
              <li>3. Copie a chave, cole abaixo e teste a conexão antes de salvar.</li>
            </ol>
            <a
              href={
                setupProvider === 'google'
                  ? 'https://aistudio.google.com/app/apikey'
                  : setupProvider === 'claude'
                    ? 'https://console.anthropic.com/settings/keys'
                    : 'https://console.groq.com/keys'
              }
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#e6c073] hover:underline"
            >
              Abrir página de chaves do {setupProvider === 'google' ? 'Google AI Studio' : setupProvider === 'claude' ? 'Claude' : 'Groq'} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-5">
            <label className={labelClass} htmlFor="first-ai-provider">Provedor de IA</label>
            <select
              id="first-ai-provider"
              className={`${inputClass} mt-2`}
              value={setupProvider}
              disabled={setupBusy}
              onChange={(event) => {
                const provider = event.target.value as AIProvider;
                setSetupProvider(provider);
                void window.rpgApi.settings.get().then((settings) => setSetupModel(settings.aiModels[provider]));
              }}
            >
              <option value="google">Google Gemini</option>
              <option value="claude">Claude</option>
              <option value="groq">Groq</option>
            </select>
            <label className={`${labelClass} mt-4 block`} htmlFor="first-ai-model">Modelo</label>
            <select
              id="first-ai-model"
              className={`${inputClass} mt-2`}
              value={setupModel}
              disabled={setupBusy}
              onChange={(event) => setSetupModel(event.target.value)}
            >
              {setupModels.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}
            </select>
            <label className={`${labelClass} mt-4 block`} htmlFor="first-ai-key">Chave de API</label>
            <input
              id="first-ai-key"
              type="password"
              autoComplete="off"
              value={setupApiKey}
              onChange={(event) => setSetupApiKey(event.target.value)}
              placeholder={`Cole aqui sua chave ${setupProvider === 'google' ? 'Google' : setupProvider === 'claude' ? 'Claude' : 'Groq'}`}
              className={inputClass}
              disabled={setupBusy}
            />
          </div>

          {setupStatus && (
            <p className={`mt-3 text-sm ${setupStatus.error ? 'text-red-300' : 'text-emerald-300'}`}>
              {setupStatus.text}
            </p>
          )}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <SecondaryButton
              disabled={setupBusy}
              onClick={() => {
                setSetupOpen(false);
                setNav('settings');
              }}
            >
              Configurar depois
            </SecondaryButton>
            <GoldButton disabled={setupBusy || !setupApiKey.trim()} onClick={() => void saveFirstApiKey()}>
              {setupBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {setupBusy ? 'Validando chave…' : 'Salvar e continuar'}
            </GoldButton>
          </div>
        </GrimoireCard>
      </div>
    )}
  </AppLayout>;
}
