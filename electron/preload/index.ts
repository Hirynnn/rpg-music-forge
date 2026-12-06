import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  AIProvider,
  Campaign,
  CampaignLoreEntry,
  CampaignRule,
  CharacterGenerationProgress,
  Character,
  CharacterRelationship,
  MusicArtistSelection,
  MusicTrackSelection,
  Player,
  WizardDraft,
} from '../../shared/types';

export const rpgApi = {
  campaigns: {
    list: () => ipcRenderer.invoke('campaigns:list'),
    get: (id: string) => ipcRenderer.invoke('campaigns:get', id),
    save: (input: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
      ipcRenderer.invoke('campaigns:save', input),
    delete: (id: string) => ipcRenderer.invoke('campaigns:delete', id),
    uploadCover: (campaignId: string) => ipcRenderer.invoke('campaigns:uploadCover', campaignId),
  },
  lore: {
    list: (campaignId: string) => ipcRenderer.invoke('lore:list', campaignId),
    save: (input: Omit<CampaignLoreEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
      ipcRenderer.invoke('lore:save', input),
    delete: (id: string) => ipcRenderer.invoke('lore:delete', id),
  },
  rules: {
    list: (campaignId: string) => ipcRenderer.invoke('rules:list', campaignId),
    save: (input: Omit<CampaignRule, 'id' | 'createdAt'> & { id?: string }) =>
      ipcRenderer.invoke('rules:save', input),
    delete: (id: string) => ipcRenderer.invoke('rules:delete', id),
  },
  players: {
    list: (campaignId?: string) => ipcRenderer.invoke('players:list', campaignId),
    save: (input: Omit<Player, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
      ipcRenderer.invoke('players:save', input),
    delete: (id: string) => ipcRenderer.invoke('players:delete', id),
  },
  relationships: {
    list: (campaignId: string) => ipcRenderer.invoke('relationships:list', campaignId),
    save: (input: Omit<CharacterRelationship, 'id' | 'createdAt'> & { id?: string }) =>
      ipcRenderer.invoke('relationships:save', input),
    delete: (id: string) => ipcRenderer.invoke('relationships:delete', id),
  },
  characters: {
    list: (campaignId?: string | null) => ipcRenderer.invoke('characters:list', campaignId),
    get: (id: string) => ipcRenderer.invoke('characters:get', id),
    save: (
      character: Omit<Character, 'createdAt' | 'updatedAt'> & { id?: string },
      versionMeta?: {
        sectionModified: string;
        changeType: 'initial_generation' | 'manual_edit' | 'ai_edit' | 'restore' | 'talent_update';
        description: string;
        origin: 'manual' | 'ai' | 'system';
      }
    ) => ipcRenderer.invoke('characters:save', { character, versionMeta }),
    duplicate: (id: string) => ipcRenderer.invoke('characters:duplicate', id),
    delete: (id: string) => ipcRenderer.invoke('characters:delete', id),
    versions: (characterId: string) => ipcRenderer.invoke('characters:versions', characterId),
    restoreVersion: (versionId: string) => ipcRenderer.invoke('characters:restoreVersion', versionId),
    pickPortrait: (characterId: string) => ipcRenderer.invoke('characters:pickPortrait', characterId),
    savePortraitBuffer: (characterId: string, fileName: string, base64: string) =>
      ipcRenderer.invoke('characters:savePortraitBuffer', { characterId, fileName, base64 }),
  },
  media: {
    readDataUrl: (filePath: string | null) => ipcRenderer.invoke('media:readDataUrl', filePath),
  },
  wizard: {
    getDraft: () => ipcRenderer.invoke('wizard:getDraft'),
    saveDraft: (draft: WizardDraft) => ipcRenderer.invoke('wizard:saveDraft', draft),
    clearDraft: () => ipcRenderer.invoke('wizard:clearDraft'),
  },
  music: {
    providerInfo: () => ipcRenderer.invoke('music:providerInfo'),
    searchArtists: (query: string) => ipcRenderer.invoke('music:searchArtists', query),
    searchTracks: (query: string) => ipcRenderer.invoke('music:searchTracks', query),
    testConnection: () => ipcRenderer.invoke('music:testConnection'),
    previewProfile: (artists: MusicArtistSelection[], tracks: MusicTrackSelection[]) =>
      ipcRenderer.invoke('music:previewProfile', { artists, tracks }),
  },
  ai: {
    models: (provider?: AIProvider) => ipcRenderer.invoke('ai:models', provider),
    testConnection: (payload?: { provider?: AIProvider; apiKey?: string; model?: string }) =>
      ipcRenderer.invoke('ai:testConnection', payload),
    generateCharacter: (draft: WizardDraft) => ipcRenderer.invoke('ai:generateCharacter', draft),
    onGenerationProgress: (callback: (progress: CharacterGenerationProgress) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, progress: CharacterGenerationProgress) => callback(progress);
      ipcRenderer.on('ai:generateCharacter:progress', listener);
      return () => ipcRenderer.removeListener('ai:generateCharacter:progress', listener);
    },
    smartEdit: (payload: {
      characterId: string;
      section: 'backstory' | 'personality' | 'goals' | 'origin' | 'musicInterpretation';
      instruction: string;
    }) => ipcRenderer.invoke('ai:smartEdit', payload),
    analyzeConsistency: (campaignId: string) => ipcRenderer.invoke('ai:analyzeConsistency', campaignId),
  },
  export: {
    characterPdf: (characterId: string) => ipcRenderer.invoke('export:characterPdf', characterId),
    characterJson: (characterId: string) => ipcRenderer.invoke('export:characterJson', characterId),
    campaignJson: (campaignId: string, includeImages: boolean) =>
      ipcRenderer.invoke('export:campaignJson', { campaignId, includeImages }),
    importCharacterJson: () => ipcRenderer.invoke('import:characterJson'),
    importCampaignJson: () => ipcRenderer.invoke('import:campaignJson'),
  },
  backup: {
    create: () => ipcRenderer.invoke('backup:create'),
    restore: () => ipcRenderer.invoke('backup:restore'),
  },
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
    save: (payload: {
      aiProvider?: AIProvider;
      aiModel?: string;
      apiKey?: string;
      theme?: AppSettings['theme'];
    }) =>
      ipcRenderer.invoke('settings:save', payload),
    openDataDir: () => ipcRenderer.invoke('settings:openDataDir'),
  },
  diagnostics: {
    run: () => ipcRenderer.invoke('diagnostics:run') as Promise<{
      databaseIntegrity: string;
      schemaVersion: number;
      protectedStorageAvailable: boolean;
      dataDirectoryWritable: boolean;
    }>,
  },
};

contextBridge.exposeInMainWorld('rpgApi', rpgApi);

export type RpgApi = typeof rpgApi;
