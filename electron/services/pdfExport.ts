import { BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Character } from '../../shared/types';
import { formatModifier, getAbilityModifier } from './rulesEngine';

function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadPortraitDataUri(portraitPath: string | null): string | null {
  if (!portraitPath || !fs.existsSync(portraitPath)) return null;
  try {
    const ext = path.extname(portraitPath).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const b64 = fs.readFileSync(portraitPath).toString('base64');
    return `data:${mime};base64,${b64}`;
  } catch {
    return null;
  }
}

export function buildCharacterGrimoireHtml(character: Character): string {
  const portraitUri = loadPortraitDataUri(character.portraitPath);
  const abilityList: Array<{ key: keyof Character['abilities']; label: string }> = [
    { key: 'str', label: 'FOR' },
    { key: 'dex', label: 'DES' },
    { key: 'con', label: 'CON' },
    { key: 'int', label: 'INT' },
    { key: 'wis', label: 'SAB' },
    { key: 'cha', label: 'CAR' },
  ];

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: A4; margin: 14mm; }
  body {
    font-family: 'Georgia', serif;
    color: #231c15;
    background: #fbf7ee;
    margin: 0;
    padding: 0;
    line-height: 1.45;
  }
  .header {
    display: flex;
    gap: 18px;
    border-bottom: 2px solid #9b7432;
    padding-bottom: 14px;
    margin-bottom: 16px;
    align-items: center;
  }
  .portrait {
    width: 96px;
    height: 96px;
    object-fit: cover;
    border: 2px solid #9b7432;
    border-radius: 6px;
    background: #e9dec8;
  }
  .title-block h1 {
    margin: 0 0 4px 0;
    font-size: 26px;
    color: #3d2814;
    letter-spacing: 0.5px;
  }
  .subtitle {
    font-family: 'Segoe UI', sans-serif;
    font-size: 12px;
    color: #5e4b38;
  }
  .badge {
    display: inline-block;
    font-family: 'Segoe UI', sans-serif;
    font-size: 10px;
    padding: 2px 7px;
    border: 1px solid #9b7432;
    border-radius: 4px;
    color: #6b4c1e;
    background: #f3ead6;
    margin-right: 6px;
  }
  .grid-6 {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 8px;
    margin-bottom: 16px;
  }
  .stat-box {
    border: 1px solid #b59763;
    background: #f5eddc;
    border-radius: 6px;
    text-align: center;
    padding: 8px 4px;
  }
  .stat-label { font-family: 'Segoe UI', sans-serif; font-size: 10px; font-weight: 700; color: #6e5227; }
  .stat-mod { font-size: 20px; font-weight: bold; color: #2b1d10; }
  .stat-val { font-family: 'Segoe UI', sans-serif; font-size: 11px; color: #5c4936; }
  .combat-row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    margin-bottom: 16px;
    font-family: 'Segoe UI', sans-serif;
  }
  .combat-box {
    border: 1px solid #cbb791;
    background: #fffdf8;
    border-radius: 5px;
    padding: 6px 8px;
    font-size: 11px;
  }
  .combat-box strong { display: block; font-size: 14px; color: #3d2814; }
  h2 {
    font-size: 15px;
    color: #5c3c18;
    border-bottom: 1px solid #d5c29e;
    padding-bottom: 3px;
    margin: 14px 0 8px 0;
    text-transform: uppercase;
    letter-spacing: 0.8px;
  }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .card {
    border: 1px solid #d5c29e;
    background: #fffdf8;
    border-radius: 6px;
    padding: 10px 12px;
    margin-bottom: 10px;
    font-family: 'Segoe UI', sans-serif;
    font-size: 11.5px;
  }
  .talent-card {
    border: 1px solid #9b7432;
    background: #f9f2e3;
    border-radius: 6px;
    padding: 10px 12px;
    margin-bottom: 10px;
    font-family: 'Segoe UI', sans-serif;
    font-size: 11.5px;
    page-break-inside: avoid;
  }
  ul { margin: 4px 0; padding-left: 18px; }
</style>
</head>
<body>
  <div class="header">
    ${portraitUri ? `<img class="portrait" src="${portraitUri}" />` : ''}
    <div class="title-block">
      <h1>${escapeHtml(character.name)}</h1>
      <div class="subtitle">
        ${escapeHtml(character.raceOrSpecies)} • ${escapeHtml(character.characterClass)}${character.subclass ? ` (${escapeHtml(character.subclass)})` : ''} • Nível ${character.level}
      </div>
      <div style="margin-top:6px;">
        <span class="badge">D&amp;D ${escapeHtml(character.edition)}</span>
        <span class="badge">Antecedente: ${escapeHtml(character.background)}</span>
        ${character.alignment ? `<span class="badge">${escapeHtml(character.alignment)}</span>` : ''}
        ${character.campaignName ? `<span class="badge">Campanha: ${escapeHtml(character.campaignName)}</span>` : '<span class="badge">Personagem Independente</span>'}
      </div>
    </div>
  </div>

  <div class="grid-6">
    ${abilityList
      .map((a) => {
        const val = character.abilities[a.key];
        const mod = formatModifier(getAbilityModifier(val));
        return `<div class="stat-box"><div class="stat-label">${a.label}</div><div class="stat-mod">${mod}</div><div class="stat-val">${val}</div></div>`;
      })
      .join('')}
  </div>

  <div class="combat-row">
    <div class="combat-box">Pontos de Vida<strong>${character.currentHp} / ${character.maxHp}</strong></div>
    <div class="combat-box">Classe de Armadura<strong>${character.armorClass}</strong></div>
    <div class="combat-box">Iniciativa<strong>${formatModifier(character.initiativeBonus)}</strong></div>
    <div class="combat-box">Deslocamento<strong>${escapeHtml(character.speed)}</strong></div>
    <div class="combat-box">Proficiência<strong>+${character.proficiencyBonus}</strong></div>
  </div>

  <div class="two-col">
    <div>
      <h2>Personalidade</h2>
      <div class="card">
        <p><strong>Traços:</strong> ${escapeHtml(character.personalityTraits)}</p>
        <p><strong>Ideais:</strong> ${escapeHtml(character.ideals)}</p>
        <p><strong>Vínculos:</strong> ${escapeHtml(character.bonds)}</p>
        <p><strong>Defeitos:</strong> ${escapeHtml(character.flaws)}</p>
      </div>
      <h2>Equipamentos &amp; Ataques</h2>
      <div class="card">
        ${character.attacks.length ? `<p><strong>Ataques:</strong></p><ul>${character.attacks.map((atk) => `<li>${escapeHtml(atk.name)} (${escapeHtml(atk.attackBonus)}, ${escapeHtml(atk.damage)} ${escapeHtml(atk.damageType)})</li>`).join('')}</ul>` : ''}
        ${character.equipment.length ? `<p><strong>Equipamentos:</strong></p><ul>${character.equipment.map((eq) => `<li>${escapeHtml(eq.name)} x${eq.quantity}</li>`).join('')}</ul>` : '<p>Sem equipamentos registrados.</p>'}
      </div>
    </div>
    <div>
      <h2>Identidade Musical</h2>
      <div class="card">
        <p><strong>Artistas (6):</strong> ${escapeHtml(character.artists.map((a) => a.name).join(', '))}</p>
        <p><strong>Músicas (7):</strong> ${escapeHtml(character.tracks.map((t) => `${t.title} — ${t.artistName}`).join('; '))}</p>
        ${character.musicProfile ? `<p><strong>Síntese:</strong> ${escapeHtml(character.musicProfile.creativeSynthesis)}</p>` : ''}
        ${character.musicInterpretation ? `<p><strong>Influência Narrativa:</strong> ${escapeHtml(character.musicInterpretation)}</p>` : ''}
      </div>
      ${
        character.spells.length
          ? `<h2>Magias</h2><div class="card"><ul>${character.spells.map((s) => `<li><strong>${escapeHtml(s.name)}</strong> (Nv ${s.level} - ${escapeHtml(s.school)})</li>`).join('')}</ul></div>`
          : ''
      }
    </div>
  </div>

  <h2>História &amp; Motivações</h2>
  <div class="card">
    <p><strong>Origem:</strong> ${escapeHtml(character.origin)}</p>
    <p>${escapeHtml(character.backstory).replace(/\n/g, '<br/>')}</p>
    <p><strong>Objetivos:</strong> ${escapeHtml(character.goals)}</p>
    <p><strong>Motivações:</strong> ${escapeHtml(character.motivations)}</p>
  </div>

  <h2>Talentos Musicais (Homebrew)</h2>
  ${
    character.talents.length
      ? character.talents
          .map(
            (t) => `<div class="talent-card">
      <div style="display:flex;justify-content:space-between;">
        <strong>${escapeHtml(t.name)}</strong>
        <span class="badge">HOMEBREW • ${escapeHtml(t.status.toUpperCase())}</span>
      </div>
      <p>${escapeHtml(t.description)}</p>
      <p><strong>Efeito Mecânico:</strong> ${escapeHtml(t.mechanicalEffect)}</p>
      <p><strong>Ativação:</strong> ${escapeHtml(t.activationCondition)} | <strong>Duração:</strong> ${escapeHtml(t.duration)} | <strong>Usos:</strong> ${escapeHtml(t.usesFormula)}</p>
      <p><strong>Origem Musical:</strong> ${escapeHtml(t.musicalOrigin)}</p>
    </div>`
          )
          .join('')
      : '<div class="card">Nenhum talento musical registrado.</div>'
  }
</body>
</html>`;
}

export async function exportCharacterToPdf(character: Character, outputPath: string): Promise<string> {
  const html = buildCharacterGrimoireHtml(character);
  const printWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await printWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, pdfBuffer);
    return outputPath;
  } finally {
    printWindow.destroy();
  }
}
