import { ChipDef, ChipId, ChipLevel, ChipRarity } from '../engine/types';

export const RARITY_PRICES: Record<ChipRarity, number> = {
  COMMON: 4,
  RARE: 7,
  OVERCLOCK: 11,
};

export const LEVEL_ADD_SCALE: Record<ChipLevel, number> = {
  1: 1,
  2: 1.6,
  3: 2.5,
};

export const LEVEL_EXP_BONUS: Record<ChipLevel, number> = {
  1: 0,
  2: 0.5,
  3: 1.0,
};

export const LEVEL_DUR_BONUS: Record<ChipLevel, number> = {
  1: 0,
  2: 1,
  3: 2,
};

export function scaleAddInt(base: number, level: ChipLevel): number {
  return Math.round(base * LEVEL_ADD_SCALE[level]);
}

export function scaleAddFloat(base: number, level: ChipLevel): number {
  return Number((base * LEVEL_ADD_SCALE[level]).toFixed(2));
}

export function scaleExponent(base: number, level: ChipLevel): number {
  return Number((base + LEVEL_EXP_BONUS[level]).toFixed(2));
}

export function getEffectiveMaxDurability(
  chipId: ChipId,
  level: ChipLevel
): number | null {
  const base = CHIP_DEFS[chipId].maxDurability;
  if (base === undefined) return null;
  return base + LEVEL_DUR_BONUS[level];
}

export function levelBadge(level: ChipLevel): string {
  return level === 3 ? 'MK-III' : level === 2 ? 'MK-II' : 'MK-I';
}

export function levelRoman(level: ChipLevel): string {
  return level === 3 ? 'III' : level === 2 ? 'II' : 'I';
}

export const CHIP_DEFS: Record<ChipId, ChipDef> = {
  // === Phase 1 Starter 8 ===
  SPARK_GEN: {
    id: 'SPARK_GEN',
    category: 'GENERATOR',
    rarity: 'COMMON',
    price: RARITY_PRICES.COMMON,
    color: '#00F0FF',
    symbol: '⚡',
    name: { en: 'Spark Generator', ko: '스파크 발전기' },
    desc: {
      en: '+15 Score. Forwards pulse straight.',
      ko: '점수 +15. 펄스를 직진 통과시킵니다.',
    },
  },
  AMP_NODE: {
    id: 'AMP_NODE',
    category: 'MULTIPLIER',
    rarity: 'COMMON',
    price: RARITY_PRICES.COMMON,
    color: '#FF2A85',
    symbol: '▲',
    name: { en: 'Amp Node', ko: '증폭 노드' },
    desc: {
      en: '+1.5 Mult. Forwards pulse straight.',
      ko: '배수 +1.5. 펄스를 직진 통과시킵니다.',
    },
  },
  PRISM_SPLIT: {
    id: 'PRISM_SPLIT',
    category: 'SPLITTER',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#A855F7',
    symbol: '⑂',
    name: { en: 'Prism Splitter', ko: '프리즘 분배기' },
    desc: {
      en: 'Splits pulse 90 deg Left & Right.',
      ko: '들어온 펄스를 좌·우 90도 두 갈래로 분열시킵니다.',
    },
  },
  OVERCLOCK_X2: {
    id: 'OVERCLOCK_X2',
    category: 'EXPONENT',
    rarity: 'OVERCLOCK',
    price: RARITY_PRICES.OVERCLOCK,
    color: '#FF3B30',
    symbol: '×2',
    maxDurability: 2,
    name: { en: 'Overclock x2', ko: '오버클럭 ×2' },
    desc: {
      en: 'Multiplies total Mult by x2. Breaks after 2 triggers.',
      ko: '현재 총 배수를 ×2 증폭합니다. 2회 발동 시 파손됩니다.',
    },
  },
  ECHO_LOOP: {
    id: 'ECHO_LOOP',
    category: 'REPEATER',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#38BDF8',
    symbol: '↺',
    name: { en: 'Echo Repeater', ko: '에코 리피터' },
    desc: {
      en: '+10 Score. Forwards pulse & echoes back once per execution.',
      ko: '점수 +10. 펄스를 직진시키며 실행당 1회 반사 에코를 보냅니다.',
    },
  },
  SYNERGY_HUB: {
    id: 'SYNERGY_HUB',
    category: 'AURA',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#FFD000',
    symbol: '✦',
    name: { en: 'Synergy Hub', ko: '시너지 허브' },
    desc: {
      en: '+25 Score per orthogonally adjacent chip (incl. Core). Forwards pulse.',
      ko: '상하좌우 인접한 칩(코어 포함) 1개당 점수 +25. 펄스 직진.',
    },
  },
  CORNER_BOUNCE: {
    id: 'CORNER_BOUNCE',
    category: 'REDIRECTOR',
    rarity: 'COMMON',
    price: RARITY_PRICES.COMMON,
    color: '#22C55E',
    symbol: '↱',
    rotatable: true,
    name: { en: 'Corner Bounce', ko: '코너 반사경' },
    desc: {
      en: 'Turns pulse 90 deg CW (press R to flip CCW). +5 Score.',
      ko: '펄스를 시계 방향 90도 꺾습니다 (R키로 반시계 전환). 점수 +5.',
    },
  },
  QUANTUM_CAPACITOR: {
    id: 'QUANTUM_CAPACITOR',
    category: 'ACCUMULATOR',
    rarity: 'OVERCLOCK',
    price: RARITY_PRICES.OVERCLOCK,
    color: '#FFD000',
    symbol: '◎',
    name: { en: 'Quantum Capacitor', ko: '양자 축전기' },
    desc: {
      en: 'Absorbs pulses. On 3rd hit: +300 Score, x3 Mult & 4-way burst!',
      ko: '펄스를 저장합니다. 3회 충전 시 폭발: 점수 +300, 배수 ×3, 4방향 방출!',
    },
  },

  // === Phase 2 New 16 Synergy Chips ===
  TURBO_GEN: {
    id: 'TURBO_GEN',
    category: 'GENERATOR',
    rarity: 'COMMON',
    price: RARITY_PRICES.COMMON,
    color: '#00F0FF',
    symbol: '⚡⚡',
    name: { en: 'Turbo Generator', ko: '터보 발전기' },
    desc: {
      en: '+35 Score. Forwards pulse straight.',
      ko: '점수 +35. 펄스를 직진 통과시킵니다.',
    },
  },
  VOLT_SURGE: {
    id: 'VOLT_SURGE',
    category: 'GENERATOR',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#38BDF8',
    symbol: '⇅',
    name: { en: 'Volt Surge', ko: '볼트 서지' },
    desc: {
      en: '+20 Score; permanently gains +10 Score this Sector on every trigger.',
      ko: '점수 +20. 발동할 때마다 이번 섹터 동안 영구적으로 점수 +10 누적.',
    },
  },
  MULT_CORE: {
    id: 'MULT_CORE',
    category: 'MULTIPLIER',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#FF2A85',
    symbol: '◆',
    name: { en: 'Mult Core', ko: '멀티 코어' },
    desc: {
      en: '+3.0 Mult. Forwards pulse straight.',
      ko: '배수 +3.0. 펄스를 직진 통과시킵니다.',
    },
  },
  CHAIN_AMP: {
    id: 'CHAIN_AMP',
    category: 'MULTIPLIER',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#F472B6',
    symbol: '⛓',
    name: { en: 'Chain Amp', ko: '체인 증폭기' },
    desc: {
      en: '+0.6 Mult per 5 triggers fired in this execution. Forwards pulse.',
      ko: '이번 실행에서 누적 5회 발동당 배수 +0.6 추가. 펄스 직진.',
    },
  },
  CROSS_SPLIT: {
    id: 'CROSS_SPLIT',
    category: 'SPLITTER',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#A855F7',
    symbol: '✛',
    name: { en: 'Cross Splitter', ko: '크로스 분배기' },
    desc: {
      en: 'Splits pulse into 3 directions: Straight, Left & Right.',
      ko: '펄스를 직진·좌·우 3방향으로 동시 분열시킵니다.',
    },
  },
  MIRROR_WALL: {
    id: 'MIRROR_WALL',
    category: 'REDIRECTOR',
    rarity: 'COMMON',
    price: RARITY_PRICES.COMMON,
    color: '#22C55E',
    symbol: '⇄',
    name: { en: 'Mirror Wall', ko: '미러 월' },
    desc: {
      en: 'Reflects pulse 180 deg straight back. +15 Score.',
      ko: '들어온 펄스를 180도 정반대로 반사합니다. 점수 +15.',
    },
  },
  OVERCLOCK_X3: {
    id: 'OVERCLOCK_X3',
    category: 'EXPONENT',
    rarity: 'OVERCLOCK',
    price: RARITY_PRICES.OVERCLOCK,
    color: '#FF3B30',
    symbol: '×3',
    maxDurability: 1,
    name: { en: 'Overclock x3', ko: '오버클럭 ×3' },
    desc: {
      en: 'Multiplies total Mult by x3. Shatters after 1 trigger.',
      ko: '현재 총 배수를 ×3 폭증시킵니다. 1회 발동 후 즉시 파손됩니다.',
    },
  },
  GOLD_MINER: {
    id: 'GOLD_MINER',
    category: 'ECONOMY',
    rarity: 'COMMON',
    price: RARITY_PRICES.COMMON,
    color: '#FFD000',
    symbol: '¢',
    name: { en: 'Gold Miner', ko: '골드 마이너' },
    desc: {
      en: '+10 Score & +1 Credit (max +3¢ per chip/exec). Forwards pulse.',
      ko: '점수 +10 및 +1¢ 획득 (실행당 칩별 최대 +3¢). 펄스 직진.',
    },
  },
  GREED_AMP: {
    id: 'GREED_AMP',
    category: 'ECONOMY',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#FACC15',
    symbol: '◈',
    name: { en: 'Greed Amp', ko: '탐욕 증폭기' },
    desc: {
      en: '+0.4 Mult per 5 Credits currently held. Forwards pulse.',
      ko: '현재 보유 크레딧 5¢당 배수 +0.4 추가. 펄스 직진.',
    },
  },
  NOVA_HUB: {
    id: 'NOVA_HUB',
    category: 'AURA',
    rarity: 'OVERCLOCK',
    price: RARITY_PRICES.OVERCLOCK,
    color: '#FB7185',
    symbol: '✺',
    name: { en: 'Nova Hub', ko: '노바 허브' },
    desc: {
      en: '+0.9 Mult per orthogonally adjacent active chip (incl. Core). Forwards.',
      ko: '상하좌우 인접한 활성 칩(코어 포함) 1개당 배수 +0.9. 펄스 직진.',
    },
  },
  PHASE_WARP: {
    id: 'PHASE_WARP',
    category: 'REDIRECTOR',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#06B6D4',
    symbol: '⤿',
    name: { en: 'Phase Warp', ko: '위상 워프' },
    desc: {
      en: '+15 Score. Warps pulse out from the opposite grid border in same direction.',
      ko: '점수 +15. 펄스를 그리드 반대편 경계에서 같은 방향으로 워프 발사합니다.',
    },
  },
  TURBO_CAPACITOR: {
    id: 'TURBO_CAPACITOR',
    category: 'ACCUMULATOR',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#F59E0B',
    symbol: '◉',
    name: { en: 'Turbo Capacitor', ko: '터보 축전기' },
    desc: {
      en: 'Absorbs pulses. On 2nd hit: +120 Score, +4 Mult & emits Left/Right!',
      ko: '펄스를 저장합니다. 2회 충전 시 폭발: 점수 +120, 배수 +4, 좌우 방출!',
    },
  },
  OVERDRIVE_LINK: {
    id: 'OVERDRIVE_LINK',
    category: 'REPEATER',
    rarity: 'OVERCLOCK',
    price: RARITY_PRICES.OVERCLOCK,
    color: '#60A5FA',
    symbol: '✚',
    name: { en: 'Overdrive Link', ko: '오버드라이브 링크' },
    desc: {
      en: '+20 Score. Restores +1 durability to adjacent active chips (1/exec).',
      ko: '점수 +20. 실행당 1회 인접한 활성 칩들의 내구도를 +1 회복합니다.',
    },
  },
  ENTROPY_SIPHON: {
    id: 'ENTROPY_SIPHON',
    category: 'EXPONENT',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#EF4444',
    symbol: '☣',
    maxDurability: 3,
    name: { en: 'Entropy Siphon', ko: '엔트로피 사이펀' },
    desc: {
      en: '+120 Score & +2.5 Mult. Costs 1 durability (3 max). Forwards.',
      ko: '점수 +120 및 배수 +2.5. 내구도 1 소모 (최대 3). 펄스 직진.',
    },
  },
  LASER_FOCUS: {
    id: 'LASER_FOCUS',
    category: 'EXPONENT',
    rarity: 'RARE',
    price: RARITY_PRICES.RARE,
    color: '#EC4899',
    symbol: '⌖',
    name: { en: 'Laser Focus', ko: '레이저 포커스' },
    desc: {
      en: 'At step 15+: multiplies total Mult by x1.5; else +25 Score. Forwards.',
      ko: '15번째 발동 이후 총 배수 ×1.5 증폭 (미만 시 점수 +25). 펄스 직진.',
    },
  },
  OMEGA_CORE: {
    id: 'OMEGA_CORE',
    category: 'EXPONENT',
    rarity: 'OVERCLOCK',
    price: RARITY_PRICES.OVERCLOCK,
    color: '#FFD000',
    symbol: 'Ω',
    name: { en: 'Omega Core', ko: '오메가 코어' },
    desc: {
      en: '+100 Score & x1.5 Mult. 4-way burst on 1st hit/exec, then straight.',
      ko: '점수 +100 및 배수 ×1.5. 실행 첫 발동 시 4방향 방출, 이후 직진.',
    },
  },
};

export const ALL_CHIP_IDS = Object.keys(CHIP_DEFS) as ChipId[];

/**
 * Dynamic level-aware tooltip description so players immediately see MK-II / MK-III bonuses.
 */
export function getChipDescForLevel(
  chipId: ChipId,
  level: ChipLevel,
  lang: 'en' | 'ko'
): string {
  const baseDesc = CHIP_DEFS[chipId].desc[lang];
  if (level === 1) return baseDesc;
  const mulText = level === 2 ? '1.6x' : '2.5x';
  const expText = level === 2 ? '+0.5x' : '+1.0x';
  const durText = level === 2 ? '+1' : '+2';
  const def = CHIP_DEFS[chipId];
  const extras: string[] = [];

  if (def.category === 'EXPONENT' || chipId === 'QUANTUM_CAPACITOR') {
    extras.push(lang === 'en' ? `Mult Factor ${expText}` : `배수 계수 ${expText}`);
  }
  if (def.category === 'SPLITTER') {
    const bonus = level === 2 ? 15 : 35;
    extras.push(lang === 'en' ? `+${bonus} Bonus Score` : `보너스 점수 +${bonus}`);
  } else {
    extras.push(lang === 'en' ? `Base Effects ${mulText}` : `기본 효과 ${mulText}`);
  }
  if (def.maxDurability !== undefined) {
    extras.push(lang === 'en' ? `Max Dur ${durText}` : `최대 내구도 ${durText}`);
  }

  return `${baseDesc} [${levelBadge(level)}: ${extras.join(', ')}]`;
}

/**
 * Balanced 16-chip starting deck for a roguelike run (expand/upgrade/purge via Black Market Shop).
 */
export const STARTER_DECK_RECIPE: readonly ChipId[] = [
  'SPARK_GEN',
  'SPARK_GEN',
  'SPARK_GEN',
  'TURBO_GEN',
  'AMP_NODE',
  'AMP_NODE',
  'AMP_NODE',
  'CORNER_BOUNCE',
  'CORNER_BOUNCE',
  'MIRROR_WALL',
  'PRISM_SPLIT',
  'SYNERGY_HUB',
  'ECHO_LOOP',
  'GOLD_MINER',
  'OVERCLOCK_X2',
  'QUANTUM_CAPACITOR',
];
