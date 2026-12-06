export type DnDEdition = '2014' | '2024';

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type AbilityGenerationMethod = 'standard_array' | 'point_buy' | 'roll' | 'custom';

export type SkillKey =
  | 'acrobatics'
  | 'animal_handling'
  | 'arcana'
  | 'athletics'
  | 'deception'
  | 'history'
  | 'insight'
  | 'intimidation'
  | 'investigation'
  | 'medicine'
  | 'nature'
  | 'perception'
  | 'performance'
  | 'persuasion'
  | 'religion'
  | 'sleight_of_hand'
  | 'stealth'
  | 'survival';

export type TalentStatus = 'pending' | 'approved' | 'rejected' | 'disabled';
export type CampaignTalentPolicy = 'required' | 'optional' | 'disabled';

export interface AbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface Campaign {
  id: string;
  name: string;
  description: string;
  worldName: string;
  setting: string;
  narrativeGenre: string;
  tone: string;
  mainStory: string;
  specialRules: string;
  dmNotes: string;
  coverImagePath: string | null;
  talentPolicy: CampaignTalentPolicy;
  createdAt: string;
  updatedAt: string;
  characterCount?: number;
}

export type LoreCategory =
  | 'world_history'
  | 'region'
  | 'city'
  | 'kingdom'
  | 'faction'
  | 'organization'
  | 'religion'
  | 'historical_event'
  | 'conflict'
  | 'npc'
  | 'important_character'
  | 'other';

export interface CampaignLoreEntry {
  id: string;
  campaignId: string;
  category: LoreCategory;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CampaignRule {
  id: string;
  campaignId: string;
  title: string;
  description: string;
  editionScope: DnDEdition | 'both';
  isActive: boolean;
  createdAt: string;
}

export interface Player {
  id: string;
  campaignId: string | null;
  name: string;
  nickname: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type RelationshipType =
  | 'siblings'
  | 'friends'
  | 'rivals'
  | 'companions'
  | 'enemies'
  | 'allies'
  | 'same_organization'
  | 'custom';

export interface CharacterRelationship {
  id: string;
  campaignId: string;
  sourceCharacterId: string;
  targetCharacterId: string;
  relationshipType: RelationshipType;
  customLabel: string;
  description: string;
  createdAt: string;
}

export interface MusicArtistSelection {
  id: string;
  provider: string;
  externalId: string;
  name: string;
  disambiguation: string;
  country: string;
  genres: string[];
  tags: string[];
  imageUrl: string | null;
  catalogUrl?: string | null;
}

export interface MusicTrackSelection {
  id: string;
  provider: string;
  externalId: string;
  title: string;
  artistName: string;
  artistExternalId: string;
  albumName: string;
  releaseExternalId: string;
  coverUrl: string | null;
  genres: string[];
  tags: string[];
  durationMs: number | null;
  catalogUrl?: string | null;
}

export interface MusicProfileAnalysis {
  dominantGenres: string[];
  styles: string[];
  diversityScore: number; // 0-100
  recurringArtists: string[];
  aestheticTraits: string[];
  themesAndAtmospheres: string[];
  energyLevel: 'baixa' | 'moderada' | 'alta' | 'intensa' | 'dinâmica';
  predominantInfluences: string[];
  creativeSynthesis: string;
  limitationsNote: string;
}

export interface MusicalTalent {
  id: string;
  characterId: string;
  name: string;
  category: string;
  description: string;
  musicalOrigin: string;
  inspirations: string[];
  requirements: string;
  mechanicalEffect: string;
  duration: string;
  limitations: string;
  usesFormula: string;
  maxUses: number;
  activationCondition: string;
  recommendedLevel: number;
  balanceAssessment: string;
  balanceScore: number; // 1-100 deterministic score
  isHomebrew: true;
  status: TalentStatus;
  dmNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterAttack {
  name: string;
  attackBonus: string;
  damage: string;
  damageType: string;
  notes: string;
}

export interface CharacterSpell {
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  description: string;
  source: 'official_srd' | 'homebrew' | 'campaign';
}

export interface CharacterFeature {
  name: string;
  source: 'class' | 'subclass' | 'species' | 'background' | 'campaign' | 'homebrew';
  level: number;
  description: string;
}

export interface CharacterEquipmentItem {
  name: string;
  quantity: number;
  weight: string;
  equipped: boolean;
  notes: string;
}

export interface Character {
  id: string;
  campaignId: string | null;
  playerId: string | null;
  name: string;
  edition: DnDEdition;
  level: number;
  raceOrSpecies: string;
  characterClass: string;
  subclass: string;
  background: string;
  alignment: string;
  portraitPath: string | null;
  abilityMethod: AbilityGenerationMethod;
  abilities: AbilityScores;
  maxHp: number;
  currentHp: number;
  armorClass: number;
  initiativeBonus: number;
  speed: string;
  hitDice: string;
  proficiencyBonus: number;
  savingThrows: AbilityKey[];
  skills: SkillKey[];
  languages: string[];
  proficiencies: string[];
  equipment: CharacterEquipmentItem[];
  attacks: CharacterAttack[];
  spells: CharacterSpell[];
  features: CharacterFeature[];
  // Narrative & Personality
  personalityTraits: string;
  ideals: string;
  bonds: string;
  flaws: string;
  appearance: string;
  behaviors: string;
  origin: string;
  backstory: string;
  importantEvents: string[];
  secrets: string;
  goals: string;
  motivations: string;
  narrativeTone: string;
  contentRestrictions: string;
  // Music Identity
  artists: MusicArtistSelection[];
  tracks: MusicTrackSelection[];
  musicProfile: MusicProfileAnalysis | null;
  musicInterpretation: string;
  talents: MusicalTalent[];
  // Meta
  campaignName?: string | null;
  playerName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterVersion {
  id: string;
  characterId: string;
  versionNumber: number;
  sectionModified: string;
  changeType: 'initial_generation' | 'manual_edit' | 'ai_edit' | 'restore' | 'talent_update';
  description: string;
  origin: 'manual' | 'ai' | 'system';
  snapshotJson: string;
  createdAt: string;
}

export interface AppSettings {
  aiProvider: AIProvider;
  aiModels: Record<AIProvider, string>;
  configuredProviders: Record<AIProvider, boolean>;
  musicProvider: 'musicbrainz';
  theme: 'dark_grimoire' | 'obsidian_parchment';
  dataDir: string;
  appVersion: string;
}

export type AIProvider = 'google' | 'claude' | 'groq';

export interface WizardDraft {
  id: string;
  campaignId: string | null;
  playerId: string | null;
  knowledgeLevel: 'idea' | 'partial' | 'complete_story' | 'ai_full';
  name: string;
  concept: string;
  mainIdea: string;
  appearance: string;
  personalityHint: string;
  originHint: string;
  goalsHint: string;
  motivationsHint: string;
  fullStoryProvided: string;
  edition: DnDEdition;
  level: number;
  raceOrSpecies: string;
  characterClass: string;
  subclass: string;
  background: string;
  alignment: string;
  abilityMethod: AbilityGenerationMethod;
  abilities: AbilityScores;
  dmCustomRules: string;
  artists: MusicArtistSelection[];
  tracks: MusicTrackSelection[];
  narrativeTone: string;
  freeObservations: string;
  contentRestrictions: string;
  currentStep: number;
  updatedAt: string;
}

export interface CharacterGenerationProgress {
  stage: 'analysis' | 'talents' | 'saving';
  message: string;
}
