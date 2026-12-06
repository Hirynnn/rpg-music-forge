import { AbilityKey, AbilityScores, DnDEdition, MusicalTalent, SkillKey } from '../../shared/types';

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

export const POINT_BUY_COSTS: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export const SKILL_ABILITY_MAP: Record<SkillKey, AbilityKey> = {
  acrobatics: 'dex',
  animal_handling: 'wis',
  arcana: 'int',
  athletics: 'str',
  deception: 'cha',
  history: 'int',
  insight: 'wis',
  intimidation: 'cha',
  investigation: 'int',
  medicine: 'wis',
  nature: 'int',
  perception: 'wis',
  performance: 'cha',
  persuasion: 'cha',
  religion: 'int',
  sleight_of_hand: 'dex',
  stealth: 'dex',
  survival: 'wis',
};

export const SRD_CLASSES = [
  { name: 'Bárbaro', hitDie: 12, primary: ['str', 'con'] as AbilityKey[], saves: ['str', 'con'] as AbilityKey[] },
  { name: 'Bardo', hitDie: 8, primary: ['cha', 'dex'] as AbilityKey[], saves: ['dex', 'cha'] as AbilityKey[], spellAbility: 'cha' as AbilityKey },
  { name: 'Bruxo', hitDie: 8, primary: ['cha', 'con'] as AbilityKey[], saves: ['wis', 'cha'] as AbilityKey[], spellAbility: 'cha' as AbilityKey },
  { name: 'Clérigo', hitDie: 8, primary: ['wis', 'con'] as AbilityKey[], saves: ['wis', 'cha'] as AbilityKey[], spellAbility: 'wis' as AbilityKey },
  { name: 'Druida', hitDie: 8, primary: ['wis', 'con'] as AbilityKey[], saves: ['int', 'wis'] as AbilityKey[], spellAbility: 'wis' as AbilityKey },
  { name: 'Feiticeiro', hitDie: 6, primary: ['cha', 'con'] as AbilityKey[], saves: ['con', 'cha'] as AbilityKey[], spellAbility: 'cha' as AbilityKey },
  { name: 'Guerreiro', hitDie: 10, primary: ['str', 'con'] as AbilityKey[], saves: ['str', 'con'] as AbilityKey[] },
  { name: 'Ladino', hitDie: 8, primary: ['dex', 'int'] as AbilityKey[], saves: ['dex', 'int'] as AbilityKey[] },
  { name: 'Mago', hitDie: 6, primary: ['int', 'con'] as AbilityKey[], saves: ['int', 'wis'] as AbilityKey[], spellAbility: 'int' as AbilityKey },
  { name: 'Monge', hitDie: 8, primary: ['dex', 'wis'] as AbilityKey[], saves: ['str', 'dex'] as AbilityKey[] },
  { name: 'Paladino', hitDie: 10, primary: ['str', 'cha'] as AbilityKey[], saves: ['wis', 'cha'] as AbilityKey[], spellAbility: 'cha' as AbilityKey },
  { name: 'Patrulheiro', hitDie: 10, primary: ['dex', 'wis'] as AbilityKey[], saves: ['str', 'dex'] as AbilityKey[], spellAbility: 'wis' as AbilityKey },
];

export const SRD_SPECIES_2024 = [
  'Humano',
  'Elfo',
  'Anão',
  'Halfling',
  'Draconato',
  'Gnomo',
  'Orc',
  'Tiefling',
  'Aasimar',
  'Golias',
];

export const SRD_RACES_2014 = [
  'Humano',
  'Elfo',
  'Anão',
  'Halfling',
  'Draconato',
  'Gnomo',
  'Meio-Elfo',
  'Meio-Orc',
  'Tiefling',
];

export const SRD_BACKGROUNDS = [
  'Acólito',
  'Artesão',
  'Artista',
  'Charlatão',
  'Criminoso',
  'Eremita',
  'Forasteiro',
  'Guarda',
  'Marinheiro',
  'Nobre',
  'Sábio',
  'Soldado',
];

export const ALIGNMENTS = [
  'Leal e Bom',
  'Neutro e Bom',
  'Caótico e Bom',
  'Leal e Neutro',
  'Neutro',
  'Caótico e Neutro',
  'Leal e Mau',
  'Neutro e Mau',
  'Caótico e Mau',
];

export function getAbilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function getProficiencyBonus(level: number): number {
  const clamped = Math.max(1, Math.min(20, Math.floor(level)));
  return Math.ceil(clamped / 4) + 1;
}

export function calculatePointBuyCost(scores: AbilityScores): { valid: boolean; spent: number; remaining: number } {
  let spent = 0;
  for (const key of Object.keys(scores) as AbilityKey[]) {
    const val = scores[key];
    if (val < 8 || val > 15 || !(val in POINT_BUY_COSTS)) {
      return { valid: false, spent: 999, remaining: -999 };
    }
    spent += POINT_BUY_COSTS[val];
  }
  return { valid: spent <= 27, spent, remaining: 27 - spent };
}

export function roll4d6DropLowest(): number {
  const rolls = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1);
  rolls.sort((a, b) => a - b);
  return rolls[1] + rolls[2] + rolls[3];
}

export function rollAbilityScores(): AbilityScores {
  return {
    str: roll4d6DropLowest(),
    dex: roll4d6DropLowest(),
    con: roll4d6DropLowest(),
    int: roll4d6DropLowest(),
    wis: roll4d6DropLowest(),
    cha: roll4d6DropLowest(),
  };
}

export function calculateMaxHp(characterClass: string, level: number, conScore: number): { maxHp: number; hitDice: string } {
  const clampedLevel = Math.max(1, Math.min(20, Math.floor(level)));
  const cls = SRD_CLASSES.find((c) => c.name.toLowerCase() === characterClass.toLowerCase());
  const hitDie = cls?.hitDie ?? 8;
  const conMod = getAbilityModifier(conScore);
  const avgPerLevel = hitDie / 2 + 1;
  const level1Hp = Math.max(1, hitDie + conMod);
  const laterHp = (clampedLevel - 1) * Math.max(1, avgPerLevel + conMod);
  return {
    maxHp: level1Hp + laterHp,
    hitDice: `${clampedLevel}d${hitDie}`,
  };
}

export function calculateBaseAc(characterClass: string, abilities: AbilityScores): number {
  const dexMod = getAbilityModifier(abilities.dex);
  const conMod = getAbilityModifier(abilities.con);
  const wisMod = getAbilityModifier(abilities.wis);
  const lower = characterClass.toLowerCase();
  if (lower.includes('bárbaro') || lower.includes('barbaro')) {
    return 10 + dexMod + conMod;
  }
  if (lower.includes('monge')) {
    return 10 + dexMod + wisMod;
  }
  return 10 + dexMod;
}

export function getEditionLabel(edition: DnDEdition): string {
  return edition === '2024' ? 'D&D 5e (2024)' : 'D&D 5e (2014)';
}

export interface TalentValidationResult {
  talent: MusicalTalent;
  warnings: string[];
  adjusted: boolean;
}

export function validateMusicalTalentBalance(
  talent: MusicalTalent,
  characterLevel: number
): TalentValidationResult {
  const warnings: string[] = [];
  let adjusted = false;
  const profBonus = getProficiencyBonus(characterLevel);
  const maxAllowedUses = Math.max(1, Math.min(profBonus, Math.ceil(characterLevel / 3) + 1));

  let maxUses = Math.max(1, Math.floor(talent.maxUses || 1));
  if (maxUses > maxAllowedUses) {
    warnings.push(
      `Usos reduzidos de ${maxUses} para ${maxAllowedUses} para manter o equilíbrio no nível ${characterLevel}.`
    );
    maxUses = maxAllowedUses;
    adjusted = true;
  }

  let balanceScore = 82;
  const text = `${talent.mechanicalEffect} ${talent.description}`.toLowerCase();

  if (/turno extra|ação extra|extra turn|instantaneamente morre|kill|imunidade total/i.test(text)) {
    balanceScore -= 30;
    warnings.push('Efeito de alto impacto na economia de ações ou letalidade; requer revisão cuidadosa do mestre.');
  }
  if (/ilimitado|sem limite|à vontade|at will/i.test(text) && maxUses > 1) {
    balanceScore -= 15;
    warnings.push('Habilidade sugere uso frequente; recomenda-se limitar por descanso.');
  }
  if (talent.recommendedLevel > characterLevel) {
    balanceScore -= 10;
    warnings.push(`Nível recomendado (${talent.recommendedLevel}) superior ao nível atual (${characterLevel}).`);
  }
  if (!talent.limitations.trim()) {
    balanceScore -= 8;
    warnings.push('Limitações não especificadas; adicionada restrição padrão de descanso.');
  }

  balanceScore = Math.max(25, Math.min(98, balanceScore));
  const tier =
    balanceScore >= 80 ? 'Equilibrado' : balanceScore >= 60 ? 'Moderado — revisar detalhes' : 'Alto impacto — aprovação rigorosa do mestre';

  const updated: MusicalTalent = {
    ...talent,
    maxUses,
    isHomebrew: true,
    limitations: talent.limitations.trim() || 'Não pode ser usado enquanto incapacitado ou silenciado.',
    balanceScore,
    balanceAssessment: `${tier} (${balanceScore}/100).${warnings.length ? ' ' + warnings.join(' ') : ''}`,
  };

  return { talent: updated, warnings, adjusted };
}
