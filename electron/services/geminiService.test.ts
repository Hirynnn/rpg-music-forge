import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MusicProfileAnalysis, WizardDraft } from '../../shared/types';
import { GeminiService, retryAIRequest } from './geminiService';

const draft: WizardDraft = {
  id: 'draft-1',
  campaignId: null,
  playerId: null,
  knowledgeLevel: 'idea',
  name: 'Lira',
  concept: 'Uma musicista viajante',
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
  alignment: '',
  abilityMethod: 'standard_array',
  abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 15 },
  dmCustomRules: '',
  artists: [],
  tracks: [],
  narrativeTone: '',
  freeObservations: '',
  contentRestrictions: '',
  currentStep: 0,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const musicProfile: MusicProfileAnalysis = {
  dominantGenres: [],
  styles: [],
  diversityScore: 0,
  recurringArtists: [],
  aestheticTraits: [],
  themesAndAtmospheres: [],
  energyLevel: 'dinâmica',
  predominantInfluences: [],
  creativeSynthesis: '',
  limitationsNote: '',
};

function groqResponse(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
}

describe('AI provider requests', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retries a temporary 503 and reports the retry attempt', async () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    let attempts = 0;
    const request = retryAIRequest(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
      }
      return 'generated';
    }, onRetry);

    await vi.advanceTimersByTimeAsync(1500);
    await expect(request).resolves.toBe('generated');
    expect(attempts).toBe(2);
    expect(onRetry).toHaveBeenCalledWith(1);
  });

  it('does not retry non-transient errors', async () => {
    const request = vi.fn().mockRejectedValue(new Error('Invalid API key'));
    await expect(retryAIRequest(request)).rejects.toThrow('Invalid API key');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('sends Claude requests with its required authentication headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: 'text', text: 'CONECTADO' }] }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new GeminiService();

    await expect(service.testConnection('claude', 'test-claude-key', 'claude-sonnet-5-5')).resolves.toEqual({
      ok: true,
      message: 'Conexão com claude-sonnet-5-5 validada com sucesso.',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/messages',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-api-key': 'test-claude-key',
          'anthropic-version': '2023-06-01',
        }),
      })
    );
  });

  it('sends Groq requests using the OpenAI-compatible endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'CONECTADO' } }] }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new GeminiService();

    await expect(service.testConnection('groq', 'test-groq-key', 'openai/gpt-oss-120b')).resolves.toMatchObject({
      ok: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-groq-key' }),
      })
    );
  });

  it('reports provider HTTP errors without retrying or exposing the API key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new GeminiService();

    await expect(service.testConnection('groq', 'test-groq-key', 'openai/gpt-oss-120b')).resolves.toEqual({
      ok: false,
      message: 'Groq API respondeu HTTP 401. A chave Groq foi recusada. Confira se ela está ativa e pertence a esse provedor; você pode substituí-la em Configurações.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks Groq to complete blank character choices instead of failing validation', async () => {
    const generatedCharacter = {
      name: 'Lira',
      raceOrSpecies: '',
      characterClass: '',
      background: '',
      personalityTraits: 'Curiosa e determinada.',
      ideals: 'Liberdade.',
      bonds: 'Sua companhia de viagem.',
      flaws: 'Confia demais nos outros.',
      appearance: 'Usa um alaúde antigo.',
      behaviors: 'Costuma cantar ao caminhar.',
      origin: 'Viajante.',
      backstory: 'Lira percorre vilarejos em busca de histórias.',
      goals: 'Encontrar novas canções.',
      motivations: 'Preservar as histórias do povo.',
      musicInterpretation: 'Uma presença calorosa.',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqResponse(JSON.stringify(generatedCharacter)))
      .mockResolvedValueOnce(
        groqResponse(
          JSON.stringify({
            raceOrSpecies: 'Humana',
            characterClass: 'Barda',
            background: 'Artista',
          })
        )
      );
    vi.stubGlobal('fetch', fetchMock);
    const service = new GeminiService();

    const generated = await service.generateCharacterSheet({
      provider: 'groq',
      apiKey: 'test-groq-key',
      model: 'openai/gpt-oss-120b',
      draft,
      musicProfile,
      campaign: null,
      lore: [],
      rules: [],
      existingCharacters: [],
    });

    expect(generated).toMatchObject({
      raceOrSpecies: 'Humana',
      characterClass: 'Barda',
      background: 'Artista',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('explains how to proceed if the provider still omits required choices', async () => {
    const generatedCharacter = {
      name: 'Lira',
      raceOrSpecies: '',
      characterClass: '',
      background: '',
      personalityTraits: 'Curiosa.',
      ideals: 'Liberdade.',
      bonds: 'Sua família.',
      flaws: 'Impulsiva.',
      appearance: 'Usa roupas coloridas.',
      behaviors: 'Canta ao caminhar.',
      origin: 'Viajante.',
      backstory: 'Uma história.',
      goals: 'Viajar.',
      motivations: 'Conhecer o mundo.',
      musicInterpretation: 'Uma presença alegre.',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqResponse(JSON.stringify(generatedCharacter)))
      .mockResolvedValueOnce(groqResponse(JSON.stringify({ raceOrSpecies: '', characterClass: '', background: '' })));
    vi.stubGlobal('fetch', fetchMock);
    const service = new GeminiService();

    await expect(
      service.generateCharacterSheet({
        provider: 'groq',
        apiKey: 'test-groq-key',
        model: 'openai/gpt-oss-120b',
        draft,
        musicProfile,
        campaign: null,
        lore: [],
        rules: [],
        existingCharacters: [],
      })
    ).rejects.toThrow('Tente novamente ou escolha-os manualmente no passo Regras de D&D.');
  });
});
