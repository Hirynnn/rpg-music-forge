import { describe, expect, it } from 'vitest';
import {
  calculateBaseAc,
  calculateMaxHp,
  calculatePointBuyCost,
  getAbilityModifier,
  getProficiencyBonus,
  roll4d6DropLowest,
  validateMusicalTalentBalance,
} from './rulesEngine';
import type { AbilityScores, MusicalTalent } from '../../shared/types';

const abilities: AbilityScores = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

describe('D&D deterministic calculations', () => {
  it('uses floor-based ability modifiers, including negative scores', () => {
    expect([7, 8, 9, 10, 11, 20].map(getAbilityModifier)).toEqual([-2, -1, -1, 0, 0, 5]);
  });

  it('calculates proficiency bonus across all level bands', () => {
    expect([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(getProficiencyBonus)).toEqual([2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  });

  it('rejects point buy above 27 and accepts the full standard array', () => {
    expect(calculatePointBuyCost(abilities)).toEqual({ valid: true, spent: 27, remaining: 0 });
    expect(calculatePointBuyCost({ ...abilities, str: 16 }).valid).toBe(false);
  });

  it('bounds 4d6-drop-lowest results from 3 to 18', () => {
    for (let n = 0; n < 300; n += 1) expect(roll4d6DropLowest()).toBeGreaterThanOrEqual(3);
    for (let n = 0; n < 300; n += 1) expect(roll4d6DropLowest()).toBeLessThanOrEqual(18);
  });

  it('calculates hit points and hit dice for class and level', () => {
    expect(calculateMaxHp('Guerreiro', 3, 14)).toEqual({ maxHp: 28, hitDice: '3d10' });
    expect(calculateMaxHp('Mago', 1, 8)).toEqual({ maxHp: 5, hitDice: '1d6' });
  });

  it('applies class armor formulas for barbarian and monk', () => {
    expect(calculateBaseAc('Bárbaro', abilities)).toBe(13);
    expect(calculateBaseAc('Monge', abilities)).toBe(12);
  });

  it('caps musical talent uses and supplies a limitation', () => {
    const talent: MusicalTalent = {
      id: 't1', characterId: 'c1', name: 'Echo', category: 'Musical', description: '', musicalOrigin: '',
      inspirations: [], requirements: '', mechanicalEffect: 'Concede uma ação extra.', duration: '', limitations: '',
      usesFormula: '', maxUses: 99, activationCondition: '', recommendedLevel: 20, balanceAssessment: '', balanceScore: 0,
      isHomebrew: true, status: 'pending', dmNotes: '', createdAt: '', updatedAt: '',
    };
    const result = validateMusicalTalentBalance(talent, 1);
    expect(result.talent.maxUses).toBe(2);
    expect(result.talent.limitations).toBeTruthy();
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.talent.balanceScore).toBeLessThan(80);
  });
});
