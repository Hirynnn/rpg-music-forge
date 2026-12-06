import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  AIProvider,
  Campaign,
  CampaignLoreEntry,
  CampaignRule,
  Character,
  MusicArtistSelection,
  MusicProfileAnalysis,
  MusicTrackSelection,
  MusicalTalent,
  WizardDraft,
} from '../../shared/types';
import { validateMusicalTalentBalance } from './rulesEngine';

export const AVAILABLE_AI_MODELS: Record<AIProvider, Array<{ id: string; label: string }>> = {
  google: [
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Atual e rápido)' },
    { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Equilíbrio entre qualidade e velocidade)' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Econômico)' },
    { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview (Narrativa complexa)' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Compatibilidade)' },
  ],
  claude: [
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (Rápido e equilibrado)' },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (Mais rápido)' },
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (Raciocínio avançado)' },
    { id: 'claude-fable-5-2', label: 'Claude Fable 5.2 (Raciocínio complexo)' },
  ],
  groq: [
    { id: 'openai/gpt-oss-120b', label: 'GPT OSS 120B (Maior qualidade)' },
    { id: 'openai/gpt-oss-20b', label: 'GPT OSS 20B (Mais rápido)' },
  ],
};

export const DEFAULT_AI_MODELS: Record<AIProvider, string> = {
  google: 'gemini-3.8-flash',
  claude: 'claude-sonnet-5-5',
  groq: 'openai/gpt-oss-120b',
};

const MusicProfileSchema = z.object({
  dominantGenres: z.array(z.string()).default([]),
  styles: z.array(z.string()).default([]),
  diversityScore: z.number().min(0).max(100).default(50),
  recurringArtists: z.array(z.string()).default([]),
  aestheticTraits: z.array(z.string()).default([]),
  themesAndAtmospheres: z.array(z.string()).default([]),
  energyLevel: z.enum(['baixa', 'moderada', 'alta', 'intensa', 'dinâmica']).default('dinâmica'),
  predominantInfluences: z.array(z.string()).default([]),
  creativeSynthesis: z.string(),
  limitationsNote: z.string(),
});

const GeneratedCharacterSchema = z.object({
  name: z.string().min(1),
  raceOrSpecies: z.string().catch(''),
  characterClass: z.string().catch(''),
  subclass: z.string().default(''),
  background: z.string().catch(''),
  alignment: z.string().default('Neutro'),
  languages: z.array(z.string()).default(['Comum']),
  proficiencies: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  equipment: z
    .array(
      z.object({
        name: z.string(),
        quantity: z.number().int().min(1).default(1),
        weight: z.string().default('1 kg'),
        equipped: z.boolean().default(true),
        notes: z.string().default(''),
      })
    )
    .default([]),
  attacks: z
    .array(
      z.object({
        name: z.string(),
        attackBonus: z.string().default('+3'),
        damage: z.string().default('1d8+1'),
        damageType: z.string().default('Cortante'),
        notes: z.string().default(''),
      })
    )
    .default([]),
  spells: z
    .array(
      z.object({
        name: z.string(),
        level: z.number().int().min(0).max(9).default(0),
        school: z.string().default('Evocação'),
        castingTime: z.string().default('1 ação'),
        range: z.string().default('18 m'),
        description: z.string(),
        source: z.enum(['official_srd', 'homebrew', 'campaign']).default('official_srd'),
      })
    )
    .default([]),
  features: z
    .array(
      z.object({
        name: z.string(),
        source: z.enum(['class', 'subclass', 'species', 'background', 'campaign', 'homebrew']).default('class'),
        level: z.number().int().min(1).default(1),
        description: z.string(),
      })
    )
    .default([]),
  personalityTraits: z.string(),
  ideals: z.string(),
  bonds: z.string(),
  flaws: z.string(),
  appearance: z.string(),
  behaviors: z.string(),
  origin: z.string(),
  backstory: z.string(),
  importantEvents: z.array(z.string()).default([]),
  secrets: z.string().default(''),
  goals: z.string(),
  motivations: z.string(),
  musicInterpretation: z.string(),
});

const GeneratedTalentsSchema = z.object({
  talents: z
    .array(
      z.object({
        name: z.string().min(2),
        category: z.string().default('Talento Musical (Homebrew)'),
        description: z.string().min(10),
        musicalOrigin: z.string(),
        inspirations: z.array(z.string()).default([]),
        requirements: z.string().default('Nenhum'),
        mechanicalEffect: z.string().min(10),
        duration: z.string().default('1 minuto'),
        limitations: z.string().default('1 vez por descanso longo'),
        usesFormula: z.string().default('1/Descanso Longo'),
        maxUses: z.number().int().min(1).max(6).default(1),
        activationCondition: z.string().default('Ação Bônus'),
        recommendedLevel: z.number().int().min(1).max(20).default(1),
      })
    )
    .min(1)
    .max(4),
});

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function getRetryableAIStatus(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = error.status;
    if (typeof status === 'number' && [500, 502, 503, 504].includes(status)) return status;
  }
  if (error instanceof Error) {
    const match = error.message.match(/(?:"code"\s*:\s*|HTTP\s+)(500|502|503|504)\b/i);
    if (match) return Number(match[1]);
  }
  return null;
}

class AIProviderHttpError extends Error {
  constructor(provider: string, status: number) {
    const guidance =
      status === 401
        ? ` A chave ${provider} foi recusada. Confira se ela está ativa e pertence a esse provedor; você pode substituí-la em Configurações.`
        : status === 403
          ? ` O acesso foi negado por ${provider}; confira as permissões e o acesso ao modelo selecionado.`
          : status === 429
            ? ` O limite de requisições de ${provider} foi atingido; aguarde e tente novamente.`
            : '';
    super(`${provider} API respondeu HTTP ${status}.${guidance}`);
    this.name = 'AIProviderHttpError';
    this.status = status;
  }

  readonly status: number;
}

export function buildDeterministicMusicPreview(
  artists: MusicArtistSelection[],
  tracks: MusicTrackSelection[]
): MusicProfileAnalysis {
  const genreCounts = new Map<string, number>();
  for (const a of artists) {
    for (const g of [...a.genres, ...a.tags]) {
      const key = g.trim().toLowerCase();
      if (key) genreCounts.set(key, (genreCounts.get(key) ?? 0) + 1);
    }
  }
  for (const t of tracks) {
    for (const g of [...t.genres, ...t.tags]) {
      const key = g.trim().toLowerCase();
      if (key) genreCounts.set(key, (genreCounts.get(key) ?? 0) + 1);
    }
  }

  const sortedGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([g]) => g);

  const trackArtistCounts = new Map<string, number>();
  for (const t of tracks) {
    if (t.artistName) {
      trackArtistCounts.set(t.artistName, (trackArtistCounts.get(t.artistName) ?? 0) + 1);
    }
  }
  const recurringArtists = [...trackArtistCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([name]) => name);

  const uniqueArtistsInTracks = new Set(tracks.map((t) => t.artistName.toLowerCase())).size;
  const diversityScore = Math.min(100, Math.round(((sortedGenres.length * 10 + uniqueArtistsInTracks * 8) / 116) * 100));

  return {
    dominantGenres: sortedGenres.length ? sortedGenres : ['Metadados de gênero não informados no catálogo'],
    styles: sortedGenres.slice(0, 4),
    diversityScore,
    recurringArtists,
    aestheticTraits: sortedGenres.length
      ? [`Atmosfera inspirada em ${sortedGenres.slice(0, 3).join(', ')}`]
      : ['Identidade eclética baseada nas escolhas manuais'],
    themesAndAtmospheres: ['Interpretação artística sujeita à síntese narrativa'],
    energyLevel: 'dinâmica',
    predominantInfluences: artists.map((a) => a.name).slice(0, 4),
    creativeSynthesis:
      `Seleção composta por ${artists.length} artistas e ${tracks.length} músicas. ` +
      (sortedGenres.length
        ? `Predominância observada nos metadados: ${sortedGenres.slice(0, 3).join(', ')}.`
        : 'O catálogo retornou poucos gêneros explícitos; a IA usará apenas os nomes reais fornecidos sem inventar fatos.'),
    limitationsNote:
      'Análise gerada como interpretação artística para RPG, não como avaliação psicológica. Metadados ausentes não são inventados.',
  };
}

export async function retryAIRequest<T>(
  request: () => Promise<T>,
  onRetry?: (attempt: number) => void
): Promise<T> {
  const retryDelaysMs = [1500, 3500];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      const status = getRetryableAIStatus(error);
      if (status === null || attempt >= retryDelaysMs.length) throw error;
      onRetry?.(attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
    }
  }
}

export class GeminiService {
  private createClient(apiKey: string): GoogleGenAI {
    if (!apiKey || !apiKey.trim()) {
      throw new Error('Chave de API não configurada. Configure o provedor em Configurações.');
    }
    return new GoogleGenAI({ apiKey: apiKey.trim() });
  }

  private async requestText(
    provider: AIProvider,
    apiKey: string,
    model: string,
    prompt: string,
    structured = true
  ): Promise<string> {
    if (!apiKey.trim()) throw new Error('Chave de API não configurada.');

    if (provider === 'google') {
      const ai = this.createClient(apiKey);
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        ...(structured ? { config: { responseMimeType: 'application/json' } } : {}),
      });
      return (response.text ?? '').trim();
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90_000);
    try {
      const isClaude = provider === 'claude';
      const response = await fetch(
        isClaude ? 'https://api.anthropic.com/v1/messages' : 'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: isClaude
            ? {
                'content-type': 'application/json',
                'x-api-key': apiKey.trim(),
                'anthropic-version': '2023-06-01',
              }
            : {
                'content-type': 'application/json',
                Authorization: `Bearer ${apiKey.trim()}`,
              },
          body: JSON.stringify(
            isClaude
              ? { model, max_tokens: 8192, messages: [{ role: 'user', content: prompt }] }
              : { model, max_completion_tokens: 8192, messages: [{ role: 'user', content: prompt }] }
          ),
          signal: controller.signal,
        }
      );
      if (!response.ok) {
        throw new AIProviderHttpError(isClaude ? 'Claude' : 'Groq', response.status);
      }

      if (isClaude) {
        const data = (await response.json()) as { content?: Array<{ type?: string; text?: string }> };
        return (data.content ?? [])
          .filter((block) => block.type === 'text')
          .map((block) => block.text ?? '')
          .join('')
          .trim();
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      return data.choices?.[0]?.message?.content?.trim() ?? '';
    } catch (err) {
      if (controller.signal.aborted) throw new Error('A solicitação à IA excedeu 90 segundos.');
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async generateText(
    provider: AIProvider,
    apiKey: string,
    model: string,
    prompt: string,
    onRetry?: (attempt: number) => void,
    structured = true
  ): Promise<string> {
    return retryAIRequest(() => this.requestText(provider, apiKey, model, prompt, structured), onRetry);
  }

  async testConnection(provider: AIProvider, apiKey: string, model: string): Promise<{ ok: boolean; message: string }> {
    try {
      const text = await this.generateText(provider, apiKey, model, 'Responda apenas com a palavra: CONECTADO', undefined, false);
      if (text) return { ok: true, message: `Conexão com ${model} validada com sucesso.` };
      return { ok: false, message: 'O modelo respondeu vazio.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : `Falha ao conectar com ${provider}.`,
      };
    }
  }

  async analyzeMusicalProfile(
    provider: AIProvider,
    apiKey: string,
    model: string,
    artists: MusicArtistSelection[],
    tracks: MusicTrackSelection[],
    onRetry?: (attempt: number) => void
  ): Promise<MusicProfileAnalysis> {
    const deterministicBase = buildDeterministicMusicPreview(artists, tracks);

    const prompt = `Você é um especialista em narrativa de RPG de mesa (D&D) e curadoria estética musical.
Analise EXCLUSIVAMENTE os dados abaixo (6 artistas e 7 músicas selecionados manualmente pelo jogador).

REGRAS OBRIGATÓRIAS:
1. NÃO invente gêneros musicais, biografias ou fatos que não estejam nos dados ou que você não tenha certeza factual. Se faltarem metadados, reconheça a limitação explicitamente.
2. NÃO busque nem reproduza letras de músicas.
3. Apresente a síntese como uma criação artística/estética para RPG, jamais como avaliação psicológica real do jogador.
4. Responda APENAS em JSON válido no formato especificado.

ARTISTAS:
${JSON.stringify(
  artists.map((a) => ({ name: a.name, country: a.country, genres: a.genres, tags: a.tags })),
  null,
  2
)}

MÚSICAS:
${JSON.stringify(
  tracks.map((t) => ({ title: t.title, artist: t.artistName, album: t.albumName, genres: t.genres, tags: t.tags })),
  null,
  2
)}

Base determinística observada:
${JSON.stringify(deterministicBase, null, 2)}

Retorne JSON com os campos:
{
  "dominantGenres": string[],
  "styles": string[],
  "diversityScore": number (0 a 100),
  "recurringArtists": string[],
  "aestheticTraits": string[],
  "themesAndAtmospheres": string[],
  "energyLevel": "baixa" | "moderada" | "alta" | "intensa" | "dinâmica",
  "predominantInfluences": string[],
  "creativeSynthesis": string (2 a 4 frases em português),
  "limitationsNote": string (nota curta reconhecendo limites dos metadados)
}`;

    const text = await this.generateText(provider, apiKey, model, prompt, onRetry);
    const parsed = JSON.parse(extractJsonText(text));
    return MusicProfileSchema.parse(parsed);
  }

  async generateCharacterSheet(params: {
    provider: AIProvider;
    apiKey: string;
    model: string;
    draft: WizardDraft;
    musicProfile: MusicProfileAnalysis;
    campaign: Campaign | null;
    lore: CampaignLoreEntry[];
    rules: CampaignRule[];
    existingCharacters: Array<{ id: string; name: string; raceOrSpecies: string; characterClass: string }>;
  }, onRetry?: (attempt: number) => void): Promise<z.infer<typeof GeneratedCharacterSchema>> {
    const { draft, musicProfile, campaign, lore, rules, existingCharacters, model, provider } = params;

    const loreContext = campaign
      ? {
          campaignName: campaign.name,
          worldName: campaign.worldName,
          setting: campaign.setting,
          narrativeGenre: campaign.narrativeGenre,
          tone: campaign.tone,
          mainStory: campaign.mainStory,
          specialRules: campaign.specialRules,
          loreEntries: lore.map((l) => ({ category: l.category, title: l.title, content: l.content })),
          activeRules: rules.filter((r) => r.isActive).map((r) => ({ title: r.title, description: r.description })),
          existingCharacters,
        }
      : null;

    const prompt = `Você é um arquiteto narrativo sênior de Dungeons & Dragons (${draft.edition}).
Crie o conteúdo narrativo e estrutural da ficha do personagem em Português do Brasil.

REGRAS OBRIGATÓRIAS:
1. Respeite estritamente a edição escolhida: D&D ${draft.edition}. Use apenas conteúdo compatível com SRD ${draft.edition} e regras da campanha informadas. Nunca apresente conteúdo homebrew como oficial.
2. Preserve rigorosamente todas as informações fornecidas pelo jogador. Se knowledgeLevel === "complete_story" e houver história completa, NÃO reescreva nem substitua a história do jogador; apenas organize e integre com respeito.
3. NÃO determine raça, classe ou alinhamento automaticamente pela música. A música inspira personalidade, atmosfera, simbolismos e comportamento de forma natural, sem virar uma lista de referências a nomes de músicas na história.
4. Se houver campanha, seja 100% coerente com a lore, regiões, facções, NPCs e personagens existentes. Não invente fatos incompatíveis.
5. Respeite absolutamente as restrições de conteúdo (o que o jogador NÃO quer na história).
6. Se raça/espécie, classe ou antecedente estiverem em branco nos dados do jogador, escolha opções válidas e coerentes com o conceito e a campanha; NUNCA retorne esses campos vazios.
7. Preserve exatamente qualquer raça/espécie, classe ou antecedente que o jogador já escolheu.
8. Responda APENAS em JSON válido.

DADOS DO JOGADOR:
${JSON.stringify(
  {
    knowledgeLevel: draft.knowledgeLevel,
    name: draft.name,
    concept: draft.concept,
    mainIdea: draft.mainIdea,
    appearance: draft.appearance,
    personalityHint: draft.personalityHint,
    originHint: draft.originHint,
    goalsHint: draft.goalsHint,
    motivationsHint: draft.motivationsHint,
    fullStoryProvided: draft.fullStoryProvided,
    edition: draft.edition,
    level: draft.level,
    raceOrSpecies: draft.raceOrSpecies,
    characterClass: draft.characterClass,
    subclass: draft.subclass,
    background: draft.background,
    alignment: draft.alignment,
    abilities: draft.abilities,
    dmCustomRules: draft.dmCustomRules,
    narrativeTone: draft.narrativeTone,
    freeObservations: draft.freeObservations,
    contentRestrictions: draft.contentRestrictions,
  },
  null,
  2
)}

PERFIL MUSICAL (apenas inspiração estética/narrativa):
${JSON.stringify(musicProfile, null, 2)}

CONTEXTO DA CAMPANHA:
${loreContext ? JSON.stringify(loreContext, null, 2) : 'Personagem independente (sem campanha vinculada).'}

Retorne JSON com:
{
  "name": string,
  "raceOrSpecies": string,
  "characterClass": string,
  "subclass": string,
  "background": string,
  "alignment": string,
  "languages": string[],
  "proficiencies": string[],
  "skills": string[] (chaves em inglês do D&D como "perception", "stealth", "persuasion", "athletics", "arcana"),
  "equipment": [{ "name": string, "quantity": number, "weight": string, "equipped": boolean, "notes": string }],
  "attacks": [{ "name": string, "attackBonus": string, "damage": string, "damageType": string, "notes": string }],
  "spells": [{ "name": string, "level": number, "school": string, "castingTime": string, "range": string, "description": string, "source": "official_srd" | "homebrew" | "campaign" }],
  "features": [{ "name": string, "source": "class" | "subclass" | "species" | "background" | "campaign" | "homebrew", "level": number, "description": string }],
  "personalityTraits": string,
  "ideals": string,
  "bonds": string,
  "flaws": string,
  "appearance": string,
  "behaviors": string,
  "origin": string,
  "backstory": string,
  "importantEvents": string[],
  "secrets": string,
  "goals": string,
  "motivations": string,
  "musicInterpretation": string
}`;

    const text = await this.generateText(provider, params.apiKey, model, prompt, onRetry);
    const parsed = JSON.parse(extractJsonText(text));
    const generated = GeneratedCharacterSchema.parse(parsed);
    const missingChoiceFields = (['raceOrSpecies', 'characterClass', 'background'] as const).filter(
      (field) => !generated[field].trim()
    );
    if (missingChoiceFields.length === 0) return generated;

    const missingLabels: Record<(typeof missingChoiceFields)[number], string> = {
      raceOrSpecies: 'raça ou espécie',
      characterClass: 'classe',
      background: 'antecedente',
    };
    const repairPrompt = `Complete as escolhas obrigatórias que ficaram vazias na ficha de D&D ${draft.edition}.
Use as escolhas já preenchidas sem alterá-las. Para campos sem escolha do jogador, proponha uma opção válida e coerente com o conceito, a história e a campanha. Não use a música para decidir raça, classe ou antecedente. Nenhum campo pode ficar vazio.

Escolhas do jogador:
${JSON.stringify(
  {
    edition: draft.edition,
    level: draft.level,
    raceOrSpecies: draft.raceOrSpecies,
    characterClass: draft.characterClass,
    subclass: draft.subclass,
    background: draft.background,
    concept: draft.concept,
    mainIdea: draft.mainIdea,
    originHint: draft.originHint,
    appearance: draft.appearance,
    goalsHint: draft.goalsHint,
    motivationsHint: draft.motivationsHint,
    fullStoryProvided: draft.fullStoryProvided,
    campaign: loreContext,
  },
  null,
  2
)}

Trechos da ficha já gerada:
${JSON.stringify(
  {
    name: generated.name,
    origin: generated.origin,
    backstory: generated.backstory,
    goals: generated.goals,
    characterChoices: {
      raceOrSpecies: generated.raceOrSpecies,
      characterClass: generated.characterClass,
      background: generated.background,
    },
  },
  null,
  2
)}

Complete estes campos: ${missingChoiceFields.map((field) => missingLabels[field]).join(', ')}.
Retorne somente JSON válido com as chaves "raceOrSpecies", "characterClass" e "background", todas com valores não vazios.`;
    const repairText = await this.generateText(provider, params.apiKey, model, repairPrompt, onRetry);
    let repairParsed: unknown;
    try {
      repairParsed = JSON.parse(extractJsonText(repairText));
    } catch {
      throw new Error(
        `A IA deixou ${missingChoiceFields.map((field) => missingLabels[field]).join(', ')} em branco e não conseguiu completar esses campos. Tente novamente ou escolha-os manualmente no passo Regras de D&D.`
      );
    }
    const repairedChoices = z
      .object({
        raceOrSpecies: z.string().trim().min(1),
        characterClass: z.string().trim().min(1),
        background: z.string().trim().min(1),
      })
      .safeParse(repairParsed);
    if (!repairedChoices.success) {
      throw new Error(
        `A IA deixou ${missingChoiceFields.map((field) => missingLabels[field]).join(', ')} em branco e não conseguiu completar esses campos. Tente novamente ou escolha-os manualmente no passo Regras de D&D.`
      );
    }
    return { ...generated, ...repairedChoices.data };
  }

  async generateMusicalTalents(params: {
    provider: AIProvider;
    apiKey: string;
    model: string;
    characterName: string;
    characterClass: string;
    level: number;
    edition: string;
    artists: MusicArtistSelection[];
    tracks: MusicTrackSelection[];
    musicProfile: MusicProfileAnalysis;
    characterId: string;
  }, onRetry?: (attempt: number) => void): Promise<MusicalTalent[]> {
    const prompt = `Você é um designer de mecânicas de D&D (${params.edition}) especializado em talentos HOMEBREW equilibrados inspirados em identidade musical.

Crie 2 talentos musicais homebrew distintos e equilibrados para o personagem:
- Nome: ${params.characterName}
- Classe: ${params.characterClass}
- Nível: ${params.level}
- Artistas escolhidos: ${params.artists.map((a) => a.name).join(', ')}
- Músicas escolhidas: ${params.tracks.map((t) => `${t.title} (${t.artistName})`).join(', ')}
- Síntese musical: ${params.musicProfile.creativeSynthesis}

REGRAS DE BALANCEAMENTO OBRIGATÓRIAS:
1. Todos os talentos são HOMEBREW e devem ter escopo justo para o nível ${params.level}.
2. NUNCA conceda turnos extras, ações extras ilimitadas, morte instantânea ou imunidade total.
3. Defina claramente condição de ativação (ex: Ação Bônus, Reação, Ação), duração, limitações e quantidade de usos por descanso.
4. Responda APENAS em JSON válido.

Formato:
{
  "talents": [
    {
      "name": string,
      "category": "Talento Musical (Homebrew)",
      "description": string,
      "musicalOrigin": string,
      "inspirations": string[],
      "requirements": string,
      "mechanicalEffect": string,
      "duration": string,
      "limitations": string,
      "usesFormula": string,
      "maxUses": number (1 a 4),
      "activationCondition": string,
      "recommendedLevel": number
    }
  ]
}`;

    const text = await this.generateText(params.provider, params.apiKey, params.model, prompt, onRetry);
    const parsed = JSON.parse(extractJsonText(text));
    const validated = GeneratedTalentsSchema.parse(parsed);
    const now = new Date().toISOString();

    return validated.talents.map((t, index) => {
      const rawTalent: MusicalTalent = {
        id: `talent-${Date.now()}-${index}`,
        characterId: params.characterId,
        name: t.name,
        category: t.category,
        description: t.description,
        musicalOrigin: t.musicalOrigin,
        inspirations: t.inspirations,
        requirements: t.requirements,
        mechanicalEffect: t.mechanicalEffect,
        duration: t.duration,
        limitations: t.limitations,
        usesFormula: t.usesFormula,
        maxUses: t.maxUses,
        activationCondition: t.activationCondition,
        recommendedLevel: t.recommendedLevel,
        balanceAssessment: '',
        balanceScore: 80,
        isHomebrew: true,
        status: 'pending',
        dmNotes: '',
        createdAt: now,
        updatedAt: now,
      };
      return validateMusicalTalentBalance(rawTalent, params.level).talent;
    });
  }

  async smartEditSection(params: {
    provider: AIProvider;
    apiKey: string;
    model: string;
    character: Character;
    section: 'backstory' | 'personality' | 'goals' | 'origin' | 'musicInterpretation';
    instruction: string;
    campaignLoreSummary?: string;
  }): Promise<{ proposedText: string; summaryOfChanges: string }> {
    const currentTextMap: Record<typeof params.section, string> = {
      backstory: params.character.backstory,
      personality: `Traços: ${params.character.personalityTraits}\nIdeais: ${params.character.ideals}\nVínculos: ${params.character.bonds}\nDefeitos: ${params.character.flaws}`,
      goals: params.character.goals,
      origin: params.character.origin,
      musicInterpretation: params.character.musicInterpretation,
    };

    const prompt = `Você é um editor narrativo assistente de D&D.
Modifique SOMENTE a seção "${params.section}" do personagem "${params.character.name}" (${params.character.raceOrSpecies}, ${params.character.characterClass} nível ${params.character.level}).
NÃO altere atributos, classe, raça, talentos mecânicos ou retrato.

Texto atual da seção:
"""
${currentTextMap[params.section]}
"""

Instrução do usuário:
"${params.instruction}"

${params.campaignLoreSummary ? `Contexto da campanha:\n${params.campaignLoreSummary}` : ''}

Responda APENAS em JSON válido:
{
  "proposedText": string,
  "summaryOfChanges": string
}`;

    const text = await this.generateText(params.provider, params.apiKey, params.model, prompt);
    const parsed = JSON.parse(extractJsonText(text));
    return z
      .object({
        proposedText: z.string().min(1),
        summaryOfChanges: z.string().min(1),
      })
      .parse(parsed);
  }

  async analyzeLoreConsistency(params: {
    provider: AIProvider;
    apiKey: string;
    model: string;
    campaign: Campaign;
    lore: CampaignLoreEntry[];
    characters: Character[];
  }): Promise<{
    overallStatus: 'consistent' | 'warnings';
    findings: Array<{ characterId: string; characterName: string; issue: string; suggestion: string }>;
  }> {
    const prompt = `Analise a consistência entre a lore atualizada da campanha "${params.campaign.name}" e os personagens vinculados.
NÃO reescreva os personagens automaticamente; apenas liste possíveis inconsistências e sugestões para o mestre decidir.

Lore da campanha:
${JSON.stringify(
  loreSummary(params.campaign, params.lore),
  null,
  2
)}

Personagens:
${JSON.stringify(
  params.characters.map((c) => ({
    id: c.id,
    name: c.name,
    origin: c.origin,
    backstory: c.backstory.slice(0, 800),
    goals: c.goals,
  })),
  null,
  2
)}

Responda em JSON:
{
  "overallStatus": "consistent" | "warnings",
  "findings": [{ "characterId": string, "characterName": string, "issue": string, "suggestion": string }]
}`;

    const text = await this.generateText(params.provider, params.apiKey, params.model, prompt);
    const parsed = JSON.parse(extractJsonText(text));
    return z
      .object({
        overallStatus: z.enum(['consistent', 'warnings']),
        findings: z
          .array(
            z.object({
              characterId: z.string(),
              characterName: z.string(),
              issue: z.string(),
              suggestion: z.string(),
            })
          )
          .default([]),
      })
      .parse(parsed);
  }
}

function loreSummary(campaign: Campaign, lore: CampaignLoreEntry[]) {
  return {
    worldName: campaign.worldName,
    setting: campaign.setting,
    mainStory: campaign.mainStory,
    specialRules: campaign.specialRules,
    entries: lore.map((l) => ({ category: l.category, title: l.title, content: l.content })),
  };
}
