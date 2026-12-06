import { useState } from 'react';
import { Copy, Download, FileUp, Plus, Search, Sparkles, Trash2, Users } from 'lucide-react';
import { Campaign, Character } from '../../shared/types';
import {
  GoldButton,
  GrimoireBadge,
  GrimoireCard,
  SecondaryButton,
  SectionHeading,
  inputClass,
} from '../components/GrimoireUI';
import { MediaImage } from '../components/MediaImage';

export function CharactersPage({
  characters,
  campaigns,
  onOpenCharacter,
  onNewCharacter,
  onRefresh,
  onNotify,
}: {
  characters: Character[];
  campaigns: Campaign[];
  onOpenCharacter: (id: string) => void;
  onNewCharacter: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');

  const filtered = characters.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.characterClass.toLowerCase().includes(search.toLowerCase()) ||
      c.raceOrSpecies.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (campaignFilter === 'independent') return !c.campaignId;
    if (campaignFilter !== 'all') return c.campaignId === campaignFilter;
    return true;
  });

  const independentChars = filtered.filter((c) => !c.campaignId);
  const campaignChars = filtered.filter((c) => Boolean(c.campaignId));

  const renderCard = (c: Character) => (
    <GrimoireCard key={c.id} className="flex flex-col overflow-hidden">
      <div onClick={() => onOpenCharacter(c.id)} className="cursor-pointer">
        <MediaImage filePath={c.portraitPath} alt={c.name} className="h-40 w-full" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div onClick={() => onOpenCharacter(c.id)} className="cursor-pointer">
          <h3 className="font-display text-base font-semibold text-[#f2e8d5]">{c.name}</h3>
          <p className="mt-0.5 text-xs text-[#b5a790]">
            {c.raceOrSpecies} • {c.characterClass} Nv {c.level}
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <GrimoireBadge tone="stone">D&amp;D {c.edition}</GrimoireBadge>
          {c.campaignName ? (
            <GrimoireBadge tone="gold">{c.campaignName}</GrimoireBadge>
          ) : (
            <GrimoireBadge tone="stone">Independente</GrimoireBadge>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-[#2b261e] pt-3 mt-4 text-xs">
          <span className="text-[11px] text-[#7c705d]">
            {new Date(c.updatedAt).toLocaleDateString('pt-BR')}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              title="Exportar PDF"
              onClick={async () => {
                const path = await window.rpgApi.export.characterPdf(c.id);
                if (path) onNotify('PDF exportado com sucesso.');
              }}
              className="rounded p-1.5 text-[#a69b89] hover:bg-[#2a251e] hover:text-[#e6c073]"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              title="Duplicar personagem"
              onClick={async () => {
                await window.rpgApi.characters.duplicate(c.id);
                await onRefresh();
                onNotify('Personagem duplicado.');
              }}
              className="rounded p-1.5 text-[#a69b89] hover:bg-[#2a251e] hover:text-[#e6c073]"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              title="Excluir personagem"
              onClick={async () => {
                if (!confirm(`Excluir "${c.name}" permanentemente?`)) return;
                await window.rpgApi.characters.delete(c.id);
                await onRefresh();
                onNotify('Personagem excluído.');
              }}
              className="rounded p-1.5 text-[#a69b89] hover:bg-[#2a251e] hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </GrimoireCard>
  );

  return (
    <div>
      <SectionHeading
        title="Personagens"
        subtitle="Gerencie fichas vinculadas a campanhas e heróis independentes."
        actions={
          <>
            <SecondaryButton
              onClick={async () => {
                try {
                  const imported = await window.rpgApi.export.importCharacterJson();
                  if (imported) {
                    await onRefresh();
                    onNotify(`Personagem "${imported.name}" importado!`);
                  }
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Falha ao importar JSON.', 'error');
                }
              }}
            >
              <FileUp className="h-4 w-4" /> Importar JSON
            </SecondaryButton>
            <GoldButton onClick={onNewCharacter}>
              <Sparkles className="h-4 w-4" /> Criar Personagem
            </GoldButton>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#7c705d]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, classe ou raça/espécie..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
          className={`${inputClass} w-64`}
        >
          <option value="all">Todas as origens</option>
          <option value="independent">Somente independentes</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              Campanha: {c.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <GrimoireCard className="p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-[#857559]" />
          <p className="mt-3 text-sm text-[#a69b89]">Nenhum personagem encontrado.</p>
          <div className="mt-4">
            <GoldButton onClick={onNewCharacter}>
              <Plus className="h-4 w-4" /> Criar Personagem
            </GoldButton>
          </div>
        </GrimoireCard>
      ) : (
        <div className="space-y-8">
          {campaignChars.length > 0 && (
            <div>
              <h2 className="mb-3 font-display text-lg font-semibold text-[#e9dec9]">
                Personagens de Campanha ({campaignChars.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {campaignChars.map(renderCard)}
              </div>
            </div>
          )}

          {independentChars.length > 0 && (
            <div>
              <h2 className="mb-3 font-display text-lg font-semibold text-[#e9dec9]">
                Personagens Independentes ({independentChars.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {independentChars.map(renderCard)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
