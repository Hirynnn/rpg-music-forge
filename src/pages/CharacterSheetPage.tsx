import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  History,
  ImagePlus,
  Loader2,
  Music,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AbilityKey,
  Character,
  CharacterVersion,
  MusicalTalent,
  TalentStatus,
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

function mod(score: number): string {
  const m = Math.floor((score - 10) / 2);
  return m >= 0 ? `+${m}` : `${m}`;
}

export function CharacterSheetPage({
  characterId,
  onBack,
  onRefreshList,
  onNotify,
}: {
  characterId: string;
  onBack: () => void;
  onRefreshList: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [char, setChar] = useState<Character | null>(null);
  const [versions, setVersions] = useState<CharacterVersion[]>([]);
  const [tab, setTab] = useState<
    'overview' | 'sheet' | 'personality' | 'story' | 'music' | 'talents' | 'history'
  >('overview');
  const [saving, setSaving] = useState(false);

  // Smart AI Edit state
  const [smartOpen, setSmartOpen] = useState(false);
  const [smartSection, setSmartSection] = useState<
    'backstory' | 'personality' | 'goals' | 'origin' | 'musicInterpretation'
  >('backstory');
  const [smartInstruction, setSmartInstruction] = useState('');
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartPreview, setSmartPreview] = useState<{
    proposedText: string;
    summaryOfChanges: string;
  } | null>(null);

  const load = async () => {
    const [c, v] = await Promise.all([
      window.rpgApi.characters.get(characterId),
      window.rpgApi.characters.versions(characterId),
    ]);
    setChar(c);
    setVersions(v);
  };

  useEffect(() => {
    load();
  }, [characterId]);

  if (!char) {
    return <div className="p-8 text-sm text-[#9c907d]">Carregando ficha...</div>;
  }

  const saveChanges = async (
    updated: Character,
    sectionModified: string,
    changeType: 'manual_edit' | 'ai_edit' | 'talent_update' = 'manual_edit',
    description = `Edição em ${sectionModified}`
  ) => {
    setSaving(true);
    try {
      const saved = await window.rpgApi.characters.save(updated, {
        sectionModified,
        changeType,
        description,
        origin: changeType === 'ai_edit' ? 'ai' : 'manual',
      });
      setChar(saved);
      const v = await window.rpgApi.characters.versions(characterId);
      setVersions(v);
      await onRefreshList();
      onNotify('Alterações salvas e versionadas.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar ficha.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePortraitDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1];
      if (!base64) return;
      try {
        const savedPath = await window.rpgApi.characters.savePortraitBuffer(char.id, file.name, base64);
        await saveChanges({ ...char, portraitPath: savedPath }, 'Retrato', 'manual_edit', 'Retrato atualizado via drag-and-drop');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Imagem inválida.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const updateTalent = async (talentId: string, patch: Partial<MusicalTalent>) => {
    const nextTalents = char.talents.map((t) => (t.id === talentId ? { ...t, ...patch } : t));
    await saveChanges(
      { ...char, talents: nextTalents },
      'Talentos Musicais',
      'talent_update',
      `Talento atualizado (${patch.status || 'edição'})`
    );
  };

  const runSmartEdit = async () => {
    if (!smartInstruction.trim()) return;
    setSmartLoading(true);
    try {
      const preview = await window.rpgApi.ai.smartEdit({
        characterId: char.id,
        section: smartSection,
        instruction: smartInstruction,
      });
      setSmartPreview(preview);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro na edição inteligente.', 'error');
    } finally {
      setSmartLoading(false);
    }
  };

  const applySmartPreview = async () => {
    if (!smartPreview) return;
    const updated = { ...char };
    if (smartSection === 'backstory') updated.backstory = smartPreview.proposedText;
    if (smartSection === 'goals') updated.goals = smartPreview.proposedText;
    if (smartSection === 'origin') updated.origin = smartPreview.proposedText;
    if (smartSection === 'musicInterpretation') updated.musicInterpretation = smartPreview.proposedText;
    if (smartSection === 'personality') updated.personalityTraits = smartPreview.proposedText;

    await saveChanges(updated, `IA: ${smartSection}`, 'ai_edit', smartPreview.summaryOfChanges);
    setSmartPreview(null);
    setSmartInstruction('');
    setSmartOpen(false);
  };

  const tabs = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'sheet', label: 'Ficha D&D' },
    { id: 'personality', label: 'Personalidade' },
    { id: 'story', label: 'História' },
    { id: 'music', label: 'Identidade Musical' },
    { id: 'talents', label: `Talentos (${char.talents.length})` },
    { id: 'history', label: `Histórico (${versions.length})` },
  ] as const;

  return (
    <div>
      <SectionHeading
        title={char.name}
        subtitle={`${char.raceOrSpecies} • ${char.characterClass}${char.subclass ? ` (${char.subclass})` : ''} • Nível ${char.level} • D&D ${char.edition}`}
        actions={
          <>
            <SecondaryButton onClick={onBack}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </SecondaryButton>
            <SecondaryButton onClick={() => setSmartOpen(true)}>
              <Wand2 className="h-4 w-4" /> Edição Inteligente (IA)
            </SecondaryButton>
            <SecondaryButton
              onClick={async () => {
                const file = await window.rpgApi.export.characterJson(char.id);
                if (file) onNotify('Backup JSON exportado.');
              }}
            >
              <Download className="h-4 w-4" /> JSON
            </SecondaryButton>
            <GoldButton
              onClick={async () => {
                const file = await window.rpgApi.export.characterPdf(char.id);
                if (file) onNotify('PDF exportado com sucesso!');
              }}
            >
              <Download className="h-4 w-4" /> Exportar PDF
            </GoldButton>
          </>
        }
      />

      {/* Smart AI Edit Modal */}
      {smartOpen && (
        <GrimoireCard className="mb-6 border-[#c89d4a]/60 p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#f4d799]">
              <Sparkles className="h-4 w-4" /> Edição Inteligente Parcial (IA)
            </h3>
            <button onClick={() => setSmartOpen(false)} className="text-[#8e826e] hover:text-[#f2e8d5]">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs text-[#9c907d]">
            Altera apenas a seção escolhida, preservando atributos, classe, talentos e retrato.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className={labelClass}>Seção</label>
              <select
                value={smartSection}
                onChange={(e) => setSmartSection(e.target.value as typeof smartSection)}
                className={inputClass}
              >
                <option value="backstory">História Completa</option>
                <option value="origin">Origem</option>
                <option value="personality">Personalidade</option>
                <option value="goals">Objetivos</option>
                <option value="musicInterpretation">Interpretação Musical</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Instrução para a IA</label>
              <input
                value={smartInstruction}
                onChange={(e) => setSmartInstruction(e.target.value)}
                placeholder="Ex: Conecte a origem com a facção da campanha sem mudar a personalidade..."
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <GoldButton onClick={runSmartEdit} disabled={smartLoading || !smartInstruction.trim()}>
              {smartLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              Gerar Prévia
            </GoldButton>
          </div>

          {smartPreview && (
            <div className="mt-4 rounded-lg border border-[#3d3528] bg-[#141210] p-4">
              <div className="text-xs font-semibold text-[#e6c073]">Prévia Proposta ({smartPreview.summaryOfChanges})</div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-[#e8dfd0]">{smartPreview.proposedText}</p>
              <div className="mt-4 flex justify-end gap-2">
                <SecondaryButton onClick={() => setSmartPreview(null)}>Descartar</SecondaryButton>
                <GoldButton onClick={applySmartPreview}>
                  <Check className="h-4 w-4" /> Aceitar e Aplicar
                </GoldButton>
              </div>
            </div>
          )}
        </GrimoireCard>
      )}

      {/* Tabs */}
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

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <GrimoireCard className="p-5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handlePortraitDrop}
              className="group relative overflow-hidden rounded-xl border border-dashed border-[#443b2e]"
            >
              <MediaImage filePath={char.portraitPath} alt={char.name} className="h-64 w-full" />
              <div className="bg-[#161411]/90 p-2.5 text-center text-[11px] text-[#a69b89]">
                Arraste JPG, PNG ou WebP aqui ou use os botões abaixo
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <SecondaryButton
                className="flex-1 text-xs"
                onClick={async () => {
                  const p = await window.rpgApi.characters.pickPortrait(char.id);
                  if (p) await saveChanges({ ...char, portraitPath: p }, 'Retrato', 'manual_edit', 'Retrato alterado');
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" /> Escolher Imagem
              </SecondaryButton>
              {char.portraitPath && (
                <SecondaryButton
                  className="text-xs text-rose-300"
                  onClick={() => saveChanges({ ...char, portraitPath: null }, 'Retrato', 'manual_edit', 'Retrato restaurado para padrão')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </SecondaryButton>
              )}
            </div>
          </GrimoireCard>

          <div className="space-y-5 lg:col-span-2">
            <GrimoireCard className="p-5">
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {([
                  ['str', 'FOR'],
                  ['dex', 'DES'],
                  ['con', 'CON'],
                  ['int', 'INT'],
                  ['wis', 'SAB'],
                  ['cha', 'CAR'],
                ] as Array<[AbilityKey, string]>).map(([k, lbl]) => (
                  <div key={k} className="rounded-lg border border-[#342e25] bg-[#151310] p-3 text-center">
                    <div className="text-[11px] font-bold text-[#a69b89]">{lbl}</div>
                    <div className="font-display text-xl font-bold text-[#f4d799]">{mod(char.abilities[k])}</div>
                    <div className="text-xs text-[#8f8370]">{char.abilities[k]}</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-lg border border-[#2f2920] bg-[#151310] p-3 text-center">
                  <div className="text-[10px] uppercase text-[#8f8370]">PV</div>
                  <div className="font-display text-lg font-bold text-[#f2e8d5]">
                    {char.currentHp}/{char.maxHp}
                  </div>
                </div>
                <div className="rounded-lg border border-[#2f2920] bg-[#151310] p-3 text-center">
                  <div className="text-[10px] uppercase text-[#8f8370]">CA</div>
                  <div className="font-display text-lg font-bold text-[#f2e8d5]">{char.armorClass}</div>
                </div>
                <div className="rounded-lg border border-[#2f2920] bg-[#151310] p-3 text-center">
                  <div className="text-[10px] uppercase text-[#8f8370]">Iniciativa</div>
                  <div className="font-display text-lg font-bold text-[#f2e8d5]">
                    {char.initiativeBonus >= 0 ? `+${char.initiativeBonus}` : char.initiativeBonus}
                  </div>
                </div>
                <div className="rounded-lg border border-[#2f2920] bg-[#151310] p-3 text-center">
                  <div className="text-[10px] uppercase text-[#8f8370]">Desloc.</div>
                  <div className="font-display text-sm font-bold text-[#f2e8d5]">{char.speed}</div>
                </div>
                <div className="rounded-lg border border-[#2f2920] bg-[#151310] p-3 text-center">
                  <div className="text-[10px] uppercase text-[#8f8370]">Proficiência</div>
                  <div className="font-display text-lg font-bold text-[#f2e8d5]">+{char.proficiencyBonus}</div>
                </div>
              </div>
            </GrimoireCard>

            <GrimoireCard className="p-5">
              <h3 className="font-display text-base font-semibold text-[#f2e8d5]">Resumo Narrativo</h3>
              <p className="mt-2 text-sm text-[#cfc4b2]">{char.origin || char.backstory.slice(0, 320)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <GrimoireBadge>{char.background}</GrimoireBadge>
                {char.alignment && <GrimoireBadge tone="stone">{char.alignment}</GrimoireBadge>}
                {char.campaignName ? (
                  <GrimoireBadge tone="gold">Campanha: {char.campaignName}</GrimoireBadge>
                ) : (
                  <GrimoireBadge tone="stone">Personagem Independente</GrimoireBadge>
                )}
              </div>
            </GrimoireCard>
          </div>
        </div>
      )}

      {/* TAB: D&D SHEET */}
      {tab === 'sheet' && (
        <GrimoireCard className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className={labelClass}>Nome</label>
              <input value={char.name} onChange={(e) => setChar({ ...char, name: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Nível</label>
              <input
                type="number"
                min={1}
                max={20}
                value={char.level}
                onChange={(e) => setChar({ ...char, level: Number(e.target.value) || 1 })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>PV Máximo</label>
              <input
                type="number"
                value={char.maxHp}
                onChange={(e) => setChar({ ...char, maxHp: Number(e.target.value) || 1 })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Classe de Armadura</label>
              <input
                type="number"
                value={char.armorClass}
                onChange={(e) => setChar({ ...char, armorClass: Number(e.target.value) || 10 })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {([
              ['str', 'FOR'],
              ['dex', 'DES'],
              ['con', 'CON'],
              ['int', 'INT'],
              ['wis', 'SAB'],
              ['cha', 'CAR'],
            ] as Array<[AbilityKey, string]>).map(([k, lbl]) => (
              <div key={k}>
                <label className={labelClass}>{lbl}</label>
                <input
                  type="number"
                  value={char.abilities[k]}
                  onChange={(e) =>
                    setChar({
                      ...char,
                      abilities: { ...char.abilities, [k]: Number(e.target.value) || 10 },
                    })
                  }
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#d8b162]">Ataques</h4>
              <div className="space-y-2 text-xs">
                {char.attacks.map((atk, idx) => (
                  <div key={idx} className="rounded border border-[#332c23] bg-[#151310] p-2.5">
                    <strong>{atk.name}</strong> — {atk.attackBonus} | {atk.damage} ({atk.damageType})
                  </div>
                ))}
                {char.attacks.length === 0 && <p className="text-[#8f8370]">Nenhum ataque registrado.</p>}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#d8b162]">Equipamentos</h4>
              <div className="space-y-1.5 text-xs">
                {char.equipment.map((eq, idx) => (
                  <div key={idx} className="rounded border border-[#332c23] bg-[#151310] px-2.5 py-1.5">
                    {eq.name} (x{eq.quantity})
                  </div>
                ))}
                {char.equipment.length === 0 && <p className="text-[#8f8370]">Nenhum equipamento registrado.</p>}
              </div>
            </div>
          </div>

          {char.features.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#d8b162]">Características de Classe &amp; Espécie</h4>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {char.features.map((f, idx) => (
                  <div key={idx} className="rounded border border-[#332c23] bg-[#151310] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <strong className="text-[#f2e8d5]">{f.name}</strong>
                      <GrimoireBadge tone="stone">{f.source}</GrimoireBadge>
                    </div>
                    <p className="mt-1 text-[#b5a996]">{f.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <GoldButton disabled={saving} onClick={() => saveChanges(char, 'Ficha D&D')}>
              <Save className="h-4 w-4" /> Salvar Ficha D&amp;D
            </GoldButton>
          </div>
        </GrimoireCard>
      )}

      {/* TAB: PERSONALITY */}
      {tab === 'personality' && (
        <GrimoireCard className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Traços de Personalidade</label>
              <textarea rows={3} value={char.personalityTraits} onChange={(e) => setChar({ ...char, personalityTraits: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Ideais</label>
              <textarea rows={3} value={char.ideals} onChange={(e) => setChar({ ...char, ideals: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Vínculos</label>
              <textarea rows={3} value={char.bonds} onChange={(e) => setChar({ ...char, bonds: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Defeitos</label>
              <textarea rows={3} value={char.flaws} onChange={(e) => setChar({ ...char, flaws: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Objetivos</label>
              <textarea rows={3} value={char.goals} onChange={(e) => setChar({ ...char, goals: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Motivações</label>
              <textarea rows={3} value={char.motivations} onChange={(e) => setChar({ ...char, motivations: e.target.value })} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end">
            <GoldButton disabled={saving} onClick={() => saveChanges(char, 'Personalidade')}>
              <Save className="h-4 w-4" /> Salvar Personalidade
            </GoldButton>
          </div>
        </GrimoireCard>
      )}

      {/* TAB: STORY */}
      {tab === 'story' && (
        <GrimoireCard className="space-y-4 p-6">
          <div>
            <label className={labelClass}>Origem</label>
            <textarea rows={2} value={char.origin} onChange={(e) => setChar({ ...char, origin: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>História Completa</label>
            <textarea rows={8} value={char.backstory} onChange={(e) => setChar({ ...char, backstory: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Segredos</label>
            <textarea rows={2} value={char.secrets} onChange={(e) => setChar({ ...char, secrets: e.target.value })} className={inputClass} />
          </div>
          <div className="flex justify-end">
            <GoldButton disabled={saving} onClick={() => saveChanges(char, 'História')}>
              <Save className="h-4 w-4" /> Salvar História
            </GoldButton>
          </div>
        </GrimoireCard>
      )}

      {/* TAB: MUSICAL IDENTITY */}
      {tab === 'music' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <GrimoireCard className="p-5">
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-[#f2e8d5]">
                <Music className="h-4 w-4 text-[#c89d4a]" /> 6 Artistas Selecionados
              </h3>
              <ul className="space-y-2 text-sm">
                {char.artists.map((a, i) => (
                  <li key={a.id} className="rounded border border-[#332c23] bg-[#151310] px-3 py-2">
                    <span className="mr-2 text-xs text-[#c89d4a]">{i + 1}.</span>
                    <strong className="text-[#f2e8d5]">{a.name}</strong>
                    {a.genres.length > 0 && <span className="ml-2 text-xs text-[#8f8370]">({a.genres.slice(0, 3).join(', ')})</span>}
                    {a.catalogUrl && <a href={a.catalogUrl} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-xs text-[#d8b162] hover:underline">Catálogo <ExternalLink className="h-3 w-3" /></a>}
                  </li>
                ))}
              </ul>
            </GrimoireCard>
            <GrimoireCard className="p-5">
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-[#f2e8d5]">
                <Music className="h-4 w-4 text-[#c89d4a]" /> 7 Músicas Selecionadas
              </h3>
              <ul className="space-y-2 text-sm">
                {char.tracks.map((t, i) => (
                  <li key={t.id} className="rounded border border-[#332c23] bg-[#151310] px-3 py-2">
                    <span className="mr-2 text-xs text-[#c89d4a]">{i + 1}.</span>
                    <strong className="text-[#f2e8d5]">{t.title}</strong>
                    <span className="ml-2 text-xs text-[#9c907d]">— {t.artistName}</span>
                    {t.catalogUrl && <a href={t.catalogUrl} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-xs text-[#d8b162] hover:underline">Catálogo <ExternalLink className="h-3 w-3" /></a>}
                  </li>
                ))}
              </ul>
            </GrimoireCard>
          </div>
          <GrimoireCard className="p-5">
            <h3 className="font-display text-base font-semibold text-[#f2e8d5]">Interpretação Musical &amp; Síntese</h3>
            {char.musicProfile && (
              <p className="mt-2 text-sm text-[#d6cbb8]">{char.musicProfile.creativeSynthesis}</p>
            )}
            <p className="mt-3 text-sm text-[#b5a996]">{char.musicInterpretation}</p>
          </GrimoireCard>
        </div>
      )}

      {/* TAB: MUSICAL TALENTS */}
      {tab === 'talents' && (
        <div className="space-y-4">
          {char.talents.length === 0 ? (
            <GrimoireCard className="p-8 text-center text-sm text-[#9c907d]">
              Nenhum talento musical registrado para este personagem.
            </GrimoireCard>
          ) : (
            char.talents.map((t) => (
              <GrimoireCard key={t.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#f4d799]">{t.name}</h3>
                      <GrimoireBadge tone="amber">HOMEBREW MUSICAL</GrimoireBadge>
                      <GrimoireBadge
                        tone={
                          t.status === 'approved'
                            ? 'emerald'
                            : t.status === 'rejected'
                            ? 'crimson'
                            : t.status === 'disabled'
                            ? 'stone'
                            : 'gold'
                        }
                      >
                        {t.status === 'approved'
                          ? 'Aprovado pelo Mestre'
                          : t.status === 'rejected'
                          ? 'Rejeitado'
                          : t.status === 'disabled'
                          ? 'Desativado'
                          : 'Aguardando Aprovação'}
                      </GrimoireBadge>
                    </div>
                    <p className="mt-1 text-xs text-[#9b8f7a]">Origem musical: {t.musicalOrigin}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(['approved', 'rejected', 'disabled'] as TalentStatus[]).map((st) => (
                      <SecondaryButton
                        key={st}
                        onClick={() => updateTalent(t.id, { status: st })}
                        className="px-2.5 py-1 text-xs"
                      >
                        {st === 'approved' ? 'Aprovar' : st === 'rejected' ? 'Rejeitar' : 'Desativar'}
                      </SecondaryButton>
                    ))}
                  </div>
                </div>

                <p className="mt-3 text-sm text-[#e5dccb]">{t.description}</p>
                <div className="mt-3 rounded-lg border border-[#342e25] bg-[#151310] p-3 text-xs space-y-1.5">
                  <div>
                    <strong className="text-[#d8b162]">Efeito Mecânico:</strong> {t.mechanicalEffect}
                  </div>
                  <div>
                    <strong className="text-[#d8b162]">Ativação:</strong> {t.activationCondition} •{' '}
                    <strong className="text-[#d8b162]">Duração:</strong> {t.duration} •{' '}
                    <strong className="text-[#d8b162]">Usos:</strong> {t.usesFormula} (máx. {t.maxUses})
                  </div>
                  <div>
                    <strong className="text-[#d8b162]">Limitações:</strong> {t.limitations}
                  </div>
                  <div>
                    <strong className="text-[#d8b162]">Balanceamento Determinístico:</strong> {t.balanceAssessment}
                  </div>
                </div>
              </GrimoireCard>
            ))
          )}
        </div>
      )}

      {/* TAB: VERSION HISTORY */}
      {tab === 'history' && (
        <div className="space-y-3">
          {versions.map((v) => (
            <GrimoireCard key={v.id} className="flex items-center justify-between p-4">
              <div className="flex items-start gap-3">
                <History className="mt-0.5 h-4 w-4 text-[#c89d4a]" />
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-[#f2e8d5]">
                    Versão #{v.versionNumber} — {v.sectionModified}
                    <GrimoireBadge tone="stone">{v.origin === 'ai' ? 'IA' : 'Manual'}</GrimoireBadge>
                  </div>
                  <div className="text-xs text-[#9c907d]">{v.description}</div>
                  <div className="mt-0.5 text-[11px] text-[#756b5b]">
                    {new Date(v.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>
              <SecondaryButton
                onClick={async () => {
                  const restored = await window.rpgApi.characters.restoreVersion(v.id);
                  setChar(restored);
                  await load();
                  onNotify(`Restaurado para versão #${v.versionNumber}.`);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restaurar
              </SecondaryButton>
            </GrimoireCard>
          ))}
        </div>
      )}
    </div>
  );
}
