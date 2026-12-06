import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Campaign, Character } from '../../shared/types';
import { RpgDatabase } from './database';
import { RpgRepository } from './repositories';

const roots: string[] = [];
function temporaryRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rpg-music-forge-'));
  roots.push(root);
  return root;
}
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true }); });

function campaignInput(): Omit<Campaign, 'id' | 'createdAt' | 'updatedAt' | 'characterCount'> {
  return {
    name: 'Cinzas de Valdris', description: 'A campanha de teste', worldName: 'Valdris', setting: 'Fantasia',
    narrativeGenre: 'Aventura', tone: 'Heroico', mainStory: 'Uma coroa perdida', specialRules: '', dmNotes: '',
    coverImagePath: null, talentPolicy: 'optional',
  };
}

function characterFixture(): Character {
  return {
    id: 'independent-character', campaignId: null, playerId: null, name: 'Aveline', edition: '2024', level: 1,
    raceOrSpecies: 'Humana', characterClass: 'Maga', subclass: '', background: 'Sábia', alignment: 'Neutra',
    portraitPath: null, abilityMethod: 'standard_array',
    abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    maxHp: 7, currentHp: 7, armorClass: 12, initiativeBonus: 2, speed: '9 m', hitDice: '1d6', proficiencyBonus: 2,
    savingThrows: ['int', 'wis'], skills: ['arcana'], languages: ['Comum'], proficiencies: [], equipment: [], attacks: [],
    spells: [], features: [], personalityTraits: 'Curiosa', ideals: '', bonds: '', flaws: '', appearance: '', behaviors: '',
    origin: '', backstory: 'História original', importantEvents: [], secrets: '', goals: '', motivations: '',
    narrativeTone: '', contentRestrictions: '', artists: [], tracks: [], musicProfile: null, musicInterpretation: '', talents: [],
    createdAt: '', updatedAt: '',
  };
}

describe('local SQLite persistence and campaign repository', () => {
  it('creates and updates a campaign while keeping its identity', async () => {
    const root = temporaryRoot();
    const db = await RpgDatabase.open(path.join(root, 'db.sqlite'), path.join(root, 'backups'));
    try {
      const repo = new RpgRepository(db);
      const created = repo.saveCampaign(campaignInput());
      expect(created.id).toBeTruthy();
      expect(created.name).toBe('Cinzas de Valdris');
      const updated = repo.saveCampaign({ ...campaignInput(), id: created.id, name: 'Valdris Renascida' });
      expect(updated.id).toBe(created.id);
      expect(repo.listCampaigns()).toHaveLength(1);
      expect(repo.getCampaign(created.id)?.name).toBe('Valdris Renascida');
    } finally { db.close(); }
  });

  it('persists data across database close and reopen', async () => {
    const root = temporaryRoot();
    const dbFile = path.join(root, 'db.sqlite');
    const backups = path.join(root, 'backups');
    const first = await RpgDatabase.open(dbFile, backups);
    const created = new RpgRepository(first).saveCampaign(campaignInput());
    first.close();
    const reopened = await RpgDatabase.open(dbFile, backups);
    try {
      expect(new RpgRepository(reopened).getCampaign(created.id)?.name).toBe(created.name);
    } finally { reopened.close(); }
  });

  it('creates a valid SQLite backup and rejects an invalid backup on restore', async () => {
    const root = temporaryRoot();
    const db = await RpgDatabase.open(path.join(root, 'db.sqlite'), path.join(root, 'backups'));
    try {
      new RpgRepository(db).saveCampaign(campaignInput());
      const backupFile = db.createBackup();
      expect(fs.existsSync(backupFile)).toBe(true);
      const invalidFile = path.join(root, 'bad.sqlite');
      fs.writeFileSync(invalidFile, 'not sqlite');
      await expect(db.restoreFromBackup(invalidFile)).rejects.toThrow(/SQLite/);
    } finally { db.close(); }
  });

  it('deletes a campaign and cascades lore and rules', async () => {
    const root = temporaryRoot();
    const db = await RpgDatabase.open(':memory:', path.join(root, 'backups'));
    try {
      const repo = new RpgRepository(db);
      const campaign = repo.saveCampaign(campaignInput());
      repo.saveLore({ campaignId: campaign.id, category: 'region', title: 'Bosque', content: 'Antigo', tags: [] });
      repo.saveRule({ campaignId: campaign.id, title: 'Regra', description: 'Teste', editionScope: 'both', isActive: true });
      expect(repo.listLore(campaign.id)).toHaveLength(1);
      expect(repo.listRules(campaign.id)).toHaveLength(1);
      repo.deleteCampaign(campaign.id);
      expect(repo.listLore(campaign.id)).toHaveLength(0);
      expect(repo.listRules(campaign.id)).toHaveLength(0);
    } finally { db.close(); }
  });

  it('saves independent characters and versions, restores an earlier snapshot, and duplicates', async () => {
    const root = temporaryRoot();
    const db = await RpgDatabase.open(':memory:', path.join(root, 'backups'));
    try {
      const repo = new RpgRepository(db);
      const original = repo.saveCharacter(characterFixture(), {
        sectionModified: 'Ficha completa', changeType: 'initial_generation', description: 'Criação inicial', origin: 'manual',
      });
      expect(original.campaignId).toBeNull();
      expect(original.backstory).toBe('História original');

      repo.saveCharacter({ ...original, backstory: 'Versão editada' }, {
        sectionModified: 'História', changeType: 'manual_edit', description: 'Editou história', origin: 'manual',
      });
      const versions = repo.listCharacterVersions(original.id);
      expect(versions.map((v) => v.versionNumber)).toEqual([2, 1]);
      const restored = repo.restoreCharacterVersion(versions[1].id);
      expect(restored.backstory).toBe('História original');
      expect(repo.listCharacterVersions(original.id)).toHaveLength(3);

      const copy = repo.duplicateCharacter(original.id);
      expect(copy.id).not.toBe(original.id);
      expect(copy.name).toContain('Aveline');
      expect(copy.backstory).toBe('História original');
    } finally { db.close(); }
  });

  it('persists music catalog source links with character selections', async () => {
    const db = await RpgDatabase.open(':memory:', ':memory:');
    try {
      const repo = new RpgRepository(db);
      const character = characterFixture();
      character.artists = [{
        id: 'itunes-artist-123', provider: 'itunes', externalId: '123', name: 'Example Artist',
        disambiguation: 'Catálogo Apple', country: '', genres: ['Rock'], tags: [], imageUrl: null,
        catalogUrl: 'https://music.apple.com/br/artist/example-artist/123',
      }];
      character.tracks = [{
        id: 'itunes-track-456', provider: 'itunes', externalId: '456', title: 'Example Song',
        artistName: 'Example Artist', artistExternalId: '123', albumName: 'Example Album',
        releaseExternalId: '789', coverUrl: null, genres: ['Rock'], tags: [], durationMs: 180000,
        catalogUrl: 'https://music.apple.com/br/album/example-song/456',
      }];
      repo.saveCharacter(character);
      const saved = repo.getCharacter(character.id);
      expect(saved?.artists[0]?.catalogUrl).toBe('https://music.apple.com/br/artist/example-artist/123');
      expect(saved?.tracks[0]?.catalogUrl).toBe('https://music.apple.com/br/album/example-song/456');
    } finally { db.close(); }
  });
});
