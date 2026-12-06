import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Dices,
  Loader2,
  Music,
  Sparkles,
} from 'lucide-react';
import {
  AbilityGenerationMethod,
  AbilityKey,
  AbilityScores,
  Campaign,
  DnDEdition,
  MusicProfileAnalysis,
  Player,
  WizardDraft,
} from '../../shared/types';
import {
  GoldButton,
  GrimoireBadge,
  GrimoireCard,
  SecondaryButton,
  SectionHeading,
  inputClass,
  labelClass,
} from '../components/GrimoireUI';
import { MusicSelector, REQUIRED_ARTISTS, REQUIRED_TRACKS } from '../features/music/MusicSelector';

const STEP_TITLES = [
  'Campanha',
  'Ideia Inicial',
  'Regras de D&D',
  'Identidade Musical',
  'Análise Musical',
  'Tom & Restrições',
  'Revisão Final',
];

const CLASSES_LIST = [
  'Bárbaro', 'Bardo', 'Bruxo', 'Clérigo', 'Druida', 'Feiticeiro',
  'Guerreiro', 'Ladino', 'Mago', 'Monge', 'Paladino', 'Patrulheiro',
];

const RACES_2014 = ['Humano', 'Elfo', 'Anão', 'Halfling', 'Draconato', 'Gnomo', 'Meio-Elfo', 'Meio-Orc', 'Tiefling'];
const SPECIES_2024 = ['Humano', 'Elfo', 'Anão', 'Halfling', 'Draconato', 'Gnomo', 'Orc', 'Tiefling', 'Aasimar', 'Golias'];
const BACKGROUNDS = ['Acólito', 'Artesão', 'Artista', 'Charlatão', 'Criminoso', 'Eremita', 'Forasteiro', 'Guarda', 'Marinheiro', 'Nobre', 'Sábio', 'Soldado'];
const ALIGNMENTS = ['Leal e Bom', 'Neutro e Bom', 'Caótico e Bom', 'Leal e Neutro', 'Neutro', 'Caótico e Neutro', 'Leal e Mau', 'Neutro e Mau', 'Caótico e Mau'];
const TONES = ['Heroico', 'Sombrio', 'Cômico', 'Misterioso', 'Dramático', 'Realista', 'Fantástico', 'Personalizado'];

const POINT_BUY_COSTS: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

function createInitialDraft(initialCampaignId: string | null): WizardDraft {
  return {
    id: 'active',
    campaignId: initialCampaignId,
    playerId: null,
    knowledgeLevel: 'partial',
    name: '',
    concept: '',
    mainIdea: '',
    appearance: '',
    personalityHint: '',
    originHint: '',
    goalsHint: '',
    motivationsHint: '',
    fullStoryProvided: '',
    edition: '2024',
    level: 1,
    raceOrSpecies: '',
    characterClass: '',
    subclass: '',
    background: '',
    alignment: 'Neutro e Bom',
    abilityMethod: 'standard_array',
    abilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    dmCustomRules: '',
    artists: [],
    tracks: [],
    narrativeTone: 'Heroico',
    freeObservations: '',
    contentRestrictions: '',
    currentStep: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function CharacterWizardPage({
  campaigns,
  initialCampaignId,
  onCreatedCharacter,
  onRefreshCampaigns,
  onNotify,
}: {
  campaigns: Campaign[];
  initialCampaignId: string | null;
  onCreatedCharacter: (characterId: string) => void;
  onRefreshCampaigns: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [draft, setDraft] = useState<WizardDraft>(() => createInitialDraft(initialCampaignId));
  const [players, setPlayers] = useState<Player[]>([]);
  const [previewProfile, setPreviewProfile] = useState<MusicProfileAnalysis | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState('');
  const [generationElapsedSeconds, setGenerationElapsedSeconds] = useState(0);
  const [inlineCampName, setInlineCampName] = useState('');
  const [creatingCamp, setCreatingCamp] = useState(false);

  useEffect(() => {
    if (!generating) {
      setGenerationElapsedSeconds(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setGenerationElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  useEffect(() => {
    window.rpgApi.wizard.getDraft().then((saved) => {
      if (saved) {
        setDraft(initialCampaignId ? { ...saved, campaignId: initialCampaignId } : saved);
      }
    });
  }, [initialCampaignId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      window.rpgApi.wizard.saveDraft({ ...draft, updatedAt: new Date().toISOString() });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (draft.campaignId) {
      window.rpgApi.players.list(draft.campaignId).then(setPlayers);
    } else {
      setPlayers([]);
    }
  }, [draft.campaignId]);

  useEffect(() => {
    if (draft.currentStep === 4) {
      window.rpgApi.music.previewProfile(draft.artists, draft.tracks).then(setPreviewProfile);
    }
  }, [draft.currentStep, draft.artists, draft.tracks]);

  const step = draft.currentStep;

  const canAdvance = (): boolean => {
    if (step === 3) {
      return draft.artists.length === REQUIRED_ARTISTS && draft.tracks.length === REQUIRED_TRACKS;
    }
    return true;
  };

  const pointBuySpent = (Object.keys(draft.abilities) as AbilityKey[]).reduce(
    (sum, k) => sum + (POINT_BUY_COSTS[draft.abilities[k]] ?? 99),
    0
  );

  const roll4d6 = (): AbilityScores => {
    const rollOne = () => {
      const d = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1).sort((a, b) => a - b);
      return d[1] + d[2] + d[3];
    };
    return { str: rollOne(), dex: rollOne(), con: rollOne(), int: rollOne(), wis: rollOne(), cha: rollOne() };
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setGenerationProgress('Preparando as chamadas ao provedor de IA…');
    const unsubscribe = window.rpgApi.ai.onGenerationProgress((progress) => setGenerationProgress(progress.message));
    try {
      const char = await window.rpgApi.ai.generateCharacter(draft);
      onNotify(`Personagem "${char.name}" forjado com sucesso!`);
      onCreatedCharacter(char.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao gerar personagem com IA.', 'error');
    } finally {
      unsubscribe();
      setGenerating(false);
      setGenerationProgress('');
    }
  };

  const handleResetDraft = async () => {
    await window.rpgApi.wizard.clearDraft();
    setDraft(createInitialDraft(null));
    onNotify('Rascunho reiniciado.');
  };

  return (
    <div>
      <SectionHeading
        title="Forja de Personagem"
        subtitle="Entrevista guiada para unir regras de D&D, lore da campanha e identidade musical."
        actions={
          <SecondaryButton onClick={handleResetDraft} disabled={generating}>
            Reiniciar Rascunho
          </SecondaryButton>
        }
      />

      {/* Stepper */}
      <div className="mb-6 grid grid-cols-7 gap-1.5">
        {STEP_TITLES.map((title, idx) => {
          const isCurrent = idx === step;
          const isDone = idx < step;
          return (
            <button
              key={title}
              type="button"
              disabled={generating}
              onClick={() => setDraft({ ...draft, currentStep: idx })}
              className={`rounded-lg border px-2 py-2 text-left transition-colors ${
                isCurrent
                  ? 'border-[#c89d4a] bg-[#c89d4a]/15 text-[#f7dca2]'
                  : isDone
                  ? 'border-[#3e4c36] bg-[#1b2218] text-emerald-300'
                  : 'border-[#2c261e] bg-[#191714] text-[#847866] hover:border-[#4b4133]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider">Etapa {idx + 1}</div>
              <div className="truncate text-xs font-medium">{title}</div>
            </button>
          );
        })}
      </div>

      {/* STEP 1: CAMPAIGN */}
      {step === 0 && (
        <GrimoireCard className="space-y-5 p-6">
          <h2 className="font-display text-lg font-semibold text-[#f2e8d5]">1. Vínculo com Campanha</h2>
          <p className="text-sm text-[#a69b89]">
            Personagens vinculados herdam automaticamente a lore, regras e relações da campanha.
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setDraft({ ...draft, campaignId: null, playerId: null })}
              className={`rounded-xl border p-4 text-left transition-colors ${
                draft.campaignId === null
                  ? 'border-[#c89d4a] bg-[#c89d4a]/10'
                  : 'border-[#332c23] bg-[#151310] hover:border-[#5b4e3c]'
              }`}
            >
              <div className="font-medium text-[#f2e8d5]">Personagem Independente</div>
              <div className="mt-1 text-xs text-[#9c907d]">Sem campanha associada; pode ser vinculado depois.</div>
            </button>

            <div className="rounded-xl border border-[#332c23] bg-[#151310] p-4">
              <label className={labelClass}>Vincular a uma Campanha Existente</label>
              <select
                value={draft.campaignId ?? ''}
                onChange={(e) => setDraft({ ...draft, campaignId: e.target.value || null, playerId: null })}
                className={inputClass}
              >
                <option value="">-- Selecione uma campanha --</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.worldName ? `(${c.worldName})` : ''}
                  </option>
                ))}
              </select>

              {draft.campaignId && players.length > 0 && (
                <div className="mt-3">
                  <label className={labelClass}>Jogador (opcional)</label>
                  <select
                    value={draft.playerId ?? ''}
                    onChange={(e) => setDraft({ ...draft, playerId: e.target.value || null })}
                    className={inputClass}
                  >
                    <option value="">Sem jogador definido</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#2f2920] bg-[#151310] p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-[#b6a992]">
              Ou criar uma nova campanha rapidamente
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={inlineCampName}
                onChange={(e) => setInlineCampName(e.target.value)}
                placeholder="Nome da nova campanha..."
                className={inputClass}
              />
              <SecondaryButton
                disabled={creatingCamp || !inlineCampName.trim()}
                onClick={async () => {
                  setCreatingCamp(true);
                  try {
                    const created = await window.rpgApi.campaigns.save({
                      name: inlineCampName.trim(),
                      description: '',
                      worldName: '',
                      setting: '',
                      narrativeGenre: 'Fantasia Medieval',
                      tone: 'Épico',
                      mainStory: '',
                      specialRules: '',
                      dmNotes: '',
                      coverImagePath: null,
                      talentPolicy: 'optional',
                    });
                    await onRefreshCampaigns();
                    setDraft({ ...draft, campaignId: created.id });
                    setInlineCampName('');
                    onNotify(`Campanha "${created.name}" criada e selecionada.`);
                  } finally {
                    setCreatingCamp(false);
                  }
                }}
              >
                Criar e Selecionar
              </SecondaryButton>
            </div>
          </div>
        </GrimoireCard>
      )}

      {/* STEP 2: INITIAL IDEA */}
      {step === 1 && (
        <GrimoireCard className="space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold text-[#f2e8d5]">2. Ideia Inicial</h2>
          <div>
            <label className={labelClass}>O quanto você já definiu sobre o personagem?</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { id: 'idea', label: 'Tenho apenas uma ideia' },
                { id: 'partial', label: 'Algumas características' },
                { id: 'complete_story', label: 'História completa pronta' },
                { id: 'ai_full', label: 'Quero que a IA crie quase tudo' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, knowledgeLevel: opt.id as WizardDraft['knowledgeLevel'] })}
                  className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium ${
                    draft.knowledgeLevel === opt.id
                      ? 'border-[#c89d4a] bg-[#c89d4a]/15 text-[#f7dca2]'
                      : 'border-[#332c23] bg-[#151310] text-[#b6a992]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Nome (opcional)</label>
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Deixe vazio para sugestão" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Conceito / Arquétipo (opcional)</label>
              <input value={draft.concept} onChange={(e) => setDraft({ ...draft, concept: e.target.value })} placeholder="Ex: Bardo exilado que busca redenção" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Aparência (opcional)</label>
              <input value={draft.appearance} onChange={(e) => setDraft({ ...draft, appearance: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Personalidade (opcional)</label>
              <input value={draft.personalityHint} onChange={(e) => setDraft({ ...draft, personalityHint: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Origem (opcional)</label>
              <input value={draft.originHint} onChange={(e) => setDraft({ ...draft, originHint: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Objetivos &amp; Motivações (opcional)</label>
              <input value={draft.goalsHint} onChange={(e) => setDraft({ ...draft, goalsHint: e.target.value })} className={inputClass} />
            </div>
          </div>

          {draft.knowledgeLevel === 'complete_story' && (
            <div>
              <label className={labelClass}>História Completa (será preservada sem reescrita)</label>
              <textarea
                rows={5}
                value={draft.fullStoryProvided}
                onChange={(e) => setDraft({ ...draft, fullStoryProvided: e.target.value })}
                placeholder="Cole aqui a história completa criada pelo jogador..."
                className={inputClass}
              />
            </div>
          )}
        </GrimoireCard>
      )}

      {/* STEP 3: D&D RULES */}
      {step === 2 && (
        <GrimoireCard className="space-y-5 p-6">
          <h2 className="font-display text-lg font-semibold text-[#f2e8d5]">3. Regras de D&amp;D</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className={labelClass}>Edição do Sistema</label>
              <select
                value={draft.edition}
                onChange={(e) => setDraft({ ...draft, edition: e.target.value as DnDEdition })}
                className={inputClass}
              >
                <option value="2024">D&amp;D 5e (2024)</option>
                <option value="2014">D&amp;D 5e (2014)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Nível Inicial (1–20)</label>
              <input
                type="number"
                min={1}
                max={20}
                value={draft.level}
                onChange={(e) => setDraft({ ...draft, level: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{draft.edition === '2024' ? 'Espécie (2024)' : 'Raça (2014)'}</label>
              <select
                value={draft.raceOrSpecies}
                onChange={(e) => setDraft({ ...draft, raceOrSpecies: e.target.value })}
                className={inputClass}
              >
                <option value="">Deixar em aberto (sugestão da IA)</option>
                {(draft.edition === '2024' ? SPECIES_2024 : RACES_2014).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Classe</label>
              <select
                value={draft.characterClass}
                onChange={(e) => setDraft({ ...draft, characterClass: e.target.value })}
                className={inputClass}
              >
                <option value="">Deixar em aberto (sugestão da IA)</option>
                {CLASSES_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Subclasse (se aplicável)</label>
              <input value={draft.subclass} onChange={(e) => setDraft({ ...draft, subclass: e.target.value })} placeholder="Opcional" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Antecedente</label>
              <select
                value={draft.background}
                onChange={(e) => setDraft({ ...draft, background: e.target.value })}
                className={inputClass}
              >
                <option value="">Deixar em aberto (sugestão da IA)</option>
                {BACKGROUNDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Alinhamento {draft.edition === '2024' ? '(Opcional em 2024)' : ''}</label>
              <select
                value={draft.alignment}
                onChange={(e) => setDraft({ ...draft, alignment: e.target.value })}
                className={inputClass}
              >
                <option value="">Não definido</option>
                {ALIGNMENTS.map((al) => (
                  <option key={al} value={al}>
                    {al}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Método de Atributos</label>
              <select
                value={draft.abilityMethod}
                onChange={(e) => {
                  const method = e.target.value as AbilityGenerationMethod;
                  if (method === 'standard_array') {
                    setDraft({
                      ...draft,
                      abilityMethod: method,
                      abilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
                    });
                  } else if (method === 'point_buy') {
                    setDraft({
                      ...draft,
                      abilityMethod: method,
                      abilities: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
                    });
                  } else if (method === 'roll') {
                    setDraft({ ...draft, abilityMethod: method, abilities: roll4d6() });
                  } else {
                    setDraft({ ...draft, abilityMethod: method });
                  }
                }}
                className={inputClass}
              >
                <option value="standard_array">Standard Array (15, 14, 13, 12, 10, 8)</option>
                <option value="point_buy">Point Buy (27 pontos)</option>
                <option value="roll">Rolagem de Dados (4d6 descarta menor)</option>
                <option value="custom">Atributos Personalizados</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#2f2920] bg-[#151310] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#d8b162]">Atributos</span>
              {draft.abilityMethod === 'point_buy' && (
                <GrimoireBadge tone={pointBuySpent <= 27 ? 'emerald' : 'crimson'}>
                  Pontos gastos: {pointBuySpent} / 27
                </GrimoireBadge>
              )}
              {draft.abilityMethod === 'roll' && (
                <SecondaryButton onClick={() => setDraft({ ...draft, abilities: roll4d6() })} className="px-2.5 py-1 text-xs">
                  <Dices className="h-3.5 w-3.5" /> Rolar novamente
                </SecondaryButton>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {([
                ['str', 'FOR'],
                ['dex', 'DES'],
                ['con', 'CON'],
                ['int', 'INT'],
                ['wis', 'SAB'],
                ['cha', 'CAR'],
              ] as Array<[AbilityKey, string]>).map(([key, label]) => (
                <div key={key} className="rounded-lg border border-[#332c23] bg-[#1c1a17] p-2.5 text-center">
                  <div className="text-[11px] font-bold text-[#a69b89]">{label}</div>
                  <input
                    type="number"
                    min={draft.abilityMethod === 'point_buy' ? 8 : 3}
                    max={draft.abilityMethod === 'point_buy' ? 15 : 20}
                    value={draft.abilities[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        abilities: { ...draft.abilities, [key]: Number(e.target.value) || 10 },
                      })
                    }
                    className="mt-1 w-full rounded border border-[#3a3329] bg-[#141210] py-1 text-center text-base font-bold text-[#f2e8d5]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>Regras Adicionais do Mestre (opcional)</label>
            <textarea
              rows={2}
              value={draft.dmCustomRules}
              onChange={(e) => setDraft({ ...draft, dmCustomRules: e.target.value })}
              placeholder="Ex: Talento bônus no nível 1, restrições de magia..."
              className={inputClass}
            />
          </div>
        </GrimoireCard>
      )}

      {/* STEP 4: MUSICAL IDENTITY */}
      {step === 3 && (
        <div className="space-y-4">
          <GrimoireCard className="p-4">
            <div className="flex items-center gap-3">
              <Music className="h-5 w-5 text-[#c89d4a]" />
              <div className="text-sm text-[#dcd1bf]">
                Selecione manualmente <strong>{REQUIRED_ARTISTS} artistas</strong> e{' '}
                <strong>{REQUIRED_TRACKS} músicas</strong> que o jogador gosta. A IA interpretará essas escolhas para
                criar nuances de personalidade e talentos musicais homebrew.
              </div>
            </div>
          </GrimoireCard>

          <MusicSelector
            artists={draft.artists}
            tracks={draft.tracks}
            onChangeArtists={(artists) => setDraft({ ...draft, artists })}
            onChangeTracks={(tracks) => setDraft({ ...draft, tracks })}
          />
        </div>
      )}

      {/* STEP 5: MUSICAL ANALYSIS PREVIEW */}
      {step === 4 && (
        <GrimoireCard className="space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold text-[#f2e8d5]">5. Prévia do Perfil Musical</h2>
          {previewProfile ? (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4">
                  <div className={labelClass}>Gêneros &amp; Tags Observados</div>
                  <div className="flex flex-wrap gap-1.5">
                    {previewProfile.dominantGenres.map((g) => (
                      <GrimoireBadge key={g}>{g}</GrimoireBadge>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4">
                  <div className={labelClass}>Diversidade Musical</div>
                  <div className="font-display text-2xl font-bold text-[#f2e8d5]">
                    {previewProfile.diversityScore}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4">
                  <div className={labelClass}>Artistas Recorrentes</div>
                  <div className="text-xs text-[#cfc4b2]">
                    {previewProfile.recurringArtists.length
                      ? previewProfile.recurringArtists.join(', ')
                      : 'Sem repetição nas 7 músicas'}
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4 text-sm text-[#ded3c1]">
                {previewProfile.creativeSynthesis}
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-amber-800/40 bg-amber-950/20 p-3 text-xs text-amber-200/90">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{previewProfile.limitationsNote}</span>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#9c907d]">Calculando prévia...</p>
          )}
        </GrimoireCard>
      )}

      {/* STEP 6: TONE & RESTRICTIONS */}
      {step === 5 && (
        <GrimoireCard className="space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold text-[#f2e8d5]">6. Tom Narrativo e Restrições</h2>
          <div>
            <label className={labelClass}>Tom Narrativo Preferido</label>
            <div className="flex flex-wrap gap-2">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDraft({ ...draft, narrativeTone: t })}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-medium ${
                    draft.narrativeTone === t
                      ? 'border-[#c89d4a] bg-[#c89d4a]/15 text-[#f7dca2]'
                      : 'border-[#332c23] bg-[#151310] text-[#b6a992]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClass}>Observações Livres</label>
            <textarea
              rows={3}
              value={draft.freeObservations}
              onChange={(e) => setDraft({ ...draft, freeObservations: e.target.value })}
              placeholder="Detalhes extras que gostaria de ver na narrativa..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Restrições de Conteúdo (o que NÃO incluir na história)</label>
            <textarea
              rows={3}
              value={draft.contentRestrictions}
              onChange={(e) => setDraft({ ...draft, contentRestrictions: e.target.value })}
              placeholder="Ex: Sem mortes de familiares, sem traumas gráficos..."
              className={inputClass}
            />
          </div>
        </GrimoireCard>
      )}

      {/* STEP 7: FINAL REVIEW */}
      {step === 6 && (
        <GrimoireCard className="space-y-5 p-6">
          <h2 className="font-display text-lg font-semibold text-[#f2e8d5]">7. Revisão Final antes da Forja</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <strong className="text-[#e6c073]">Campanha &amp; Conceito</strong>
                <button onClick={() => setDraft({ ...draft, currentStep: 0 })} className="text-[#c89d4a] hover:underline">Editar</button>
              </div>
              <div>Campanha: {campaigns.find((c) => c.id === draft.campaignId)?.name || 'Personagem Independente'}</div>
              <div>Nome: {draft.name || 'A definir pela IA'}</div>
              <div>Conceito: {draft.concept || 'Livre'}</div>
            </div>
            <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <strong className="text-[#e6c073]">Regras de D&amp;D</strong>
                <button onClick={() => setDraft({ ...draft, currentStep: 2 })} className="text-[#c89d4a] hover:underline">Editar</button>
              </div>
              <div>Edição: D&amp;D {draft.edition} • Nível {draft.level}</div>
              <div>Raça/Espécie: {draft.raceOrSpecies || 'Sugestão da IA'}</div>
              <div>Classe: {draft.characterClass || 'Sugestão da IA'}</div>
            </div>
            <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <strong className="text-[#e6c073]">Identidade Musical ({draft.artists.length} + {draft.tracks.length})</strong>
                <button onClick={() => setDraft({ ...draft, currentStep: 3 })} className="text-[#c89d4a] hover:underline">Editar</button>
              </div>
              <div>Artistas: {draft.artists.map((a) => a.name).join(', ')}</div>
              <div>Músicas: {draft.tracks.map((t) => t.title).join(', ')}</div>
            </div>
            <div className="rounded-lg border border-[#332c23] bg-[#151310] p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <strong className="text-[#e6c073]">Tom &amp; Restrições</strong>
                <button onClick={() => setDraft({ ...draft, currentStep: 5 })} className="text-[#c89d4a] hover:underline">Editar</button>
              </div>
              <div>Tom: {draft.narrativeTone}</div>
              <div>Restrições: {draft.contentRestrictions || 'Nenhuma informada'}</div>
            </div>
          </div>

          <div className="border-t border-[#2c261e] pt-4">
            {generating && (
              <div role="status" className="mb-4 flex items-start gap-3 rounded-lg border border-[#c89d4a]/35 bg-[#c89d4a]/[0.07] p-3">
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#e6c073]" />
                <div>
                  <p className="text-sm text-[#f2e8d5]">{generationProgress}</p>
                  <p className="mt-1 text-xs text-[#9c907d]">
                    {generationElapsedSeconds}s decorridos · o tempo pode variar conforme a disponibilidade do provedor de IA.
                  </p>
                </div>
              </div>
            )}
            <div className="flex items-center justify-end gap-3">
              <GoldButton onClick={handleGenerate} disabled={generating} className="px-6 py-2.5">
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Forjando personagem…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Confirmar e Forjar Personagem
                  </>
                )}
              </GoldButton>
            </div>
          </div>
        </GrimoireCard>
      )}

      {/* Navigation Footer */}
      <div className="mt-6 flex items-center justify-between">
        <SecondaryButton
          disabled={step === 0 || generating}
          onClick={() => setDraft({ ...draft, currentStep: Math.max(0, step - 1) })}
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </SecondaryButton>

        {step < STEP_TITLES.length - 1 && (
          <GoldButton
            disabled={!canAdvance() || generating}
            onClick={() => setDraft({ ...draft, currentStep: Math.min(STEP_TITLES.length - 1, step + 1) })}
          >
            {step === 3 && !canAdvance() ? (
              `Selecione ${REQUIRED_ARTISTS} artistas e ${REQUIRED_TRACKS} músicas`
            ) : (
              <>
                Continuar <ArrowRight className="h-4 w-4" />
              </>
            )}
          </GoldButton>
        )}
      </div>
    </div>
  );
}
