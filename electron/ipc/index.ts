import { app, dialog, ipcMain as electronIpcMain, safeStorage, shell, type IpcMainInvokeEvent } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  AppSettings,
  AIProvider,
  Campaign,
  CampaignLoreEntry,
  CampaignRule,
  Character,
  CharacterRelationship,
  MusicArtistSelection,
  MusicProfileAnalysis,
  MusicTrackSelection,
  Player,
  WizardDraft,
} from '../../shared/types';
import { AppDataPaths } from '../main/paths';
import {
  loadEncryptedSecret,
  redactSecrets,
  resolveSafePath,
  saveEncryptedSecret,
  validateImageUpload,
} from '../main/security';
import { RpgDatabase } from '../services/database';
import {
  AVAILABLE_AI_MODELS,
  DEFAULT_AI_MODELS,
  GeminiService,
  buildDeterministicMusicPreview,
} from '../services/geminiService';
import { MusicBrainzProvider } from '../services/musicCatalog';
import { exportCharacterToPdf } from '../services/pdfExport';
import { RpgRepository } from '../services/repositories';
import { isTrustedRendererUrl } from '../main/trustedRenderer';
import {
  calculateBaseAc,
  calculateMaxHp,
  getAbilityModifier,
  getProficiencyBonus,
  validateMusicalTalentBalance,
} from '../services/rulesEngine';

const ipcMain = {
  handle(channel: string, listener: (event: IpcMainInvokeEvent, ...args: any[]) => unknown): void {
    electronIpcMain.handle(channel, (event, ...args) => {
      const rendererFile = path.join(app.getAppPath(), 'dist/index.html');
      if (!event.senderFrame || !isTrustedRendererUrl(event.senderFrame.url, rendererFile, process.env.VITE_DEV_SERVER_URL)) {
        throw new Error('Origem IPC não autorizada.');
      }
      return listener(event, ...args);
    });
  },
};

export interface ServiceContext {
  db: RpgDatabase;
  repo: RpgRepository;
  paths: AppDataPaths;
  musicProvider: MusicBrainzProvider;
  gemini: GeminiService;
}

const AIProviderSchema = z.enum(['google', 'claude', 'groq']);

function getSecretFile(paths: AppDataPaths, provider: AIProvider = 'google'): string {
  return path.join(paths.settingsDir, provider === 'google' ? 'gemini-key.json' : `ai-${provider}-key.json`);
}

function getActiveProvider(repo: RpgRepository): AIProvider {
  const parsed = AIProviderSchema.safeParse(repo.getSetting('aiProvider', 'google'));
  return parsed.success ? parsed.data : 'google';
}

function getActiveModel(repo: RpgRepository, provider = getActiveProvider(repo)): string {
  const legacyModel = provider === 'google' ? repo.getSetting('geminiModel', DEFAULT_AI_MODELS.google) : '';
  return repo.getSetting(`aiModel:${provider}`, legacyModel || DEFAULT_AI_MODELS[provider]);
}

function getProviderApiKey(paths: AppDataPaths, provider: AIProvider): string {
  return loadEncryptedSecret(getSecretFile(paths, provider)) ?? '';
}

function readImageAsDataUrl(filePath: string | null): string | null {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const ext = path.extname(filePath).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
  } catch {
    return null;
  }
}

export function registerIpcHandlers(ctx: ServiceContext): void {
  const { db, repo, paths, musicProvider, gemini } = ctx;

  // ==================== CAMPAIGNS ====================
  ipcMain.handle('campaigns:list', () => repo.listCampaigns());
  ipcMain.handle('campaigns:get', (_, id: string) => repo.getCampaign(z.string().min(1).parse(id)));
  ipcMain.handle('campaigns:save', (_, input: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
    repo.saveCampaign(input)
  );
  ipcMain.handle('campaigns:delete', (_, id: string) => repo.deleteCampaign(z.string().min(1).parse(id)));

  ipcMain.handle('campaigns:uploadCover', async (_, campaignId: string) => {
    const res = await dialog.showOpenDialog({
      title: 'Selecionar Capa da Campanha',
      filters: [{ name: 'Imagens', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const sourcePath = res.filePaths[0];
    const buffer = fs.readFileSync(sourcePath);
    const ext = validateImageUpload(sourcePath, buffer);
    const destName = `campaign-${path.basename(campaignId)}-${Date.now()}${ext}`;
    const destPath = resolveSafePath(paths.campaignsDir, destName);
    fs.writeFileSync(destPath, buffer);
    return destPath;
  });

  // Lore & Rules
  ipcMain.handle('lore:list', (_, campaignId: string) => repo.listLore(campaignId));
  ipcMain.handle('lore:save', (_, input: Omit<CampaignLoreEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
    repo.saveLore(input)
  );
  ipcMain.handle('lore:delete', (_, id: string) => repo.deleteLore(id));

  ipcMain.handle('rules:list', (_, campaignId: string) => repo.listRules(campaignId));
  ipcMain.handle('rules:save', (_, input: Omit<CampaignRule, 'id' | 'createdAt'> & { id?: string }) =>
    repo.saveRule(input)
  );
  ipcMain.handle('rules:delete', (_, id: string) => repo.deleteRule(id));

  // Players & Relationships
  ipcMain.handle('players:list', (_, campaignId?: string) => repo.listPlayers(campaignId));
  ipcMain.handle('players:save', (_, input: Omit<Player, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
    repo.savePlayer(input)
  );
  ipcMain.handle('players:delete', (_, id: string) => repo.deletePlayer(id));

  ipcMain.handle('relationships:list', (_, campaignId: string) => repo.listRelationships(campaignId));
  ipcMain.handle('relationships:save', (_, input: Omit<CharacterRelationship, 'id' | 'createdAt'> & { id?: string }) =>
    repo.saveRelationship(input)
  );
  ipcMain.handle('relationships:delete', (_, id: string) => repo.deleteRelationship(id));

  // ==================== CHARACTERS ====================
  ipcMain.handle('characters:list', (_, campaignId?: string | null) => repo.listCharacters(campaignId));
  ipcMain.handle('characters:get', (_, id: string) => repo.getCharacter(id));
  ipcMain.handle(
    'characters:save',
    (
      _,
      payload: {
        character: Omit<Character, 'createdAt' | 'updatedAt'> & { id?: string };
        versionMeta?: {
          sectionModified: string;
          changeType: 'initial_generation' | 'manual_edit' | 'ai_edit' | 'restore' | 'talent_update';
          description: string;
          origin: 'manual' | 'ai' | 'system';
        };
      }
    ) => {
      // Recalculate deterministic derived fields before saving
      const c = payload.character;
      const profBonus = getProficiencyBonus(c.level);
      const dexMod = getAbilityModifier(c.abilities.dex);
      const validatedTalents = c.talents.map((t) => validateMusicalTalentBalance(t, c.level).talent);
      return repo.saveCharacter(
        {
          ...c,
          proficiencyBonus: profBonus,
          initiativeBonus: c.initiativeBonus ?? dexMod,
          talents: validatedTalents,
        },
        payload.versionMeta
      );
    }
  );
  ipcMain.handle('characters:duplicate', (_, id: string) => repo.duplicateCharacter(id));
  ipcMain.handle('characters:delete', (_, id: string) => repo.deleteCharacter(id));
  ipcMain.handle('characters:versions', (_, characterId: string) => repo.listCharacterVersions(characterId));
  ipcMain.handle('characters:restoreVersion', (_, versionId: string) => repo.restoreCharacterVersion(versionId));

  // Portraits (independent from AI)
  ipcMain.handle('characters:pickPortrait', async (_, characterId: string) => {
    const res = await dialog.showOpenDialog({
      title: 'Selecionar Retrato do Personagem',
      filters: [{ name: 'Imagens', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const sourcePath = res.filePaths[0];
    const buffer = fs.readFileSync(sourcePath);
    const ext = validateImageUpload(sourcePath, buffer);
    const destName = `portrait-${path.basename(characterId || 'char')}-${Date.now()}${ext}`;
    const destPath = resolveSafePath(paths.portraitsDir, destName);
    fs.writeFileSync(destPath, buffer);
    return destPath;
  });

  ipcMain.handle('characters:savePortraitBuffer', (_, payload: { characterId: string; fileName: string; base64: string }) => {
    const buffer = Buffer.from(payload.base64, 'base64');
    const ext = validateImageUpload(payload.fileName, buffer);
    const destName = `portrait-${path.basename(payload.characterId || 'char')}-${Date.now()}${ext}`;
    const destPath = resolveSafePath(paths.portraitsDir, destName);
    fs.writeFileSync(destPath, buffer);
    return destPath;
  });

  ipcMain.handle('media:readDataUrl', (_, filePath: string | null) => {
    if (!filePath) return null;
    const resolved = path.resolve(filePath);
    const allowedRoots = [path.resolve(paths.portraitsDir), path.resolve(paths.campaignsDir)];
    if (!allowedRoots.some((root) => resolved.startsWith(root + path.sep))) {
      return null;
    }
    return readImageAsDataUrl(resolved);
  });

  // Wizard Drafts
  ipcMain.handle('wizard:getDraft', () => repo.getWizardDraft('active'));
  ipcMain.handle('wizard:saveDraft', (_, draft: WizardDraft) => repo.saveWizardDraft(draft));
  ipcMain.handle('wizard:clearDraft', () => repo.deleteWizardDraft('active'));

  // ==================== MUSIC CATALOG ====================
  ipcMain.handle('music:providerInfo', () => musicProvider.getInfo());
  ipcMain.handle('music:searchArtists', (_, query: string) => musicProvider.searchArtists(query));
  ipcMain.handle('music:searchTracks', (_, query: string) => musicProvider.searchTracks(query));
  ipcMain.handle('music:testConnection', () => musicProvider.testConnection());
  ipcMain.handle(
    'music:previewProfile',
    (_, payload: { artists: MusicArtistSelection[]; tracks: MusicTrackSelection[] }) =>
      buildDeterministicMusicPreview(payload.artists, payload.tracks)
  );

  // ==================== AI PROVIDERS ====================
  ipcMain.handle('ai:models', (_, input?: AIProvider) => {
    const provider = AIProviderSchema.parse(input ?? getActiveProvider(repo));
    return AVAILABLE_AI_MODELS[provider];
  });

  ipcMain.handle(
    'ai:testConnection',
    async (_, payload?: { provider?: AIProvider; apiKey?: string; model?: string }) => {
      const provider = AIProviderSchema.parse(payload?.provider ?? getActiveProvider(repo));
      const key = payload?.apiKey?.trim() || getProviderApiKey(paths, provider);
      const model = payload?.model || getActiveModel(repo, provider);
      if (!AVAILABLE_AI_MODELS[provider].some((option) => option.id === model)) {
        throw new Error('O modelo selecionado não está disponível para esse provedor.');
      }
      return gemini.testConnection(provider, key, model);
    }
  );

  ipcMain.handle('ai:generateCharacter', async (event, draft: WizardDraft) => {
    try {
      const reportProgress = (stage: 'analysis' | 'talents' | 'saving', message: string) => {
        event.sender.send('ai:generateCharacter:progress', { stage, message });
      };
      const reportRetry = (stage: 'analysis' | 'talents') => (attempt: number) => {
        reportProgress(stage, `O provedor de IA está com alta demanda; tentando novamente (${attempt}/2)…`);
      };
      const provider = getActiveProvider(repo);
      const apiKey = getProviderApiKey(paths, provider);
      if (!apiKey) {
        throw new Error(`Chave ${provider} não configurada. Acesse Configurações para adicioná-la.`);
      }
      const model = getActiveModel(repo, provider);
      const campaign = draft.campaignId ? repo.getCampaign(draft.campaignId) : null;
      const lore = draft.campaignId ? repo.listLore(draft.campaignId) : [];
      const rules = draft.campaignId ? repo.listRules(draft.campaignId) : [];
      const existingCharacters = draft.campaignId
        ? repo.listCharacters(draft.campaignId).map((c) => ({
            id: c.id,
            name: c.name,
            raceOrSpecies: c.raceOrSpecies,
            characterClass: c.characterClass,
          }))
        : [];

      reportProgress('analysis', 'Analisando identidade musical e criando a ficha narrativa em paralelo…');
      const deterministicMusicPreview = buildDeterministicMusicPreview(draft.artists, draft.tracks);
      const [musicProfile, generated] = await Promise.all([
        gemini.analyzeMusicalProfile(provider, apiKey, model, draft.artists, draft.tracks, reportRetry('analysis')),
        gemini.generateCharacterSheet({
          provider,
          apiKey,
          model,
          draft,
          musicProfile: deterministicMusicPreview,
          campaign,
          lore,
          rules,
          existingCharacters,
        }, reportRetry('analysis')),
      ]);

      const charId = crypto.randomUUID();
      const { maxHp, hitDice } = calculateMaxHp(generated.characterClass, draft.level, draft.abilities.con);
      const ac = calculateBaseAc(generated.characterClass, draft.abilities);
      const profBonus = getProficiencyBonus(draft.level);
      const dexMod = getAbilityModifier(draft.abilities.dex);

      let talents: Awaited<ReturnType<GeminiService['generateMusicalTalents']>> = [];
      if (campaign?.talentPolicy !== 'disabled') {
        reportProgress('talents', 'Criando e validando talentos musicais homebrew…');
        talents = await gemini.generateMusicalTalents({
          provider,
          apiKey,
          model,
          characterId: charId,
          characterName: generated.name,
          characterClass: generated.characterClass,
          level: draft.level,
          edition: draft.edition,
          artists: draft.artists,
          tracks: draft.tracks,
          musicProfile,
        }, reportRetry('talents'));
      }

      reportProgress('saving', 'Salvando a ficha e sua primeira versão no banco local…');
      const saved = repo.saveCharacter(
        {
          id: charId,
          campaignId: draft.campaignId,
          playerId: draft.playerId,
          name: generated.name,
          edition: draft.edition,
          level: draft.level,
          raceOrSpecies: generated.raceOrSpecies,
          characterClass: generated.characterClass,
          subclass: generated.subclass,
          background: generated.background,
          alignment: generated.alignment,
          portraitPath: null,
          abilityMethod: draft.abilityMethod,
          abilities: draft.abilities,
          maxHp,
          currentHp: maxHp,
          armorClass: ac,
          initiativeBonus: dexMod,
          speed: '9m (30 ft)',
          hitDice,
          proficiencyBonus: profBonus,
          savingThrows: [],
          skills: generated.skills as Character['skills'],
          languages: generated.languages,
          proficiencies: generated.proficiencies,
          equipment: generated.equipment,
          attacks: generated.attacks,
          spells: generated.spells,
          features: generated.features,
          personalityTraits: generated.personalityTraits,
          ideals: generated.ideals,
          bonds: generated.bonds,
          flaws: generated.flaws,
          appearance: generated.appearance,
          behaviors: generated.behaviors,
          origin: generated.origin,
          backstory:
            draft.knowledgeLevel === 'complete_story' && draft.fullStoryProvided.trim()
              ? draft.fullStoryProvided.trim()
              : generated.backstory,
          importantEvents: generated.importantEvents,
          secrets: generated.secrets,
          goals: generated.goals,
          motivations: generated.motivations,
          narrativeTone: draft.narrativeTone,
          contentRestrictions: draft.contentRestrictions,
          artists: draft.artists,
          tracks: draft.tracks,
          musicProfile,
          musicInterpretation: generated.musicInterpretation,
          talents,
        },
        {
          sectionModified: 'Criação completa',
          changeType: 'initial_generation',
          description: 'Geração inicial com identidade musical e validação determinística',
          origin: 'ai',
        }
      );

      repo.deleteWizardDraft('active');
      return saved;
    } catch (err) {
      throw new Error(redactSecrets(err instanceof Error ? err.message : 'Erro na geração com Gemini.'));
    }
  });

  ipcMain.handle(
    'ai:smartEdit',
    async (
      _,
      payload: {
        characterId: string;
        section: 'backstory' | 'personality' | 'goals' | 'origin' | 'musicInterpretation';
        instruction: string;
      }
    ) => {
      const provider = getActiveProvider(repo);
      const apiKey = getProviderApiKey(paths, provider);
      if (!apiKey) throw new Error(`Chave ${provider} não configurada.`);
      const char = repo.getCharacter(payload.characterId);
      if (!char) throw new Error('Personagem não encontrado.');
      const campaign = char.campaignId ? repo.getCampaign(char.campaignId) : null;
      const lore = char.campaignId ? repo.listLore(char.campaignId) : [];
      const loreSummary = campaign
        ? `${campaign.name} (${campaign.worldName}): ${campaign.mainStory}\n${lore.map((l) => `- ${l.title}: ${l.content}`).join('\n')}`
        : undefined;

      return gemini.smartEditSection({
        provider,
        apiKey,
        model: getActiveModel(repo, provider),
        character: char,
        section: payload.section,
        instruction: payload.instruction,
        campaignLoreSummary: loreSummary,
      });
    }
  );

  ipcMain.handle('ai:analyzeConsistency', async (_, campaignId: string) => {
    const provider = getActiveProvider(repo);
    const apiKey = getProviderApiKey(paths, provider);
    if (!apiKey) throw new Error(`Chave ${provider} não configurada.`);
    const campaign = repo.getCampaign(campaignId);
    if (!campaign) throw new Error('Campanha não encontrada.');
    const lore = repo.listLore(campaignId);
    const characters = repo.listCharacters(campaignId);
    return gemini.analyzeLoreConsistency({
      provider,
      apiKey,
      model: getActiveModel(repo, provider),
      campaign,
      lore,
      characters,
    });
  });

  // ==================== EXPORT, BACKUP & SETTINGS ====================
  ipcMain.handle('export:characterPdf', async (_, characterId: string) => {
    const char = repo.getCharacter(characterId);
    if (!char) throw new Error('Personagem não encontrado.');
    const safeName = char.name.replace(/[^a-zA-Z0-9À-ÿ_-]+/g, '_');
    const res = await dialog.showSaveDialog({
      title: 'Exportar Ficha em PDF',
      defaultPath: path.join(paths.exportsDir, `${safeName}-ficha.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (res.canceled || !res.filePath) return null;
    await exportCharacterToPdf(char, res.filePath);
    return res.filePath;
  });

  ipcMain.handle('export:characterJson', async (_, characterId: string) => {
    const char = repo.getCharacter(characterId);
    if (!char) throw new Error('Personagem não encontrado.');
    const safeName = char.name.replace(/[^a-zA-Z0-9À-ÿ_-]+/g, '_');
    const res = await dialog.showSaveDialog({
      title: 'Exportar Backup JSON do Personagem',
      defaultPath: path.join(paths.exportsDir, `${safeName}-backup.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return null;
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      type: 'rpg-music-forge-character',
      character: char,
    };
    fs.writeFileSync(res.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return res.filePath;
  });

  ipcMain.handle('export:campaignJson', async (_, payload: { campaignId: string; includeImages: boolean }) => {
    const campaign = repo.getCampaign(payload.campaignId);
    if (!campaign) throw new Error('Campanha não encontrada.');
    const lore = repo.listLore(payload.campaignId);
    const rules = repo.listRules(payload.campaignId);
    const players = repo.listPlayers(payload.campaignId);
    const characters = repo.listCharacters(payload.campaignId);
    const relationships = repo.listRelationships(payload.campaignId);

    const safeName = campaign.name.replace(/[^a-zA-Z0-9À-ÿ_-]+/g, '_');
    const res = await dialog.showSaveDialog({
      title: 'Exportar Campanha Completa (JSON)',
      defaultPath: path.join(paths.exportsDir, `${safeName}-campanha.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return null;

    const data = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      type: 'rpg-music-forge-campaign',
      campaign: {
        ...campaign,
        coverImageBase64: payload.includeImages ? readImageAsDataUrl(campaign.coverImagePath) : null,
      },
      lore,
      rules,
      players,
      relationships,
      characters: characters.map((c) => ({
        ...c,
        portraitBase64: payload.includeImages ? readImageAsDataUrl(c.portraitPath) : null,
      })),
    };
    fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf8');
    return res.filePath;
  });

  ipcMain.handle('import:characterJson', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Importar Backup JSON de Personagem',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8')) as {
      type?: string;
      character?: Character;
    };
    if (raw.type !== 'rpg-music-forge-character' || !raw.character?.name) {
      throw new Error('Arquivo JSON inválido ou incompatível com RPG Music Forge.');
    }
    const imported = {
      ...raw.character,
      id: crypto.randomUUID(),
      name: `${raw.character.name} (Importado)`,
      portraitPath: null,
      campaignId: null,
      playerId: null,
    };
    return repo.saveCharacter(imported, {
      sectionModified: 'Importação JSON',
      changeType: 'initial_generation',
      description: 'Importado de backup JSON',
      origin: 'manual',
    });
  });

  ipcMain.handle('import:campaignJson', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Importar Backup JSON de Campanha',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return null;

    const raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8')) as {
      type?: string;
      campaign?: Campaign & { coverImageBase64?: string | null };
      lore?: CampaignLoreEntry[];
      rules?: CampaignRule[];
      players?: Player[];
      characters?: Array<Character & { portraitBase64?: string | null }>;
      relationships?: CharacterRelationship[];
    };
    if (raw.type !== 'rpg-music-forge-campaign' || !raw.campaign?.name) {
      throw new Error('Arquivo JSON inválido ou incompatível com RPG Music Forge.');
    }

    const writeImportedImage = (dataUrl: unknown, kind: 'campaign' | 'portrait'): string | null => {
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
      const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
      if (!match) return null;
      const mime = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
      const fileName = `${kind}-${crypto.randomUUID()}${ext}`;
      const baseDir = kind === 'campaign' ? paths.campaignsDir : paths.portraitsDir;
      const destPath = resolveSafePath(baseDir, fileName);
      validateImageUpload(fileName, buffer);
      fs.writeFileSync(destPath, buffer);
      return destPath;
    };

    const campaignId = crypto.randomUUID();
    const campaign = raw.campaign;
    const importedCampaign = repo.saveCampaign({
      id: campaignId,
      name: `${campaign.name} (Importada)`,
      description: campaign.description || '',
      worldName: campaign.worldName || '',
      setting: campaign.setting || '',
      narrativeGenre: campaign.narrativeGenre || '',
      tone: campaign.tone || '',
      mainStory: campaign.mainStory || '',
      specialRules: campaign.specialRules || '',
      dmNotes: campaign.dmNotes || '',
      coverImagePath: writeImportedImage(campaign.coverImageBase64, 'campaign'),
      talentPolicy: campaign.talentPolicy || 'optional',
    });

    for (const lore of raw.lore || []) {
      repo.saveLore({
        id: crypto.randomUUID(),
        campaignId,
        category: lore.category,
        title: lore.title,
        content: lore.content || '',
        tags: Array.isArray(lore.tags) ? lore.tags : [],
      });
    }

    for (const rule of raw.rules || []) {
      repo.saveRule({
        id: crypto.randomUUID(),
        campaignId,
        title: rule.title,
        description: rule.description || '',
        editionScope: rule.editionScope || 'both',
        isActive: rule.isActive !== false,
      });
    }

    const playerIdMap = new Map<string, string>();
    for (const player of raw.players || []) {
      const newId = crypto.randomUUID();
      if (player.id) playerIdMap.set(player.id, newId);
      repo.savePlayer({
        id: newId,
        campaignId,
        name: player.name,
        nickname: player.nickname || '',
        notes: player.notes || '',
      });
    }

    const characterIdMap = new Map<string, string>();
    for (const character of raw.characters || []) {
      const newId = crypto.randomUUID();
      if (character.id) characterIdMap.set(character.id, newId);
      const remappedPlayerId = character.playerId ? playerIdMap.get(character.playerId) || null : null;
      const importedPortrait = writeImportedImage(character.portraitBase64, 'portrait');
      repo.saveCharacter({
        ...character,
        id: newId,
        campaignId,
        playerId: remappedPlayerId,
        portraitPath: importedPortrait,
        talents: Array.isArray(character.talents)
          ? character.talents.map((talent) => ({
              ...talent,
              id: crypto.randomUUID(),
              characterId: newId,
              isHomebrew: true,
            }))
          : [],
      }, {
        sectionModified: 'Importação JSON',
        changeType: 'initial_generation',
        description: `Campanha importada com personagem "${character.name}"`,
        origin: 'manual',
      });
    }

    for (const relationship of raw.relationships || []) {
      const sourceCharacterId = characterIdMap.get(relationship.sourceCharacterId);
      const targetCharacterId = characterIdMap.get(relationship.targetCharacterId);
      if (!sourceCharacterId || !targetCharacterId) continue;
      repo.saveRelationship({
        id: crypto.randomUUID(),
        campaignId,
        sourceCharacterId,
        targetCharacterId,
        relationshipType: relationship.relationshipType,
        customLabel: relationship.customLabel || '',
        description: relationship.description || '',
      });
    }

    return importedCampaign;
  });

  ipcMain.handle('backup:create', () => db.createBackup('manual'));
  ipcMain.handle('backup:restore', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Restaurar Banco de Dados SQLite',
      defaultPath: paths.backupsDir,
      filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return false;
    await db.restoreFromBackup(res.filePaths[0]);
    return true;
  });

  ipcMain.handle('settings:get', (): AppSettings => {
    return {
      aiProvider: getActiveProvider(repo),
      aiModels: {
        google: getActiveModel(repo, 'google'),
        claude: getActiveModel(repo, 'claude'),
        groq: getActiveModel(repo, 'groq'),
      },
      configuredProviders: {
        google: Boolean(getProviderApiKey(paths, 'google')),
        claude: Boolean(getProviderApiKey(paths, 'claude')),
        groq: Boolean(getProviderApiKey(paths, 'groq')),
      },
      musicProvider: 'musicbrainz',
      theme: (repo.getSetting('theme', 'dark_grimoire') as AppSettings['theme']) || 'dark_grimoire',
      dataDir: paths.root,
      appVersion: app.getVersion(),
    };
  });

  ipcMain.handle('settings:save', (_, input: unknown) => {
    const payload = z
      .object({
        aiProvider: AIProviderSchema.optional(),
        aiModel: z.string().optional(),
        apiKey: z.string().optional(),
        theme: z.enum(['dark_grimoire', 'obsidian_parchment']).optional(),
      })
      .strict()
      .parse(input);
    const provider = payload.aiProvider ?? getActiveProvider(repo);
    if (payload.aiModel) {
      if (!AVAILABLE_AI_MODELS[provider].some((option) => option.id === payload.aiModel)) {
        throw new Error('O modelo selecionado não está disponível para esse provedor.');
      }
    }
    if (payload.apiKey !== undefined) saveEncryptedSecret(getSecretFile(paths, provider), payload.apiKey);
    if (payload.aiProvider) repo.setSetting('aiProvider', provider);
    if (payload.aiModel) {
      repo.setSetting(`aiModel:${provider}`, payload.aiModel);
      if (provider === 'google') repo.setSetting('geminiModel', payload.aiModel);
    }
    if (payload.theme) repo.setSetting('theme', payload.theme);
    return true;
  });

  ipcMain.handle('settings:openDataDir', () => {
    shell.openPath(paths.root);
    return true;
  });

  ipcMain.handle('diagnostics:run', () => {
    const integrity = db.get<{ integrity_check: string }>('PRAGMA integrity_check')?.integrity_check ?? 'unknown';
    const schemaVersion = db.get<{ version: number | null }>(
      'SELECT MAX(version) AS version FROM schema_migrations'
    )?.version ?? 0;
    let dataDirectoryWritable = false;
    try {
      fs.accessSync(paths.root, fs.constants.R_OK | fs.constants.W_OK);
      dataDirectoryWritable = true;
    } catch {
      dataDirectoryWritable = false;
    }
    return {
      databaseIntegrity: integrity,
      schemaVersion,
      protectedStorageAvailable: safeStorage.isEncryptionAvailable(),
      dataDirectoryWritable,
    };
  });
}
