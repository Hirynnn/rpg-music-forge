import crypto from 'node:crypto';
import {
  Campaign,
  CampaignLoreEntry,
  CampaignRule,
  Character,
  CharacterRelationship,
  CharacterVersion,
  MusicArtistSelection,
  MusicProfileAnalysis,
  MusicTrackSelection,
  MusicalTalent,
  Player,
  WizardDraft,
} from '../../shared/types';
import { RpgDatabase } from './database';

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class RpgRepository {
  constructor(private db: RpgDatabase) {}

  // ==================== CAMPAIGNS ====================
  listCampaigns(): Campaign[] {
    const rows = this.db.all<Record<string, unknown>>(
      `SELECT c.*, (SELECT COUNT(*) FROM characters ch WHERE ch.campaign_id = c.id) as character_count
       FROM campaigns c ORDER BY c.updated_at DESC`
    );
    return rows.map(this.mapCampaign);
  }

  getCampaign(id: string): Campaign | null {
    const row = this.db.get<Record<string, unknown>>(
      `SELECT c.*, (SELECT COUNT(*) FROM characters ch WHERE ch.campaign_id = c.id) as character_count
       FROM campaigns c WHERE c.id = ?`,
      [id]
    );
    return row ? this.mapCampaign(row) : null;
  }

  saveCampaign(input: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Campaign {
    const now = new Date().toISOString();
    const id = input.id || crypto.randomUUID();
    const existing = this.getCampaign(id);

    if (existing) {
      this.db.run(
        `UPDATE campaigns SET
          name = ?, description = ?, world_name = ?, setting = ?,
          narrative_genre = ?, tone = ?, main_story = ?, special_rules = ?,
          dm_notes = ?, cover_image_path = ?, talent_policy = ?, updated_at = ?
         WHERE id = ?`,
        [
          input.name,
          input.description,
          input.worldName,
          input.setting,
          input.narrativeGenre,
          input.tone,
          input.mainStory,
          input.specialRules,
          input.dmNotes,
          input.coverImagePath,
          input.talentPolicy,
          now,
          id,
        ]
      );
    } else {
      this.db.run(
        `INSERT INTO campaigns (
          id, name, description, world_name, setting, narrative_genre, tone,
          main_story, special_rules, dm_notes, cover_image_path, talent_policy, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.name,
          input.description,
          input.worldName,
          input.setting,
          input.narrativeGenre,
          input.tone,
          input.mainStory,
          input.specialRules,
          input.dmNotes,
          input.coverImagePath,
          input.talentPolicy || 'optional',
          now,
          now,
        ]
      );
    }
    return this.getCampaign(id)!;
  }

  deleteCampaign(id: string): void {
    this.db.run('DELETE FROM campaigns WHERE id = ?', [id]);
  }

  private mapCampaign(row: Record<string, unknown>): Campaign {
    return {
      id: String(row.id),
      name: String(row.name),
      description: String(row.description ?? ''),
      worldName: String(row.world_name ?? ''),
      setting: String(row.setting ?? ''),
      narrativeGenre: String(row.narrative_genre ?? ''),
      tone: String(row.tone ?? ''),
      mainStory: String(row.main_story ?? ''),
      specialRules: String(row.special_rules ?? ''),
      dmNotes: String(row.dm_notes ?? ''),
      coverImagePath: row.cover_image_path ? String(row.cover_image_path) : null,
      talentPolicy: (row.talent_policy as Campaign['talentPolicy']) || 'optional',
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      characterCount: Number(row.character_count ?? 0),
    };
  }

  // ==================== LORE & RULES ====================
  listLore(campaignId: string): CampaignLoreEntry[] {
    const rows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM campaign_lore WHERE campaign_id = ? ORDER BY updated_at DESC',
      [campaignId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      category: r.category as CampaignLoreEntry['category'],
      title: String(r.title),
      content: String(r.content ?? ''),
      tags: parseJson<string[]>(r.tags_json, []),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  saveLore(input: Omit<CampaignLoreEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): CampaignLoreEntry {
    const now = new Date().toISOString();
    const id = input.id || crypto.randomUUID();
    const existing = this.db.get('SELECT id FROM campaign_lore WHERE id = ?', [id]);
    if (existing) {
      this.db.run(
        'UPDATE campaign_lore SET category = ?, title = ?, content = ?, tags_json = ?, updated_at = ? WHERE id = ?',
        [input.category, input.title, input.content, JSON.stringify(input.tags ?? []), now, id]
      );
    } else {
      this.db.run(
        'INSERT INTO campaign_lore (id, campaign_id, category, title, content, tags_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [id, input.campaignId, input.category, input.title, input.content, JSON.stringify(input.tags ?? []), now, now]
      );
    }
    const row = this.db.get<Record<string, unknown>>('SELECT * FROM campaign_lore WHERE id = ?', [id])!;
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      category: row.category as CampaignLoreEntry['category'],
      title: String(row.title),
      content: String(row.content ?? ''),
      tags: parseJson<string[]>(row.tags_json, []),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  deleteLore(id: string): void {
    this.db.run('DELETE FROM campaign_lore WHERE id = ?', [id]);
  }

  listRules(campaignId: string): CampaignRule[] {
    const rows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM campaign_rules WHERE campaign_id = ? ORDER BY created_at DESC',
      [campaignId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      title: String(r.title),
      description: String(r.description ?? ''),
      editionScope: (r.edition_scope as CampaignRule['editionScope']) || 'both',
      isActive: Boolean(r.is_active),
      createdAt: String(r.created_at),
    }));
  }

  saveRule(input: Omit<CampaignRule, 'id' | 'createdAt'> & { id?: string }): CampaignRule {
    const now = new Date().toISOString();
    const id = input.id || crypto.randomUUID();
    const existing = this.db.get('SELECT id FROM campaign_rules WHERE id = ?', [id]);
    if (existing) {
      this.db.run(
        'UPDATE campaign_rules SET title = ?, description = ?, edition_scope = ?, is_active = ? WHERE id = ?',
        [input.title, input.description, input.editionScope, input.isActive ? 1 : 0, id]
      );
    } else {
      this.db.run(
        'INSERT INTO campaign_rules (id, campaign_id, title, description, edition_scope, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, input.campaignId, input.title, input.description, input.editionScope, input.isActive ? 1 : 0, now]
      );
    }
    const row = this.db.get<Record<string, unknown>>('SELECT * FROM campaign_rules WHERE id = ?', [id])!;
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      title: String(row.title),
      description: String(row.description ?? ''),
      editionScope: (row.edition_scope as CampaignRule['editionScope']) || 'both',
      isActive: Boolean(row.is_active),
      createdAt: String(row.created_at),
    };
  }

  deleteRule(id: string): void {
    this.db.run('DELETE FROM campaign_rules WHERE id = ?', [id]);
  }

  // ==================== PLAYERS & RELATIONSHIPS ====================
  listPlayers(campaignId?: string): Player[] {
    const rows = campaignId
      ? this.db.all<Record<string, unknown>>('SELECT * FROM players WHERE campaign_id = ? ORDER BY name ASC', [campaignId])
      : this.db.all<Record<string, unknown>>('SELECT * FROM players ORDER BY name ASC');
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: r.campaign_id ? String(r.campaign_id) : null,
      name: String(r.name),
      nickname: String(r.nickname ?? ''),
      notes: String(r.notes ?? ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  savePlayer(input: Omit<Player, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Player {
    const now = new Date().toISOString();
    const id = input.id || crypto.randomUUID();
    const existing = this.db.get('SELECT id FROM players WHERE id = ?', [id]);
    if (existing) {
      this.db.run(
        'UPDATE players SET campaign_id = ?, name = ?, nickname = ?, notes = ?, updated_at = ? WHERE id = ?',
        [input.campaignId, input.name, input.nickname, input.notes, now, id]
      );
    } else {
      this.db.run(
        'INSERT INTO players (id, campaign_id, name, nickname, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, input.campaignId, input.name, input.nickname, input.notes, now, now]
      );
    }
    const row = this.db.get<Record<string, unknown>>('SELECT * FROM players WHERE id = ?', [id])!;
    return {
      id: String(row.id),
      campaignId: row.campaign_id ? String(row.campaign_id) : null,
      name: String(row.name),
      nickname: String(row.nickname ?? ''),
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  deletePlayer(id: string): void {
    this.db.run('DELETE FROM players WHERE id = ?', [id]);
  }

  listRelationships(campaignId: string): CharacterRelationship[] {
    const rows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM character_relationships WHERE campaign_id = ? ORDER BY created_at DESC',
      [campaignId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      sourceCharacterId: String(r.source_character_id),
      targetCharacterId: String(r.target_character_id),
      relationshipType: r.relationship_type as CharacterRelationship['relationshipType'],
      customLabel: String(r.custom_label ?? ''),
      description: String(r.description ?? ''),
      createdAt: String(r.created_at),
    }));
  }

  saveRelationship(input: Omit<CharacterRelationship, 'id' | 'createdAt'> & { id?: string }): CharacterRelationship {
    const now = new Date().toISOString();
    const id = input.id || crypto.randomUUID();
    this.db.run(
      `INSERT INTO character_relationships (
        id, campaign_id, source_character_id, target_character_id, relationship_type, custom_label, description, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        relationship_type = excluded.relationship_type,
        custom_label = excluded.custom_label,
        description = excluded.description`,
      [
        id,
        input.campaignId,
        input.sourceCharacterId,
        input.targetCharacterId,
        input.relationshipType,
        input.customLabel,
        input.description,
        now,
      ]
    );
    const row = this.db.get<Record<string, unknown>>('SELECT * FROM character_relationships WHERE id = ?', [id])!;
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      sourceCharacterId: String(row.source_character_id),
      targetCharacterId: String(row.target_character_id),
      relationshipType: row.relationship_type as CharacterRelationship['relationshipType'],
      customLabel: String(row.custom_label ?? ''),
      description: String(row.description ?? ''),
      createdAt: String(row.created_at),
    };
  }

  deleteRelationship(id: string): void {
    this.db.run('DELETE FROM character_relationships WHERE id = ?', [id]);
  }

  // ==================== CHARACTERS ====================
  listCharacters(campaignId?: string | null): Character[] {
    let rows: Record<string, unknown>[];
    if (campaignId === undefined) {
      rows = this.db.all<Record<string, unknown>>(
        `SELECT ch.*, c.name as campaign_name, p.name as player_name
         FROM characters ch
         LEFT JOIN campaigns c ON ch.campaign_id = c.id
         LEFT JOIN players p ON ch.player_id = p.id
         ORDER BY ch.updated_at DESC`
      );
    } else if (campaignId === null) {
      rows = this.db.all<Record<string, unknown>>(
        `SELECT ch.*, NULL as campaign_name, p.name as player_name
         FROM characters ch
         LEFT JOIN players p ON ch.player_id = p.id
         WHERE ch.campaign_id IS NULL
         ORDER BY ch.updated_at DESC`
      );
    } else {
      rows = this.db.all<Record<string, unknown>>(
        `SELECT ch.*, c.name as campaign_name, p.name as player_name
         FROM characters ch
         LEFT JOIN campaigns c ON ch.campaign_id = c.id
         LEFT JOIN players p ON ch.player_id = p.id
         WHERE ch.campaign_id = ?
         ORDER BY ch.updated_at DESC`,
        [campaignId]
      );
    }
    return rows.map((r) => this.hydrateCharacter(r));
  }

  getCharacter(id: string): Character | null {
    const row = this.db.get<Record<string, unknown>>(
      `SELECT ch.*, c.name as campaign_name, p.name as player_name
       FROM characters ch
       LEFT JOIN campaigns c ON ch.campaign_id = c.id
       LEFT JOIN players p ON ch.player_id = p.id
       WHERE ch.id = ?`,
      [id]
    );
    return row ? this.hydrateCharacter(row) : null;
  }

  private hydrateCharacter(row: Record<string, unknown>): Character {
    const id = String(row.id);
    const artistRows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM music_artists WHERE character_id = ? ORDER BY sort_order ASC',
      [id]
    );
    const trackRows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM music_tracks WHERE character_id = ? ORDER BY sort_order ASC',
      [id]
    );
    const talentRows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM musical_talents WHERE character_id = ? ORDER BY created_at ASC',
      [id]
    );

    const artists: MusicArtistSelection[] = artistRows.map((a) => ({
      id: String(a.id),
      provider: String(a.provider),
      externalId: String(a.external_id),
      name: String(a.name),
      disambiguation: String(a.disambiguation ?? ''),
      country: String(a.country ?? ''),
      genres: parseJson<string[]>(a.genres_json, []),
      tags: parseJson<string[]>(a.tags_json, []),
      imageUrl: a.image_url ? String(a.image_url) : null,
      catalogUrl: a.catalog_url ? String(a.catalog_url) : null,
    }));

    const tracks: MusicTrackSelection[] = trackRows.map((t) => ({
      id: String(t.id),
      provider: String(t.provider),
      externalId: String(t.external_id),
      title: String(t.title),
      artistName: String(t.artist_name),
      artistExternalId: String(t.artist_external_id ?? ''),
      albumName: String(t.album_name ?? ''),
      releaseExternalId: String(t.release_external_id ?? ''),
      coverUrl: t.cover_url ? String(t.cover_url) : null,
      genres: parseJson<string[]>(t.genres_json, []),
      tags: parseJson<string[]>(t.tags_json, []),
      durationMs: t.duration_ms !== null && t.duration_ms !== undefined ? Number(t.duration_ms) : null,
      catalogUrl: t.catalog_url ? String(t.catalog_url) : null,
    }));

    const talents: MusicalTalent[] = talentRows.map((tl) => ({
      id: String(tl.id),
      characterId: String(tl.character_id),
      name: String(tl.name),
      category: String(tl.category),
      description: String(tl.description ?? ''),
      musicalOrigin: String(tl.musical_origin ?? ''),
      inspirations: parseJson<string[]>(tl.inspirations_json, []),
      requirements: String(tl.requirements ?? ''),
      mechanicalEffect: String(tl.mechanical_effect ?? ''),
      duration: String(tl.duration ?? ''),
      limitations: String(tl.limitations ?? ''),
      usesFormula: String(tl.uses_formula ?? ''),
      maxUses: Number(tl.max_uses ?? 1),
      activationCondition: String(tl.activation_condition ?? ''),
      recommendedLevel: Number(tl.recommended_level ?? 1),
      balanceAssessment: String(tl.balance_assessment ?? ''),
      balanceScore: Number(tl.balance_score ?? 75),
      isHomebrew: true,
      status: (tl.status as MusicalTalent['status']) || 'pending',
      dmNotes: String(tl.dm_notes ?? ''),
      createdAt: String(tl.created_at),
      updatedAt: String(tl.updated_at),
    }));

    return {
      id,
      campaignId: row.campaign_id ? String(row.campaign_id) : null,
      playerId: row.player_id ? String(row.player_id) : null,
      name: String(row.name),
      edition: (row.edition as Character['edition']) || '2024',
      level: Number(row.level ?? 1),
      raceOrSpecies: String(row.race_or_species ?? ''),
      characterClass: String(row.character_class ?? ''),
      subclass: String(row.subclass ?? ''),
      background: String(row.background ?? ''),
      alignment: String(row.alignment ?? ''),
      portraitPath: row.portrait_path ? String(row.portrait_path) : null,
      abilityMethod: (row.ability_method as Character['abilityMethod']) || 'standard_array',
      abilities: parseJson(row.abilities_json, { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }),
      maxHp: Number(row.max_hp ?? 10),
      currentHp: Number(row.current_hp ?? 10),
      armorClass: Number(row.armor_class ?? 10),
      initiativeBonus: Number(row.initiative_bonus ?? 0),
      speed: String(row.speed ?? '9m'),
      hitDice: String(row.hit_dice ?? '1d8'),
      proficiencyBonus: Number(row.proficiency_bonus ?? 2),
      savingThrows: parseJson(row.saving_throws_json, []),
      skills: parseJson(row.skills_json, []),
      languages: parseJson(row.languages_json, []),
      proficiencies: parseJson(row.proficiencies_json, []),
      equipment: parseJson(row.equipment_json, []),
      attacks: parseJson(row.attacks_json, []),
      spells: parseJson(row.spells_json, []),
      features: parseJson(row.features_json, []),
      personalityTraits: String(row.personality_traits ?? ''),
      ideals: String(row.ideals ?? ''),
      bonds: String(row.bonds ?? ''),
      flaws: String(row.flaws ?? ''),
      appearance: String(row.appearance ?? ''),
      behaviors: String(row.behaviors ?? ''),
      origin: String(row.origin ?? ''),
      backstory: String(row.backstory ?? ''),
      importantEvents: parseJson(row.important_events_json, []),
      secrets: String(row.secrets ?? ''),
      goals: String(row.goals ?? ''),
      motivations: String(row.motivations ?? ''),
      narrativeTone: String(row.narrative_tone ?? ''),
      contentRestrictions: String(row.content_restrictions ?? ''),
      artists,
      tracks,
      musicProfile: parseJson<MusicProfileAnalysis | null>(row.music_profile_json, null),
      musicInterpretation: String(row.music_interpretation ?? ''),
      talents,
      campaignName: row.campaign_name ? String(row.campaign_name) : null,
      playerName: row.player_name ? String(row.player_name) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  saveCharacter(
    char: Omit<Character, 'createdAt' | 'updatedAt'> & { id?: string },
    versionMeta?: {
      sectionModified: string;
      changeType: CharacterVersion['changeType'];
      description: string;
      origin: CharacterVersion['origin'];
    }
  ): Character {
    const now = new Date().toISOString();
    const id = char.id || crypto.randomUUID();
    const existing = this.getCharacter(id);

    this.db.transaction(() => {
      if (existing) {
        this.db.run(
          `UPDATE characters SET
            campaign_id = ?, player_id = ?, name = ?, edition = ?, level = ?,
            race_or_species = ?, character_class = ?, subclass = ?, background = ?, alignment = ?,
            portrait_path = ?, ability_method = ?, abilities_json = ?,
            max_hp = ?, current_hp = ?, armor_class = ?, initiative_bonus = ?, speed = ?, hit_dice = ?, proficiency_bonus = ?,
            saving_throws_json = ?, skills_json = ?, languages_json = ?, proficiencies_json = ?,
            equipment_json = ?, attacks_json = ?, spells_json = ?, features_json = ?,
            personality_traits = ?, ideals = ?, bonds = ?, flaws = ?,
            appearance = ?, behaviors = ?, origin = ?, backstory = ?, important_events_json = ?,
            secrets = ?, goals = ?, motivations = ?, narrative_tone = ?, content_restrictions = ?,
            music_profile_json = ?, music_interpretation = ?, updated_at = ?
           WHERE id = ?`,
          [
            char.campaignId,
            char.playerId,
            char.name,
            char.edition,
            char.level,
            char.raceOrSpecies,
            char.characterClass,
            char.subclass,
            char.background,
            char.alignment,
            char.portraitPath,
            char.abilityMethod,
            JSON.stringify(char.abilities),
            char.maxHp,
            char.currentHp,
            char.armorClass,
            char.initiativeBonus,
            char.speed,
            char.hitDice,
            char.proficiencyBonus,
            JSON.stringify(char.savingThrows),
            JSON.stringify(char.skills),
            JSON.stringify(char.languages),
            JSON.stringify(char.proficiencies),
            JSON.stringify(char.equipment),
            JSON.stringify(char.attacks),
            JSON.stringify(char.spells),
            JSON.stringify(char.features),
            char.personalityTraits,
            char.ideals,
            char.bonds,
            char.flaws,
            char.appearance,
            char.behaviors,
            char.origin,
            char.backstory,
            JSON.stringify(char.importantEvents),
            char.secrets,
            char.goals,
            char.motivations,
            char.narrativeTone,
            char.contentRestrictions,
            char.musicProfile ? JSON.stringify(char.musicProfile) : null,
            char.musicInterpretation,
            now,
            id,
          ],
          false
        );
      } else {
        this.db.run(
          `INSERT INTO characters (
            id, campaign_id, player_id, name, edition, level, race_or_species, character_class,
            subclass, background, alignment, portrait_path, ability_method, abilities_json,
            max_hp, current_hp, armor_class, initiative_bonus, speed, hit_dice, proficiency_bonus,
            saving_throws_json, skills_json, languages_json, proficiencies_json,
            equipment_json, attacks_json, spells_json, features_json,
            personality_traits, ideals, bonds, flaws, appearance, behaviors, origin, backstory,
            important_events_json, secrets, goals, motivations, narrative_tone, content_restrictions,
            music_profile_json, music_interpretation, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            char.campaignId,
            char.playerId,
            char.name,
            char.edition,
            char.level,
            char.raceOrSpecies,
            char.characterClass,
            char.subclass,
            char.background,
            char.alignment,
            char.portraitPath,
            char.abilityMethod,
            JSON.stringify(char.abilities),
            char.maxHp,
            char.currentHp,
            char.armorClass,
            char.initiativeBonus,
            char.speed,
            char.hitDice,
            char.proficiencyBonus,
            JSON.stringify(char.savingThrows),
            JSON.stringify(char.skills),
            JSON.stringify(char.languages),
            JSON.stringify(char.proficiencies),
            JSON.stringify(char.equipment),
            JSON.stringify(char.attacks),
            JSON.stringify(char.spells),
            JSON.stringify(char.features),
            char.personalityTraits,
            char.ideals,
            char.bonds,
            char.flaws,
            char.appearance,
            char.behaviors,
            char.origin,
            char.backstory,
            JSON.stringify(char.importantEvents),
            char.secrets,
            char.goals,
            char.motivations,
            char.narrativeTone,
            char.contentRestrictions,
            char.musicProfile ? JSON.stringify(char.musicProfile) : null,
            char.musicInterpretation,
            now,
            now,
          ],
          false
        );
      }

      // Sync music artists
      this.db.run('DELETE FROM music_artists WHERE character_id = ?', [id], false);
      char.artists.forEach((a, idx) => {
        this.db.run(
          `INSERT INTO music_artists (id, character_id, provider, external_id, name, disambiguation, country, genres_json, tags_json, image_url, sort_order, catalog_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            id,
            a.provider,
            a.externalId,
            a.name,
            a.disambiguation,
            a.country,
            JSON.stringify(a.genres),
            JSON.stringify(a.tags),
            a.imageUrl,
            idx,
            a.catalogUrl ?? null,
          ],
          false
        );
      });

      // Sync music tracks
      this.db.run('DELETE FROM music_tracks WHERE character_id = ?', [id], false);
      char.tracks.forEach((t, idx) => {
        this.db.run(
          `INSERT INTO music_tracks (id, character_id, provider, external_id, title, artist_name, artist_external_id, album_name, release_external_id, cover_url, genres_json, tags_json, duration_ms, sort_order, catalog_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            id,
            t.provider,
            t.externalId,
            t.title,
            t.artistName,
            t.artistExternalId,
            t.albumName,
            t.releaseExternalId,
            t.coverUrl,
            JSON.stringify(t.genres),
            JSON.stringify(t.tags),
            t.durationMs,
            idx,
            t.catalogUrl ?? null,
          ],
          false
        );
      });

      // Sync talents
      this.db.run('DELETE FROM musical_talents WHERE character_id = ?', [id], false);
      char.talents.forEach((tl) => {
        this.db.run(
          `INSERT INTO musical_talents (
            id, character_id, name, category, description, musical_origin, inspirations_json,
            requirements, mechanical_effect, duration, limitations, uses_formula, max_uses,
            activation_condition, recommended_level, balance_assessment, balance_score,
            is_homebrew, status, dm_notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            tl.id || crypto.randomUUID(),
            id,
            tl.name,
            tl.category,
            tl.description,
            tl.musicalOrigin,
            JSON.stringify(tl.inspirations),
            tl.requirements,
            tl.mechanicalEffect,
            tl.duration,
            tl.limitations,
            tl.usesFormula,
            tl.maxUses,
            tl.activationCondition,
            tl.recommendedLevel,
            tl.balanceAssessment,
            tl.balanceScore,
            1,
            tl.status,
            tl.dmNotes,
            tl.createdAt || now,
            now,
          ],
          false
        );
      });
    });

    const saved = this.getCharacter(id)!;
    if (versionMeta) {
      this.recordCharacterVersion(saved, versionMeta);
    }
    return saved;
  }

  duplicateCharacter(id: string): Character {
    const source = this.getCharacter(id);
    if (!source) throw new Error('Personagem não encontrado para duplicação.');
    const copy = {
      ...source,
      id: crypto.randomUUID(),
      name: `${source.name} (Cópia)`,
      talents: source.talents.map((t) => ({ ...t, id: crypto.randomUUID() })),
    };
    return this.saveCharacter(copy, {
      sectionModified: 'Ficha completa',
      changeType: 'initial_generation',
      description: `Duplicado a partir de ${source.name}`,
      origin: 'manual',
    });
  }

  deleteCharacter(id: string): void {
    this.db.run('DELETE FROM characters WHERE id = ?', [id]);
  }

  recordCharacterVersion(
    character: Character,
    meta: {
      sectionModified: string;
      changeType: CharacterVersion['changeType'];
      description: string;
      origin: CharacterVersion['origin'];
    }
  ): CharacterVersion {
    const maxRow = this.db.get<{ max_v: number | null }>(
      'SELECT MAX(version_number) as max_v FROM character_versions WHERE character_id = ?',
      [character.id]
    );
    const nextVersion = Number(maxRow?.max_v ?? 0) + 1;
    const version: CharacterVersion = {
      id: crypto.randomUUID(),
      characterId: character.id,
      versionNumber: nextVersion,
      sectionModified: meta.sectionModified,
      changeType: meta.changeType,
      description: meta.description,
      origin: meta.origin,
      snapshotJson: JSON.stringify(character),
      createdAt: new Date().toISOString(),
    };

    this.db.run(
      `INSERT INTO character_versions (
        id, character_id, version_number, section_modified, change_type, description, origin, snapshot_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        version.id,
        version.characterId,
        version.versionNumber,
        version.sectionModified,
        version.changeType,
        version.description,
        version.origin,
        version.snapshotJson,
        version.createdAt,
      ]
    );
    return version;
  }

  listCharacterVersions(characterId: string): CharacterVersion[] {
    const rows = this.db.all<Record<string, unknown>>(
      'SELECT * FROM character_versions WHERE character_id = ? ORDER BY version_number DESC',
      [characterId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      characterId: String(r.character_id),
      versionNumber: Number(r.version_number),
      sectionModified: String(r.section_modified),
      changeType: r.change_type as CharacterVersion['changeType'],
      description: String(r.description),
      origin: r.origin as CharacterVersion['origin'],
      snapshotJson: String(r.snapshot_json),
      createdAt: String(r.created_at),
    }));
  }

  restoreCharacterVersion(versionId: string): Character {
    const row = this.db.get<Record<string, unknown>>(
      'SELECT * FROM character_versions WHERE id = ?',
      [versionId]
    );
    if (!row) throw new Error('Versão não encontrada.');
    const snapshot = JSON.parse(String(row.snapshot_json)) as Character;
    return this.saveCharacter(snapshot, {
      sectionModified: 'Restauração de versão',
      changeType: 'restore',
      description: `Restaurado para versão #${row.version_number}`,
      origin: 'manual',
    });
  }

  // ==================== WIZARD DRAFTS & SETTINGS ====================
  saveWizardDraft(draft: WizardDraft): void {
    this.db.run(
      `INSERT INTO wizard_drafts (id, payload_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
      [draft.id, JSON.stringify(draft), new Date().toISOString()]
    );
  }

  getWizardDraft(id = 'active'): WizardDraft | null {
    const row = this.db.get<{ payload_json: string }>('SELECT payload_json FROM wizard_drafts WHERE id = ?', [id]);
    if (!row) return null;
    return parseJson<WizardDraft | null>(row.payload_json, null);
  }

  deleteWizardDraft(id = 'active'): void {
    this.db.run('DELETE FROM wizard_drafts WHERE id = ?', [id]);
  }

  getSetting(key: string, fallback = ''): string {
    const row = this.db.get<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key]);
    return row ? row.value : fallback;
  }

  setSetting(key: string, value: string): void {
    this.db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, new Date().toISOString()]
    );
  }
}
