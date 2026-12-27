import { CHIP_DEFS, levelRoman } from '../data/chips';
import { formatScore } from '../data/i18n';
import { RELIC_DEFS } from '../data/relics';
import { CORE_POS, GRID_SIZE } from '../engine/gridEngine';
import { Lang, RunState } from '../engine/types';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates a crisp 1200x630 Cyber-Noir PNG Share Card as a data URL
 * for Reddit (r/WebGames), X, Discord, and Shorts virality.
 */
export function generateShareCardDataUrl(
  state: RunState,
  lang: Lang,
  allowExternalLinks = true
): string {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Cyber-Noir Obsidian Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#07090F');
  bg.addColorStop(0.55, '#0B1224');
  bg.addColorStop(1, '#12081A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle background grid lines
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= W; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Ambient neon glows
  const cyanGlow = ctx.createRadialGradient(220, 140, 20, 220, 140, 420);
  cyanGlow.addColorStop(0, 'rgba(0, 240, 255, 0.16)');
  cyanGlow.addColorStop(1, 'rgba(0, 240, 255, 0)');
  ctx.fillStyle = cyanGlow;
  ctx.fillRect(0, 0, W, H);

  const magGlow = ctx.createRadialGradient(960, 460, 20, 960, 460, 400);
  magGlow.addColorStop(0, 'rgba(255, 42, 133, 0.18)');
  magGlow.addColorStop(1, 'rgba(255, 42, 133, 0)');
  ctx.fillStyle = magGlow;
  ctx.fillRect(0, 0, W, H);

  // Outer Neon Frame
  ctx.save();
  ctx.strokeStyle = state.phase === 'GAME_OVER' ? '#FF3B30' : '#00F0FF';
  ctx.lineWidth = 3;
  ctx.shadowBlur = 18;
  ctx.shadowColor = ctx.strokeStyle;
  drawRoundRect(ctx, 22, 22, W - 44, H - 44, 22);
  ctx.stroke();
  ctx.restore();

  // 2. Header Brand & Mode Badge
  ctx.fillStyle = '#00F0FF';
  ctx.font = '900 38px Orbitron, sans-serif';
  ctx.fillText('NEON ENTROPY: OVERCLOCK', 58, 92);

  const modeBadge =
    state.runMode === 'DAILY' && state.dailyDateKey
      ? `DAILY ${state.dailyDateKey}`
      : `SEED #${(state.seed % 100000).toString().padStart(5, '0')}`;

  ctx.save();
  ctx.fillStyle = state.runMode === 'DAILY' ? 'rgba(255, 208, 0, 0.18)' : 'rgba(0, 240, 255, 0.14)';
  ctx.strokeStyle = state.runMode === 'DAILY' ? '#FFD000' : '#00F0FF';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 58, 112, 250, 38, 19);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = state.runMode === 'DAILY' ? '#FFD000' : '#E0FCFF';
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.fillText(modeBadge, 78, 137);
  ctx.restore();

  // Outcome Banner
  const outcomeText =
    state.phase === 'RUN_VICTORY' || state.endlessMode
      ? 'SYSTEM BREACHED'
      : state.phase === 'GAME_OVER'
        ? 'ENTROPY OVERLOAD'
        : 'LIVE CIRCUIT BUILD';
  const outcomeColor =
    state.phase === 'GAME_OVER' ? '#FF3B30' : state.phase === 'RUN_VICTORY' ? '#FFD000' : '#22C55E';

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.strokeStyle = outcomeColor;
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 326, 112, 310, 38, 19);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = outcomeColor;
  ctx.font = '900 18px Orbitron, monospace';
  ctx.fillText(outcomeText, 348, 137);
  ctx.restore();

  // 3. Big Neon Metric Cards (Left Column)
  const metrics = [
    {
      label: lang === 'ko' ? '도달 앤티 / 섹터' : 'ANTE REACHED',
      value: `ANTE ${state.ante} · S-${state.sector}`,
      color: '#00F0FF',
    },
    {
      label: lang === 'ko' ? '최대 단일 출력' : 'PEAK EXECUTION',
      value: formatScore(state.bestExecutionOutput),
      color: '#FFD000',
    },
    {
      label: lang === 'ko' ? '누적 발동 횟수' : 'TOTAL TRIGGERS',
      value: formatScore(state.totalTriggersInRun),
      color: '#FF2A85',
    },
    {
      label: lang === 'ko' ? '총 런 점수' : 'TOTAL RUN SCORE',
      value: formatScore(state.totalRunScore),
      color: '#38BDF8',
    },
  ];

  metrics.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const mx = 58 + col * 300;
    const my = 180 + row * 116;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 19, 34, 0.9)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, mx, my, 282, 98, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(m.label, mx + 18, my + 30);

    ctx.fillStyle = m.color;
    ctx.shadowBlur = 12;
    ctx.shadowColor = m.color;
    ctx.font = '900 32px Orbitron, sans-serif';
    ctx.fillText(m.value, mx + 18, my + 74);
    ctx.restore();
  });

  // 4. Relics & Top MK-III Chips Strip (Bottom Left)
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(
    lang === 'ko'
      ? `장착 유물 (${state.relics.length}/5) & 핵심 칩`
      : `EQUIPPED RELICS (${state.relics.length}/5) & TOP CHIPS`,
    58,
    438
  );

  // Relics boxes
  for (let i = 0; i < 5; i++) {
    const rx = 58 + i * 62;
    const ry = 452;
    const rid = state.relics[i];
    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 28, 0.92)';
    ctx.strokeStyle = rid ? RELIC_DEFS[rid].color : 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = rid ? 2 : 1;
    drawRoundRect(ctx, rx, ry, 52, 52, 10);
    ctx.fill();
    ctx.stroke();

    if (rid) {
      ctx.fillStyle = RELIC_DEFS[rid].color;
      ctx.font = '800 24px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(RELIC_DEFS[rid].symbol, rx + 26, ry + 27);
    }
    ctx.restore();
  }

  // Top upgraded chips summary
  const topChips = [...state.ownedDeck]
    .sort((a, b) => b.level - a.level)
    .slice(0, 4);
  topChips.forEach((c, idx) => {
    const def = CHIP_DEFS[c.chipId];
    const cx = 392 + idx * 64;
    const cy = 452;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 28, 0.92)';
    ctx.strokeStyle = c.level === 3 ? '#FFD000' : def.color;
    ctx.lineWidth = 2;
    drawRoundRect(ctx, cx, cy, 54, 52, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = def.color;
    ctx.font = '800 20px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.symbol, cx + 27, cy + 23);

    ctx.fillStyle = c.level === 3 ? '#FFD000' : '#E2E8F0';
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.fillText(`MK-${levelRoman(c.level)}`, cx + 27, cy + 43);
    ctx.restore();
  });

  // 5. Mini 5x5 Quantum Board Snapshot (Right Column)
  const boardPx = 410;
  const bx = W - boardPx - 58;
  const by = 100;
  const cell = boardPx / GRID_SIZE;
  const lockedSet = new Set(state.lockedTiles);

  ctx.save();
  ctx.fillStyle = 'rgba(7, 9, 15, 0.94)';
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, bx - 12, by - 12, boardPx + 24, boardPx + 24, 18);
  ctx.fill();
  ctx.stroke();

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tx = bx + x * cell + 4;
      const ty = by + y * cell + 4;
      const tw = cell - 8;
      const isCenter = x === CORE_POS.x && y === CORE_POS.y;
      const locked = lockedSet.has(`${x},${y}`);
      const placed = state.boardChips.find((c) => c.x === x && c.y === y);

      ctx.fillStyle = locked
        ? 'rgba(55, 12, 20, 0.9)'
        : isCenter
          ? 'rgba(0, 240, 255, 0.16)'
          : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = locked
        ? '#FF3B30'
        : isCenter
          ? '#00F0FF'
          : placed
            ? placed.level === 3
              ? '#FFD000'
              : CHIP_DEFS[placed.chipId].color
            : 'rgba(71, 85, 105, 0.45)';
      ctx.lineWidth = placed || isCenter ? 2 : 1;
      drawRoundRect(ctx, tx, ty, tw, tw, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isCenter) {
        ctx.fillStyle = '#00F0FF';
        ctx.font = '900 15px Orbitron, sans-serif';
        ctx.fillText('CORE', tx + tw / 2, ty + tw / 2);
      } else if (locked) {
        ctx.fillStyle = '#FF3B30';
        ctx.font = '700 22px sans-serif';
        ctx.fillText('🔒', tx + tw / 2, ty + tw / 2);
      } else if (placed) {
        const def = CHIP_DEFS[placed.chipId];
        ctx.fillStyle = placed.shattered ? '#64748B' : def.color;
        ctx.font = '800 26px Orbitron, sans-serif';
        ctx.fillText(def.symbol, tx + tw / 2, ty + tw / 2 - 4);
        if (placed.level >= 2) {
          ctx.fillStyle = placed.level === 3 ? '#FFD000' : '#E2F8FF';
          ctx.font = '800 11px Orbitron, monospace';
          ctx.fillText(`MK-${levelRoman(placed.level)}`, tx + tw / 2, ty + tw - 12);
        }
      }
    }
  }
  ctx.restore();

  // 6. Footer Call-To-Action (strictly strips external references on portal builds)
  const allowExternal =
    typeof __NE_ALLOW_EXTERNAL_LINKS__ !== 'undefined'
      ? __NE_ALLOW_EXTERNAL_LINKS__ && allowExternalLinks
      : allowExternalLinks;
  const footerText = allowExternal
    ? 'PLAY FREE ON GITHUB PAGES  ·  #NeonEntropy  ·  v1.1'
    : 'NEON ENTROPY: OVERCLOCK  ·  #NeonEntropy  ·  v1.1';

  ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(footerText, 58, H - 52);

  return canvas.toDataURL('image/png');
}

export function downloadShareCardPng(
  state: RunState,
  lang: Lang,
  allowExternalLinks = true
): boolean {
  const url = generateShareCardDataUrl(state, lang, allowExternalLinks);
  if (!url) return false;
  const link = document.createElement('a');
  const tag =
    state.runMode === 'DAILY' && state.dailyDateKey
      ? `daily-${state.dailyDateKey}`
      : `ante${state.ante}-s${state.sector}`;
  link.download = `neon-entropy-${tag}.png`;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

/**
 * Generates a compact Wordle/Balatro-style emoji grid text summary for X, Reddit, and Discord.
 */
export function buildShareSummaryText(state: RunState, lang: Lang): string {
  const modeTag =
    state.runMode === 'DAILY' && state.dailyDateKey
      ? `DAILY ${state.dailyDateKey}`
      : `SEED #${(state.seed % 100000).toString().padStart(5, '0')}`;

  const lockedSet = new Set(state.lockedTiles);
  const gridLines: string[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    let row = '';
    for (let x = 0; x < GRID_SIZE; x++) {
      if (x === CORE_POS.x && y === CORE_POS.y) {
        row += '💠';
      } else if (lockedSet.has(`${x},${y}`)) {
        row += '🟥';
      } else {
        const c = state.boardChips.find((p) => p.x === x && p.y === y);
        if (!c) row += '⬛';
        else if (c.shattered) row += '💔';
        else if (c.level === 3) row += '🟨';
        else if (CHIP_DEFS[c.chipId].rarity === 'OVERCLOCK') row += '🟪';
        else row += '🟦';
      }
    }
    gridLines.push(row);
  }

  const relicsStr =
    state.relics.length > 0
      ? state.relics.map((id) => RELIC_DEFS[id].symbol).join(' ')
      : '-';

  const header =
    lang === 'ko'
      ? `⚡ NEON ENTROPY: OVERCLOCK [${modeTag}]`
      : `⚡ NEON ENTROPY: OVERCLOCK [${modeTag}]`;
  const stats =
    lang === 'ko'
      ? `도달: 앤티 ${state.ante} (섹터 ${state.sector}) | 최고 출력: ${formatScore(state.bestExecutionOutput)} | 누적 발동: ${formatScore(state.totalTriggersInRun)}`
      : `Ante ${state.ante} (Sector ${state.sector}) | Peak: ${formatScore(state.bestExecutionOutput)} | Triggers: ${formatScore(state.totalTriggersInRun)}`;

  return `${header}\n${stats}\nRelics: ${relicsStr}\n${gridLines.join('\n')}\n#NeonEntropy`;
}
