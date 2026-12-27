import { RelicDef, RelicId, RelicRarity } from '../engine/types';

export const MAX_RELICS = 5;

export const RELIC_PRICES: Record<RelicRarity, number> = {
  RARE: 8,
  OVERCLOCK: 13,
};

export const RELIC_DEFS: Record<RelicId, RelicDef> = {
  TESLA_COIL: {
    id: 'TESLA_COIL',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#00F0FF',
    symbol: '⌁',
    name: { en: 'Tesla Coil', ko: '테슬라 코일' },
    desc: {
      en: 'Every 5th pulse trigger in an execution grants +40 Score.',
      ko: '실행 중 5번째 발동마다 점수 +40을 추가로 획득합니다.',
    },
  },
  SUPERCONDUCTOR: {
    id: 'SUPERCONDUCTOR',
    rarity: 'OVERCLOCK',
    price: RELIC_PRICES.OVERCLOCK,
    color: '#38BDF8',
    symbol: '∞',
    name: { en: 'Superconductor', ko: '초전도체' },
    desc: {
      en: 'Raises simulation cap by +60 (200→260) and adds +0.2 Mult per step past step 40.',
      ko: '시뮬레이션 스텝 상한 +60 (200→260), 40스텝 이후 매 발동마다 배수 +0.2.',
    },
  },
  GLASS_CANNON: {
    id: 'GLASS_CANNON',
    rarity: 'OVERCLOCK',
    price: RELIC_PRICES.OVERCLOCK,
    color: '#FF3B30',
    symbol: '◈',
    name: { en: 'Glass Cannon', ko: '유리 대포' },
    desc: {
      en: 'Multiply final execution output by x1.75, but start every Sector with -1 Charge (min 2).',
      ko: '최종 실행 출력을 ×1.75 증폭하지만 매 섹터 실행 횟수 -1 (최소 2회).',
    },
  },
  QUANTUM_MIRROR: {
    id: 'QUANTUM_MIRROR',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#A855F7',
    symbol: '❖',
    name: { en: 'Quantum Mirror', ko: '양자 거울' },
    desc: {
      en: 'The first OVERCLOCK rarity chip triggered each execution fires TWICE.',
      ko: '매 실행에서 처음 발동하는 오버클럭 등급 칩의 효과가 2회 연속 적용됩니다.',
    },
  },
  CRYPTO_MINER: {
    id: 'CRYPTO_MINER',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#FFD000',
    symbol: '₿',
    name: { en: 'Crypto Miner', ko: '크립토 마이너' },
    desc: {
      en: 'Interest cap increases to +10¢, and every 10¢ held grants +1.0 starting Mult.',
      ko: '이자 상한 +10¢로 증가, 보유 크레딧 10¢당 실행 시작 배수 +1.0.',
    },
  },
  REPAIR_NANITES: {
    id: 'REPAIR_NANITES',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#22C55E',
    symbol: '✚',
    name: { en: 'Repair Nanites', ko: '복구 나노봇' },
    desc: {
      en: 'All durability-limited chips gain +1 max durability when placed.',
      ko: '내구도 제한 칩을 배치할 때 최대 내구도가 +1 증가합니다.',
    },
  },
  OVERLOAD_CORE: {
    id: 'OVERLOAD_CORE',
    rarity: 'OVERCLOCK',
    price: RELIC_PRICES.OVERCLOCK,
    color: '#FF2A85',
    symbol: '✹',
    name: { en: 'Overload Core', ko: '과부하 코어' },
    desc: {
      en: 'Core Source emits a 2nd wave on the final Charge of each Sector (8 pulses!).',
      ko: '매 섹터 마지막 실행 시 중앙 코어가 2연속 펄스(최대 8발)를 방출합니다!',
    },
  },
  PRISM_ENGINE: {
    id: 'PRISM_ENGINE',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#C084FC',
    symbol: '△',
    name: { en: 'Prism Engine', ko: '프리즘 엔진' },
    desc: {
      en: 'Every PRISM_SPLIT or CROSS_SPLIT trigger also adds +1.2 Mult.',
      ko: '프리즘/크로스 분배기가 발동할 때마다 배수 +1.2를 추가합니다.',
    },
  },
  VOID_BATTERY: {
    id: 'VOID_BATTERY',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#60A5FA',
    symbol: '▢',
    name: { en: 'Void Battery', ko: '공허 배터리' },
    desc: {
      en: 'Each empty tile left on the 5x5 grid at execution grants +12 starting Score.',
      ko: '실행 시점 5×5 그리드에 남아 있는 빈 칸 1개당 기본 점수 +12.',
    },
  },
  GOLDEN_LOOP: {
    id: 'GOLDEN_LOOP',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#FACC15',
    symbol: '◎',
    name: { en: 'Golden Loop', ko: '골든 루프' },
    desc: {
      en: 'Hitting 25+ triggers in a single execution awards +3¢ immediately (1/Charge).',
      ko: '단일 실행에서 25회 이상 발동 시 즉시 +3¢ 획득 (실행당 1회).',
    },
  },
  WARP_DRIVE: {
    id: 'WARP_DRIVE',
    rarity: 'RARE',
    price: RELIC_PRICES.RARE,
    color: '#06B6D4',
    symbol: '⤾',
    name: { en: 'Warp Drive', ko: '워프 드라이브' },
    desc: {
      en: 'Every CORNER_BOUNCE, MIRROR_WALL, or PHASE_WARP trigger adds +0.8 Mult.',
      ko: '코너 반사경·미러 월·위상 워프가 발동할 때마다 배수 +0.8 추가.',
    },
  },
  SINGULARITY_LENS: {
    id: 'SINGULARITY_LENS',
    rarity: 'OVERCLOCK',
    price: RELIC_PRICES.OVERCLOCK,
    color: '#FFD000',
    symbol: '◉',
    name: { en: 'Singularity Lens', ko: '특이점 렌즈' },
    desc: {
      en: 'If an execution reaches Mult >= 20, multiply final output by an additional x2.0!',
      ko: '실행 중 최종 배수가 20x 이상이면 최종 출력을 추가로 ×2.0 폭증시킵니다!',
    },
  },
};

export const ALL_RELIC_IDS = Object.keys(RELIC_DEFS) as RelicId[];
