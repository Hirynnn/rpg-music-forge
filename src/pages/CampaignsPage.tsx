import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Download,
  FileUp,
  Image as ImageIcon,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Campaign,
  CampaignLoreEntry,
  CampaignRule,
  Character,
  CharacterRelationship,
  LoreCategory,
  Player,
  RelationshipType,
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
import { MediaImage } from '../components/MediaImage';

const LORE_CATEGORIES: Array<{ value: LoreCategory; label: string }> = [
  { value: 'world_history', label: 'História do Mundo' },
  { value: 'region', label: 'Região' },
  { value: 'city', label: 'Cidade' },
  { value: 'kingdom', label: 'Reino' },
  { value: 'faction', label: 'Facção' },
  { value: 'organization', label: 'Organização' },
  { value: 'religion', label: 'Religião' },
  { value: 'historical_event', label: 'Evento Histórico' },
  { value: 'conflict', label: 'Conflito' },
  { value: 'npc', label: 'NPC' },
  { value: 'important_character', label: 'Personagem Importante' },
  { value: 'other', label: 'Outro' },
];

const RELATIONSHIP_TYPES: Array<{ value: RelationshipType; label: string }> = [
  { value: 'companions', label: 'Companheiros' },
  { value: 'friends', label: 'Amigos' },
  { value: 'siblings', label: 'Irmãos' },
  { value: 'allies', label: 'Aliados' },
  { value: 'rivals', label: 'Rivais' },
  { value: 'enemies', label: 'Inimigos' },
  { value: 'same_organization', label: 'Mesma Organização' },
  { value: 'custom', label: 'Personalizada' },
];

export function CampaignsPage({
  campaigns,
  selectedCampaignId,
  onSelectCampaign,
  onRefresh,
  onCreateCharacterForCampaign,
  onOpenCharacter,
  onNotify,
}: {
  campaigns: Campaign[];
  selectedCampaignId: string | null;
  onSelectCampaign: (id: string | null) => void;
  onRefresh: () => Promise<void>;
  onCreateCharacterForCampaign: (campaignId: string) => void;
  onOpenCharacter: (characterId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const selected = campaigns.find((c) => c.id === selectedCampaignId) || null;

  if (creating) {
    return (
      <CampaignCreateForm
        onCancel={() => setCreating(false)}
        onCreated={async (camp) => {
          await onRefresh();
          setCreating(false);
          onSelectCampaign(camp.id);
          onNotify(`Campanha "${camp.name}" criada com sucesso.`);
        }}
        onNotify={onNotify}
      />
    );
  }

  if (selected) {
    return (
      <CampaignDetailView
        campaign={selected}
        onBack={() => onSelectCampaign(null)}
        onRefresh={onRefresh}
        onCreateCharacterForCampaign={onCreateCharacterForCampaign}
        onOpenCharacter={onOpenCharacter}
        onNotify={onNotify}
      />
    );
  }

  const filtered = campaigns.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.worldName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <SectionHeading
        title="Campanhas"
        subtitle="Gerencie universos, lore compartilhada, jogadores, relações e regras da mesa."
        actions={
          <>
            <SecondaryButton
              onClick={async () => {
                try {
                  const imported = await window.rpgApi.export.importCampaignJson();
                  if (imported) {
                    await onRefresh();
                    onSelectCampaign(imported.id);
                    onNotify(`Campanha "${imported.name}" importada com personagens, lore e jogadores.`);
                  }
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Falha ao importar campanha.', 'error');
                }
              }}
            >
              <FileUp className="h-4 w-4" /> Importar JSON
            </SecondaryButton>
            <GoldButton onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Nova Campanha
            </GoldButton>
          </>
        }
      />

      <div className="mb-6 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#7c705d]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar campanha por nome ou mundo..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <GrimoireCard className="p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-[#857559]" />
          <p className="mt-3 text-sm text-[#a69b89]">Nenhuma campanha encontrada.</p>
        </GrimoireCard>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <GrimoireCard key={c.id} onClick={() => onSelectCampaign(c.id)} className="overflow-hidden">
              <MediaImage filePath={c.coverImagePath} alt={c.name} kind="campaign" className="h-36 w-full" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-[#f3e8d2]">{c.name}</h3>
                  <GrimoireBadge>{c.characterCount ?? 0} pers.</GrimoireBadge>
                </div>
                {c.worldName && <div className="mt-1 text-xs font-medium text-[#d8b162]">{c.worldName}</div>}
                <p className="mt-2 line-clamp-2 text-xs text-[#9c907d]">{c.description || 'Sem descrição'}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-[#756b5b]">
                  <span>{c.tone || 'Tom não definido'}</span>
                  <span>{new Date(c.updatedAt).toLocaleDateString('pt-BR')}</span>
                </div>
              </div>
            </GrimoireCard>
          ))}
        </div>
      )}
    </div>
  );
}

function CampaignCreateForm({
  onCancel,
  onCreated,
  onNotify,
}: {
  onCancel: () => void;
  onCreated: (c: Campaign) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [form, setForm] = useState({
    name: '',
    description: '',
    worldName: '',
    setting: '',
    narrativeGenre: 'Fantasia Medieval',
    tone: 'Épico e Misterioso',
    mainStory: '',
    specialRules: '',
    dmNotes: '',
    talentPolicy: 'optional' as Campaign['talentPolicy'],
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      onNotify('Informe o nome da campanha.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await window.rpgApi.campaigns.save({ ...form, coverImagePath: null });
      await onCreated(saved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar campanha.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SectionHeading
        title="Nova Campanha"
        subtitle="Defina a base do universo que será usada como contexto compartilhado pela IA."
        actions={<SecondaryButton onClick={onCancel}>Cancelar</SecondaryButton>}
      />
      <GrimoireCard className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Nome da Campanha *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex: Crônicas de Valdris"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Nome do Mundo</label>
              <input
                value={form.worldName}
                onChange={(e) => setForm({ ...form, worldName: e.target.value })}
                placeholder="Ex: Aethelgard"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Ambientação</label>
              <input
                value={form.setting}
                onChange={(e) => setForm({ ...form, setting: e.target.value })}
                placeholder="Ex: Reinos fragmentados pós-cataclismo"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Gênero Narrativo</label>
              <input
                value={form.narrativeGenre}
                onChange={(e) => setForm({ ...form, narrativeGenre: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tom da Campanha</label>
              <input
                value={form.tone}
                onChange={(e) => setForm({ ...form, tone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Política de Talentos Musicais</label>
              <select
                value={form.talentPolicy}
                onChange={(e) => setForm({ ...form, talentPolicy: e.target.value as Campaign['talentPolicy'] })}
                className={inputClass}
              >
                <option value="optional">Opcionais (aprovação do mestre)</option>
                <option value="required">Obrigatórios na campanha</option>
                <option value="disabled">Desativados nesta campanha</option>
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Descrição Resumida</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>História Principal / Premissa</label>
            <textarea
              rows={4}
              value={form.mainStory}
              onChange={(e) => setForm({ ...form, mainStory: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Regras Especiais</label>
              <textarea
                rows={3}
                value={form.specialRules}
                onChange={(e) => setForm({ ...form, specialRules: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Observações do Mestre</label>
              <textarea
                rows={3}
                value={form.dmNotes}
                onChange={(e) => setForm({ ...form, dmNotes: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={onCancel}>Cancelar</SecondaryButton>
            <GoldButton type="submit" disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? 'Salvando...' : 'Criar Campanha'}
            </GoldButton>
          </div>
        </form>
      </GrimoireCard>
    </div>
  );
}

function CampaignDetailView({
  campaign,
  onBack,
  onRefresh,
  onCreateCharacterForCampaign,
  onOpenCharacter,
  onNotify,
}: {
  campaign: Campaign;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onCreateCharacterForCampaign: (campaignId: string) => void;
  onOpenCharacter: (characterId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<'overview' | 'lore' | 'characters' | 'players' | 'relationships' | 'rules'>('overview');
  const [draft, setDraft] = useState<Campaign>(campaign);
  const [lore, setLore] = useState<CampaignLoreEntry[]>([]);
  const [rules, setRules] = useState<CampaignRule[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [relationships, setRelationships] = useState<CharacterRelationship[]>([]);
  const [consistencyResult, setConsistencyResult] = useState<{
    overallStatus: string;
    findings: Array<{ characterId: string; characterName: string; issue: string; suggestion: string }>;
  } | null>(null);
  const [checkingConsistency, setCheckingConsistency] = useState(false);

  // Quick-add states
  const [newLore, setNewLore] = useState({ category: 'region' as LoreCategory, title: '', content: '' });
  const [newPlayer, setNewPlayer] = useState({ name: '', nickname: '', notes: '' });
  const [newRule, setNewRule] = useState({ title: '', description: '', editionScope: 'both' as CampaignRule['editionScope'] });
  const [newRel, setNewRel] = useState({
    sourceCharacterId: '',
    targetCharacterId: '',
    relationshipType: 'companions' as RelationshipType,
    customLabel: '',
    description: '',
  });

  const loadSubdata = async () => {
    const [l, r, p, ch, rel] = await Promise.all([
      window.rpgApi.lore.list(campaign.id),
      window.rpgApi.rules.list(campaign.id),
      window.rpgApi.players.list(campaign.id),
      window.rpgApi.characters.list(campaign.id),
      window.rpgApi.relationships.list(campaign.id),
    ]);
    setLore(l);
    setRules(r);
    setPlayers(p);
    setCharacters(ch);
    setRelationships(rel);
  };

  useEffect(() => {
    setDraft(campaign);
    loadSubdata();
  }, [campaign.id]);

  const handleSaveOverview = async () => {
    await window.rpgApi.campaigns.save(draft);
    await onRefresh();
    onNotify('Campanha atualizada.');
  };

  const handleUploadCover = async () => {
    const coverPath = await window.rpgApi.campaigns.uploadCover(campaign.id);
    if (coverPath) {
      const updated = { ...draft, coverImagePath: coverPath };
      setDraft(updated);
      await window.rpgApi.campaigns.save(updated);
      await onRefresh();
      onNotify('Capa da campanha atualizada.');
    }
  };

  const handleDeleteCampaign = async () => {
    if (!confirm(`Excluir a campanha "${campaign.name}"? Os personagens vinculados permanecerão no sistema como independentes.`)) {
      return;
    }
    await window.rpgApi.campaigns.delete(campaign.id);
    await onRefresh();
    onBack();
    onNotify('Campanha excluída.');
  };

  const handleCheckConsistency = async () => {
    setCheckingConsistency(true);
    try {
      const res = await window.rpgApi.ai.analyzeConsistency(campaign.id);
      setConsistencyResult(res);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Falha na análise de consistência.', 'error');
    } finally {
      setCheckingConsistency(false);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'lore', label: `Lore (${lore.length})` },
    { id: 'characters', label: `Personagens (${characters.length})` },
    { id: 'players', label: `Jogadores (${players.length})` },
    { id: 'relationships', label: `Relações (${relationships.length})` },
    { id: 'rules', label: `Regras (${rules.length})` },
  ] as const;

  return (
    <div>
      <SectionHeading
        title={campaign.name}
        subtitle={`${campaign.worldName || 'Mundo não definido'} • ${campaign.tone || 'Sem tom definido'}`}
        actions={
          <>
            <SecondaryButton onClick={onBack}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </SecondaryButton>
            <SecondaryButton
              onClick={async () => {
                const file = await window.rpgApi.export.campaignJson(campaign.id, true);
                if (file) onNotify('Campanha exportada em JSON.');
              }}
            >
              <Download className="h-4 w-4" /> Exportar JSON
            </SecondaryButton>
            <GoldButton onClick={() => onCreateCharacterForCampaign(campaign.id)}>
              <Sparkles className="h-4 w-4" /> Novo Personagem
            </GoldButton>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2 border-b border-[#2c2720] pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'border border-[#c89d4a]/50 bg-[#c89d4a]/15 text-[#f4d799]'
                : 'text-[#a89d8b] hover:bg-[#221f1a] hover:text-[#f2ece1]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <GrimoireCard className="p-5">
            <MediaImage filePath={draft.coverImagePath} alt={draft.name} kind="campaign" className="h-48 w-full rounded-lg" />
            <div className="mt-4 flex flex-col gap-2">
              <SecondaryButton onClick={handleUploadCover}>
                <ImageIcon className="h-4 w-4" /> Alterar Capa
              </SecondaryButton>
              <SecondaryButton onClick={handleCheckConsistency} disabled={checkingConsistency || characters.length === 0}>
                <Sparkles className="h-4 w-4" />
                {checkingConsistency ? 'Analisando...' : 'Verificar Consistência da Lore (IA)'}
              </SecondaryButton>
              <button
                onClick={handleDeleteCampaign}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-900/50 bg-rose-950/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/60"
              >
                <Trash2 className="h-3.5 w-3.5" /> Excluir Campanha
              </button>
            </div>
            {consistencyResult && (
              <div className="mt-4 rounded-lg border border-[#3a3328] bg-[#141210] p-3 text-xs">
                <div className="font-semibold text-[#e6c073]">
                  Status: {consistencyResult.overallStatus === 'consistent' ? 'Consistente' : 'Atenção recomendada'}
                </div>
                {consistencyResult.findings.length === 0 ? (
                  <p className="mt-1 text-[#9e927f]">Nenhuma inconsistência detectada entre a lore e os personagens.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {consistencyResult.findings.map((f, i) => (
                      <li key={i} className="border-t border-[#2b261e] pt-2">
                        <strong className="text-[#f2e8d5]">{f.characterName}:</strong> {f.issue}
                        <div className="text-[#9e927f]">Sugestão: {f.suggestion}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </GrimoireCard>

          <GrimoireCard className="space-y-4 p-5 lg:col-span-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Nome</label>
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Mundo</label>
                <input value={draft.worldName} onChange={(e) => setDraft({ ...draft, worldName: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Ambientação</label>
                <input value={draft.setting} onChange={(e) => setDraft({ ...draft, setting: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Tom</label>
                <input value={draft.tone} onChange={(e) => setDraft({ ...draft, tone: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Gênero Narrativo</label>
                <input value={draft.narrativeGenre} onChange={(e) => setDraft({ ...draft, narrativeGenre: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Talentos Musicais</label>
                <select
                  value={draft.talentPolicy}
                  onChange={(e) => setDraft({ ...draft, talentPolicy: e.target.value as Campaign['talentPolicy'] })}
                  className={inputClass}
                >
                  <option value="optional">Opcionais</option>
                  <option value="required">Obrigatórios</option>
                  <option value="disabled">Desativados</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>Descrição</label>
              <textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>História Principal</label>
              <textarea rows={4} value={draft.mainStory} onChange={(e) => setDraft({ ...draft, mainStory: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Observações do Mestre</label>
              <textarea rows={2} value={draft.dmNotes} onChange={(e) => setDraft({ ...draft, dmNotes: e.target.value })} className={inputClass} />
            </div>
            <div className="flex justify-end">
              <GoldButton onClick={handleSaveOverview}>
                <Save className="h-4 w-4" /> Salvar Alterações
              </GoldButton>
            </div>
          </GrimoireCard>
        </div>
      )}

      {tab === 'lore' && (
        <div className="space-y-5">
          <GrimoireCard className="p-5">
            <h3 className="font-display text-base font-semibold text-[#f2e8d5]">Adicionar Registro de Lore</h3>
            <p className="mt-1 text-xs text-[#9b8f7a]">
              Regiões, facções, NPCs e eventos registrados aqui orientam automaticamente a criação de personagens.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className={labelClass}>Categoria</label>
                <select
                  value={newLore.category}
                  onChange={(e) => setNewLore({ ...newLore, category: e.target.value as LoreCategory })}
                  className={inputClass}
                >
                  {LORE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Título</label>
                <input
                  value={newLore.title}
                  onChange={(e) => setNewLore({ ...newLore, title: e.target.value })}
                  placeholder="Ex: Ordem da Chama Cinzenta"
                  className={inputClass}
                />
              </div>
            </div>
            <div className="mt-3">
              <label className={labelClass}>Conteúdo</label>
              <textarea
                rows={3}
                value={newLore.content}
                onChange={(e) => setNewLore({ ...newLore, content: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="mt-3 flex justify-end">
              <GoldButton
                onClick={async () => {
                  if (!newLore.title.trim()) return;
                  await window.rpgApi.lore.save({
                    campaignId: campaign.id,
                    category: newLore.category,
                    title: newLore.title,
                    content: newLore.content,
                    tags: [],
                  });
                  setNewLore({ category: 'region', title: '', content: '' });
                  await loadSubdata();
                  onNotify('Registro de lore salvo.');
                }}
              >
                <Plus className="h-4 w-4" /> Adicionar Lore
              </GoldButton>
            </div>
          </GrimoireCard>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {lore.map((entry) => (
              <GrimoireCard key={entry.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <GrimoireBadge>{LORE_CATEGORIES.find((c) => c.value === entry.category)?.label || entry.category}</GrimoireBadge>
                    <h4 className="mt-2 font-display text-base font-semibold text-[#f2e8d5]">{entry.title}</h4>
                  </div>
                  <button
                    onClick={async () => {
                      await window.rpgApi.lore.delete(entry.id);
                      await loadSubdata();
                    }}
                    className="text-[#8e826e] hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs text-[#b5a996]">{entry.content}</p>
              </GrimoireCard>
            ))}
          </div>
        </div>
      )}

      {tab === 'characters' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {characters.length === 0 ? (
            <GrimoireCard className="col-span-full p-8 text-center text-sm text-[#9c907d]">
              Nenhum personagem vinculado a esta campanha ainda.
            </GrimoireCard>
          ) : (
            characters.map((ch) => (
              <GrimoireCard key={ch.id} onClick={() => onOpenCharacter(ch.id)} className="overflow-hidden">
                <MediaImage filePath={ch.portraitPath} alt={ch.name} className="h-36 w-full" />
                <div className="p-4">
                  <h4 className="font-display text-base font-semibold text-[#f2e8d5]">{ch.name}</h4>
                  <p className="text-xs text-[#b5a790]">
                    {ch.raceOrSpecies} • {ch.characterClass} Nv {ch.level}
                  </p>
                  {ch.playerName && <div className="mt-2 text-[11px] text-[#d8b162]">Jogador: {ch.playerName}</div>}
                </div>
              </GrimoireCard>
            ))
          )}
        </div>
      )}

      {tab === 'players' && (
        <div className="space-y-4">
          <GrimoireCard className="p-5">
            <h3 className="font-display text-base font-semibold text-[#f2e8d5]">Cadastrar Jogador</h3>
            <p className="mt-1 text-xs text-[#9b8f7a]">Sem exigência de e-mail ou conta externa.</p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                placeholder="Nome do jogador *"
                value={newPlayer.name}
                onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                className={inputClass}
              />
              <input
                placeholder="Apelido (opcional)"
                value={newPlayer.nickname}
                onChange={(e) => setNewPlayer({ ...newPlayer, nickname: e.target.value })}
                className={inputClass}
              />
              <input
                placeholder="Observações"
                value={newPlayer.notes}
                onChange={(e) => setNewPlayer({ ...newPlayer, notes: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="mt-3 flex justify-end">
              <GoldButton
                onClick={async () => {
                  if (!newPlayer.name.trim()) return;
                  await window.rpgApi.players.save({ ...newPlayer, campaignId: campaign.id });
                  setNewPlayer({ name: '', nickname: '', notes: '' });
                  await loadSubdata();
                  onNotify('Jogador cadastrado.');
                }}
              >
                <Users className="h-4 w-4" /> Adicionar Jogador
              </GoldButton>
            </div>
          </GrimoireCard>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {players.map((p) => (
              <GrimoireCard key={p.id} className="flex items-center justify-between p-4">
                <div>
                  <div className="font-medium text-[#f2e8d5]">
                    {p.name} {p.nickname && <span className="text-xs text-[#c89d4a]">({p.nickname})</span>}
                  </div>
                  {p.notes && <div className="text-xs text-[#9c907d]">{p.notes}</div>}
                </div>
                <button
                  onClick={async () => {
                    await window.rpgApi.players.delete(p.id);
                    await loadSubdata();
                  }}
                  className="text-[#8e826e] hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </GrimoireCard>
            ))}
          </div>
        </div>
      )}

      {tab === 'relationships' && (
        <div className="space-y-4">
          <GrimoireCard className="p-5">
            <h3 className="font-display text-base font-semibold text-[#f2e8d5]">Registrar Relação entre Personagens</h3>
            {characters.length < 2 ? (
              <p className="mt-2 text-xs text-[#9c907d]">São necessários pelo menos 2 personagens nesta campanha para criar relações.</p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <select
                    value={newRel.sourceCharacterId}
                    onChange={(e) => setNewRel({ ...newRel, sourceCharacterId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Personagem A...</option>
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newRel.relationshipType}
                    onChange={(e) => setNewRel({ ...newRel, relationshipType: e.target.value as RelationshipType })}
                    className={inputClass}
                  >
                    {RELATIONSHIP_TYPES.map((rt) => (
                      <option key={rt.value} value={rt.value}>
                        {rt.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newRel.targetCharacterId}
                    onChange={(e) => setNewRel({ ...newRel, targetCharacterId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Personagem B...</option>
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {newRel.relationshipType === 'custom' && (
                    <input
                      placeholder="Rótulo personalizado"
                      value={newRel.customLabel}
                      onChange={(e) => setNewRel({ ...newRel, customLabel: e.target.value })}
                      className={inputClass}
                    />
                  )}
                  <input
                    placeholder="Descrição narrativa da relação"
                    value={newRel.description}
                    onChange={(e) => setNewRel({ ...newRel, description: e.target.value })}
                    className={`${inputClass} ${newRel.relationshipType !== 'custom' ? 'md:col-span-2' : ''}`}
                  />
                </div>
                <div className="mt-3 flex justify-end">
                  <GoldButton
                    onClick={async () => {
                      if (!newRel.sourceCharacterId || !newRel.targetCharacterId || newRel.sourceCharacterId === newRel.targetCharacterId) {
                        onNotify('Selecione dois personagens distintos.', 'error');
                        return;
                      }
                      await window.rpgApi.relationships.save({ ...newRel, campaignId: campaign.id });
                      setNewRel({ sourceCharacterId: '', targetCharacterId: '', relationshipType: 'companions', customLabel: '', description: '' });
                      await loadSubdata();
                      onNotify('Relação registrada.');
                    }}
                  >
                    <Plus className="h-4 w-4" /> Salvar Relação
                  </GoldButton>
                </div>
              </>
            )}
          </GrimoireCard>

          <div className="space-y-2">
            {relationships.map((r) => {
              const a = characters.find((c) => c.id === r.sourceCharacterId)?.name || 'Desconhecido';
              const b = characters.find((c) => c.id === r.targetCharacterId)?.name || 'Desconhecido';
              const label =
                r.relationshipType === 'custom'
                  ? r.customLabel || 'Personalizada'
                  : RELATIONSHIP_TYPES.find((rt) => rt.value === r.relationshipType)?.label;
              return (
                <GrimoireCard key={r.id} className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-sm font-medium text-[#f2e8d5]">
                      {a} <span className="mx-2 text-[#c89d4a]">• {label} •</span> {b}
                    </div>
                    {r.description && <div className="mt-1 text-xs text-[#9c907d]">{r.description}</div>}
                  </div>
                  <button
                    onClick={async () => {
                      await window.rpgApi.relationships.delete(r.id);
                      await loadSubdata();
                    }}
                    className="text-[#8e826e] hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </GrimoireCard>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <div className="space-y-4">
          <GrimoireCard className="p-5">
            <h3 className="font-display text-base font-semibold text-[#f2e8d5]">Nova Regra Especial</h3>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                placeholder="Título da regra *"
                value={newRule.title}
                onChange={(e) => setNewRule({ ...newRule, title: e.target.value })}
                className={`${inputClass} md:col-span-2`}
              />
              <select
                value={newRule.editionScope}
                onChange={(e) => setNewRule({ ...newRule, editionScope: e.target.value as CampaignRule['editionScope'] })}
                className={inputClass}
              >
                <option value="both">2014 e 2024</option>
                <option value="2024">Somente 2024</option>
                <option value="2014">Somente 2014</option>
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Descrição mecânica ou narrativa da regra..."
              value={newRule.description}
              onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
              className={`${inputClass} mt-3`}
            />
            <div className="mt-3 flex justify-end">
              <GoldButton
                onClick={async () => {
                  if (!newRule.title.trim()) return;
                  await window.rpgApi.rules.save({ ...newRule, campaignId: campaign.id, isActive: true });
                  setNewRule({ title: '', description: '', editionScope: 'both' });
                  await loadSubdata();
                  onNotify('Regra salva.');
                }}
              >
                <Plus className="h-4 w-4" /> Adicionar Regra
              </GoldButton>
            </div>
          </GrimoireCard>

          <div className="space-y-2">
            {rules.map((r) => (
              <GrimoireCard key={r.id} className="flex items-start justify-between p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#f2e8d5]">{r.title}</span>
                    <GrimoireBadge tone="stone">{r.editionScope === 'both' ? '2014/2024' : r.editionScope}</GrimoireBadge>
                  </div>
                  <p className="mt-1 text-xs text-[#9c907d]">{r.description}</p>
                </div>
                <button
                  onClick={async () => {
                    await window.rpgApi.rules.delete(r.id);
                    await loadSubdata();
                  }}
                  className="text-[#8e826e] hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </GrimoireCard>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
