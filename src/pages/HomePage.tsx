import { BookOpen, Plus, Sparkles, Users, Music, ArrowRight } from 'lucide-react';
import { Campaign, Character } from '../../shared/types';
import { GoldButton, GrimoireBadge, GrimoireCard, SecondaryButton, SectionHeading } from '../components/GrimoireUI';
import { MediaImage } from '../components/MediaImage';

export function HomePage({
  campaigns,
  characters,
  onNewCampaign,
  onNewCharacter,
  onOpenCampaign,
  onOpenCharacter,
  onNavigate,
}: {
  campaigns: Campaign[];
  characters: Character[];
  onNewCampaign: () => void;
  onNewCharacter: () => void;
  onOpenCampaign: (id: string) => void;
  onOpenCharacter: (id: string) => void;
  onNavigate: (tab: 'campaigns' | 'characters') => void;
}) {
  const recentCampaigns = campaigns.slice(0, 3);
  const recentCharacters = characters.slice(0, 4);

  return (
    <div>
      <SectionHeading
        title="Biblioteca do Mestre"
        subtitle="Forje campanhas, preserve a lore do seu universo e transforme gostos musicais em lendas de D&D."
        actions={
          <>
            <SecondaryButton onClick={onNewCampaign}>
              <Plus className="h-4 w-4" />
              Nova Campanha
            </SecondaryButton>
            <GoldButton onClick={onNewCharacter}>
              <Sparkles className="h-4 w-4" />
              Criar Personagem
            </GoldButton>
          </>
        }
      />

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GrimoireCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#9d917e]">Campanhas</span>
            <BookOpen className="h-4 w-4 text-[#c89d4a]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#f4ead5]">{campaigns.length}</div>
          <p className="mt-1 text-xs text-[#887c6a]">Universos e mesas registradas</p>
        </GrimoireCard>

        <GrimoireCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#9d917e]">Personagens</span>
            <Users className="h-4 w-4 text-[#c89d4a]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#f4ead5]">{characters.length}</div>
          <p className="mt-1 text-xs text-[#887c6a]">Fichas vinculadas e independentes</p>
        </GrimoireCard>

        <GrimoireCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#9d917e]">Identidade Musical</span>
            <Music className="h-4 w-4 text-[#c89d4a]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#f4ead5]">
            {characters.reduce((acc, c) => acc + c.talents.length, 0)}
          </div>
          <p className="mt-1 text-xs text-[#887c6a]">Talentos musicais homebrew gerados</p>
        </GrimoireCard>
      </div>

      <div className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#e9dec9]">Campanhas Recentes</h2>
          <button
            onClick={() => onNavigate('campaigns')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#d8b162] hover:underline"
          >
            Ver todas <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentCampaigns.length === 0 ? (
          <GrimoireCard className="p-8 text-center">
            <p className="text-sm text-[#9c907d]">
              Nenhuma campanha criada ainda. Comece criando um universo para compartilhar lore entre personagens.
            </p>
            <div className="mt-4">
              <SecondaryButton onClick={onNewCampaign}>
                <Plus className="h-4 w-4" /> Criar primeira campanha
              </SecondaryButton>
            </div>
          </GrimoireCard>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {recentCampaigns.map((camp) => (
              <GrimoireCard
                key={camp.id}
                onClick={() => onOpenCampaign(camp.id)}
                className="overflow-hidden"
              >
                <MediaImage filePath={camp.coverImagePath} alt={camp.name} kind="campaign" className="h-32 w-full" />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#f2e8d5]">{camp.name}</h3>
                    <GrimoireBadge>{camp.characterCount ?? 0} fichas</GrimoireBadge>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#9c907d]">
                    {camp.description || camp.worldName || 'Sem descrição'}
                  </p>
                  <div className="mt-3 text-[11px] text-[#756b5b]">
                    Atualizada em {new Date(camp.updatedAt).toLocaleDateString('pt-BR')}
                  </div>
                </div>
              </GrimoireCard>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#e9dec9]">Personagens Recentes</h2>
          <button
            onClick={() => onNavigate('characters')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#d8b162] hover:underline"
          >
            Ver todos <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentCharacters.length === 0 ? (
          <GrimoireCard className="p-8 text-center">
            <p className="text-sm text-[#9c907d]">
              Nenhum personagem criado ainda. Inicie a entrevista guiada para forjar seu primeiro herói.
            </p>
            <div className="mt-4">
              <GoldButton onClick={onNewCharacter}>
                <Sparkles className="h-4 w-4" /> Criar primeiro personagem
              </GoldButton>
            </div>
          </GrimoireCard>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentCharacters.map((char) => (
              <GrimoireCard
                key={char.id}
                onClick={() => onOpenCharacter(char.id)}
                className="overflow-hidden"
              >
                <MediaImage filePath={char.portraitPath} alt={char.name} className="h-36 w-full" />
                <div className="p-4">
                  <h3 className="font-display text-base font-semibold text-[#f2e8d5]">{char.name}</h3>
                  <p className="mt-0.5 text-xs text-[#b5a790]">
                    {char.raceOrSpecies} • {char.characterClass} Nv {char.level}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <GrimoireBadge tone="stone">D&amp;D {char.edition}</GrimoireBadge>
                    {char.campaignName ? (
                      <GrimoireBadge tone="gold">{char.campaignName}</GrimoireBadge>
                    ) : (
                      <GrimoireBadge tone="stone">Independente</GrimoireBadge>
                    )}
                  </div>
                </div>
              </GrimoireCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
