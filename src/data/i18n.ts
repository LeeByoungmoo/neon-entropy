import { ChipCategory, ChipRarity, Lang, NodeType, RelicRarity } from '../engine/types';

export interface I18nDict {
  title: string;
  subtitle: string;
  ante: string;
  sector: string;
  quota: string;
  credits: string;
  score: string;
  mult: string;
  output: string;
  charges: string;
  placements: string;
  deck: string;
  deckViewer: string;
  execute: string;
  executing: string;
  undo: string;
  rotate: string;
  reset: string;
  menuBtn: string;
  shareBtn: string;
  crtOn: string;
  crtLite: string;
  soundOn: string;
  soundOff: string;
  handTitle: string;
  handHint: string;
  coreName: string;
  coreDesc: string;
  cw: string;
  ccw: string;
  durability: string;
  shattered: string;
  lockedTile: string;
  stepCapBanner: string;
  bestRun: string;
  seedLabel: string;
  dailyBadge: string;
  // Title Screen
  titleTagline: string;
  continueRunBtn: string;
  newStandardBtn: string;
  dailyChallengeBtn: string;
  dailyTodayLabel: string;
  dailyBestLabel: string;
  totalRunsLabel: string;
  // Relics / Boss / Contracts
  relicBarLabel: string;
  relicEmptyHint: string;
  bossWarningTag: string;
  omegaShieldLabel: string;
  contractOfferTag: string;
  contractAcceptBtn: string;
  contractDismissBtn: string;
  contractActiveTag: string;
  bossRelicDraftTitle: string;
  bossRelicDraftSub: string;
  bossRelicPickBtn: string;
  bossRelicSkipBtn: string;
  // Live Trajectory Preview
  estPath: string;
  estHits: string;
  estPts: string;
  estBlindPts: string;
  estQuotaBreach: string;
  estLoopCap: string;
  // Node Labels
  nodeLabel: Record<NodeType, string>;
  // Overlays & Payout
  sectorBreachedTitle: string;
  sectorBreachedSub: string;
  enterShopBtn: string;
  claimBossRelicBtn: string;
  nextSectorBtn: string;
  runVictoryTitle: string;
  runVictorySub: string;
  continueEndlessBtn: string;
  newRunBtn: string;
  defeatTitle: string;
  defeatSub: string;
  retryBtn: string;
  finalOutputLabel: string;
  peakComboLabel: string;
  totalRunScoreLabel: string;
  payoutBase: string;
  payoutCharges: string;
  payoutInterest: string;
  payoutCombat: string;
  payoutContract: string;
  payoutTotal: string;
  // Share Card
  downloadPngBtn: string;
  copySummaryBtn: string;
  copiedToast: string;
  pngSavedToast: string;
  // Monetization & Ads (v1.1)
  watchAdReviveBtn: string;
  watchAdShopBoostBtn: string;
  adBoostClaimed: string;
  reviveSuccessToast: string;
  adSkippedToast: string;
  shopBoostSuccessToast: string;
  supportDevBtn: string;
  adBreakBanner: string;
  testAdsPill: string;
  // Black Market Shop
  shopTitle: string;
  shopSub: string;
  shopStock: string;
  shopRelicShelf: string;
  shopRelicFull: string;
  shopBuy: string;
  shopSold: string;
  shopReroll: string;
  shopFreeTag: string;
  shopUpgradeBay: string;
  shopPurgeProtocol: string;
  shopBackToStock: string;
  shopSelectUpgrade: string;
  shopSelectPurge: string;
  shopMaxLevel: string;
  shopMinDeckWarn: string;
  shopNotEnoughCredits: string;
  shopPurchased: string;
  shopUpgraded: string;
  shopPurged: string;
  shopNextPreview: string;
  shopInterestHint: string;
  deckModalTitle: string;
  deckModalSub: string;
  closeBtn: string;
  // Feedback toasts
  noPlacementsLeft: string;
  cellOccupied: string;
  cellLocked: string;
  coreProtected: string;
  needChipOrExecute: string;
  // Rarities & Categories
  rarity: Record<ChipRarity, string>;
  relicRarity: Record<RelicRarity, string>;
  category: Record<ChipCategory, string>;
}

export const I18N: Record<Lang, I18nDict> = {
  en: {
    title: 'NEON ENTROPY',
    subtitle: 'OVERCLOCK',
    ante: 'ANTE',
    sector: 'SECTOR',
    quota: 'QUOTA',
    credits: 'CREDITS',
    score: 'BASE',
    mult: 'MULT',
    output: 'OUTPUT',
    charges: 'CHARGES',
    placements: 'SLOTS',
    deck: 'DRAW',
    deckViewer: 'DECK',
    execute: 'EXECUTE',
    executing: 'SIMULATING...',
    undo: 'UNDO',
    rotate: 'ROTATE [R]',
    reset: 'NEW RUN',
    menuBtn: 'MENU',
    shareBtn: 'SHARE',
    crtOn: 'CRT: ON',
    crtLite: 'CRT: LITE',
    soundOn: 'SFX ON',
    soundOff: 'MUTED',
    handTitle: 'CIRCUIT HAND',
    handHint: 'Drag or tap chip -> preview live neon trajectory -> place (max 3/charge). [R] rotates.',
    coreName: 'QUANTUM CORE',
    coreDesc: 'Immutable center source. Fires 4-way pulses (N, E, S, W) on [EXECUTE].',
    cw: 'CW 90°',
    ccw: 'CCW 90°',
    durability: 'DUR',
    shattered: 'SHATTERED',
    lockedTile: 'FIREWALL LOCKED',
    stepCapBanner: 'OVERCLOCK LOOP CAP REACHED!',
    bestRun: 'BEST',
    seedLabel: 'SEED',
    dailyBadge: 'DAILY',
    titleTagline: 'Cyber-Noir Circuit Synergy Deckbuilder Roguelike · v1.1',
    continueRunBtn: 'CONTINUE RUN',
    newStandardBtn: 'NEW STANDARD RUN',
    dailyChallengeBtn: 'DAILY CHALLENGE',
    dailyTodayLabel: 'TODAY',
    dailyBestLabel: 'DAILY BEST',
    totalRunsLabel: 'RUNS',
    relicBarLabel: 'RELICS',
    relicEmptyHint: 'No Relics equipped — clear Ante Bosses or visit the Black Market.',
    bossWarningTag: 'BOSS FIREWALL',
    omegaShieldLabel: 'OMEGA SHIELD',
    contractOfferTag: 'CORRUPTED CONTRACT',
    contractAcceptBtn: 'ACCEPT CONTRACT',
    contractDismissBtn: 'IGNORE',
    contractActiveTag: 'CONTRACT ACTIVE',
    bossRelicDraftTitle: 'BOSS BREACHED — SELECT 1 RELIC',
    bossRelicDraftSub: 'Choose a passive game-breaking Relic to permanently amplify your circuit.',
    bossRelicPickBtn: 'EQUIP RELIC',
    bossRelicSkipBtn: 'SKIP (+6¢)',
    estPath: 'EST. PATH',
    estHits: 'HITS',
    estPts: 'PTS',
    estBlindPts: 'BLIND ???',
    estQuotaBreach: 'QUOTA BREACH!',
    estLoopCap: 'LOOP CAP!',
    nodeLabel: {
      STANDARD: 'NODE A · STANDARD',
      HEAVY: 'NODE B · HEAVY',
      ELITE: 'NODE C · BOSS',
    },
    sectorBreachedTitle: 'SECTOR BREACHED',
    sectorBreachedSub: 'Quota shattered! Collect your Credits and upgrade in the Black Market.',
    enterShopBtn: 'BLACK MARKET SHOP →',
    claimBossRelicBtn: 'CLAIM BOSS RELIC →',
    nextSectorBtn: 'NEXT SECTOR →',
    runVictoryTitle: 'ANTE 8 OVERCLOCKED!',
    runVictorySub: 'All 24 Sectors & Omega Firewall breached! Enter Endless Overclock or share your build.',
    continueEndlessBtn: 'ENDLESS SHOP → ANTE 9',
    newRunBtn: 'NEW RUN',
    defeatTitle: 'ENTROPY OVERLOAD',
    defeatSub: 'Charges depleted before reaching Sector Quota.',
    retryBtn: 'RETRY RUN',
    finalOutputLabel: 'SECTOR OUTPUT',
    peakComboLabel: 'PEAK EXECUTION',
    totalRunScoreLabel: 'TOTAL RUN SCORE',
    payoutBase: 'Sector Reward',
    payoutCharges: 'Unused Charges (+2¢ ea)',
    payoutInterest: 'Interest Bonus',
    payoutCombat: 'In-Combat Credits (Miner/Loop)',
    payoutContract: 'Corrupted Contract Bonus',
    payoutTotal: 'Shop Payout',
    downloadPngBtn: 'DOWNLOAD PNG CARD',
    copySummaryBtn: 'COPY TEXT SUMMARY',
    copiedToast: 'Run summary copied to clipboard!',
    pngSavedToast: '1200×630 Share Card PNG downloaded!',
    watchAdReviveBtn: 'WATCH AD: EMERGENCY +1 CHARGE (1/RUN)',
    watchAdShopBoostBtn: 'WATCH AD: +3¢ & FREE REROLL',
    adBoostClaimed: 'SPONSORED BOOST CLAIMED',
    reviveSuccessToast: 'OVERCLOCK REVIVE! +1 EMERGENCY CHARGE!',
    adSkippedToast: 'Ad not completed — no reward granted.',
    shopBoostSuccessToast: '+3¢ & Free Shop Reroll activated!',
    supportDevBtn: '♥ SUPPORT DEV',
    adBreakBanner: 'AD BREAK IN PROGRESS...',
    testAdsPill: 'TEST ADS',
    shopTitle: 'BLACK MARKET TERMINAL',
    shopSub: 'Acquire chips & passive Relics, upgrade to MK-III, or purge weak modules.',
    shopStock: 'AVAILABLE CHIP STOCK',
    shopRelicShelf: 'RELIC SHELF (MAX 5)',
    shopRelicFull: 'RELIC SLOTS FULL',
    shopBuy: 'BUY',
    shopSold: 'SOLD',
    shopReroll: 'REROLL',
    shopFreeTag: 'FREE',
    shopUpgradeBay: 'UPGRADE BAY',
    shopPurgeProtocol: 'PURGE PROTOCOL',
    shopBackToStock: '← BACK TO STOCK',
    shopSelectUpgrade: 'Select an owned chip to upgrade (MK-I→II: 6¢, MK-II→III: 10¢)',
    shopSelectPurge: 'Select an owned chip to permanently remove from your Deck',
    shopMaxLevel: 'MAX MK-III',
    shopMinDeckWarn: 'Deck cannot drop below 5 chips.',
    shopNotEnoughCredits: 'Not enough Credits!',
    shopPurchased: 'Acquired!',
    shopUpgraded: 'Upgraded!',
    shopPurged: 'Purged from Deck.',
    shopNextPreview: 'NEXT TARGET',
    shopInterestHint: 'Interest: +1¢ / 5¢',
    deckModalTitle: 'CIRCUIT DECK MANIFEST',
    deckModalSub: 'All chips owned in this run (sorted by MK level & rarity)',
    closeBtn: 'CLOSE',
    noPlacementsLeft: '0 placements left this charge — hit [EXECUTE]!',
    cellOccupied: 'Tile occupied by an active chip.',
    cellLocked: 'Tile locked by Firewall / Contract!',
    coreProtected: 'Quantum Core (2,2) is immutable.',
    needChipOrExecute: 'Hover or tap any chip, Relic, or Boss banner to inspect effects.',
    rarity: {
      COMMON: 'COMMON',
      RARE: 'RARE',
      OVERCLOCK: 'OVERCLOCK',
    },
    relicRarity: {
      RARE: 'RARE RELIC',
      OVERCLOCK: 'OVERCLOCK RELIC',
    },
    category: {
      GENERATOR: 'GENERATOR',
      MULTIPLIER: 'MULTIPLIER',
      SPLITTER: 'SPLITTER',
      EXPONENT: 'EXPONENT',
      REPEATER: 'REPEATER',
      AURA: 'AURA',
      REDIRECTOR: 'REDIRECTOR',
      ACCUMULATOR: 'ACCUMULATOR',
      ECONOMY: 'ECONOMY',
    },
  },
  ko: {
    title: '네온 엔트로피',
    subtitle: '오버클럭',
    ante: '앤티',
    sector: '섹터',
    quota: '목표 할당량',
    credits: '크레딧',
    score: '기본 점수',
    mult: '배수',
    output: '최종 출력',
    charges: '실행 횟수',
    placements: '배치 가능',
    deck: '드로우',
    deckViewer: '덱 보기',
    execute: '실행 (EXECUTE)',
    executing: '펄스 연산 중...',
    undo: '되돌리기',
    rotate: '회전 [R]',
    reset: '새 런',
    menuBtn: '메뉴',
    shareBtn: '공유',
    crtOn: 'CRT: ON',
    crtLite: 'CRT: 라이트',
    soundOn: '사운드 ON',
    soundOff: '음소거',
    handTitle: '회로 칩 핸드',
    handHint: '칩을 드래그하거나 탭해 실시간 네온 궤적을 확인하고 배치하세요 (턴당 최대 3개). [R] 회전.',
    coreName: '양자 코어',
    coreDesc: '중앙 고정 발진기. [실행] 시 상·하·좌·우 4방향으로 에너지 펄스를 방출합니다.',
    cw: '시계 90°',
    ccw: '반시계 90°',
    durability: '내구도',
    shattered: '파손됨',
    lockedTile: '방화벽 봉쇄',
    stepCapBanner: '오버클럭 무한루프 상한 도달!',
    bestRun: '최고 기록',
    seedLabel: '시드',
    dailyBadge: '데일리',
    titleTagline: '사이버-누아르 회로 시너지 덱빌더 로그라이크 · v1.1',
    continueRunBtn: '이어하기',
    newStandardBtn: '새 스탠다드 런',
    dailyChallengeBtn: '데일리 챌린지',
    dailyTodayLabel: '오늘',
    dailyBestLabel: '오늘 최고',
    totalRunsLabel: '총 런',
    relicBarLabel: '유물',
    relicEmptyHint: '장착된 유물 없음 — 보스 돌파 또는 암시장 상점에서 획득하세요.',
    bossWarningTag: '보스 방화벽',
    omegaShieldLabel: '오메가 실드',
    contractOfferTag: '손상 계약 제안',
    contractAcceptBtn: '계약 수락',
    contractDismissBtn: '거절',
    contractActiveTag: '계약 발효 중',
    bossRelicDraftTitle: '보스 돌파 — 무료 유물 1종 선택',
    bossRelicDraftSub: '회로를 영구적으로 강화할 패시브 유물 1개를 선택하세요.',
    bossRelicPickBtn: '유물 장착',
    bossRelicSkipBtn: '건너뛰기 (+6¢)',
    estPath: '예상 경로',
    estHits: '히트',
    estPts: '점',
    estBlindPts: '블라인드 ???',
    estQuotaBreach: '할당량 돌파!',
    estLoopCap: '루프 상한!',
    nodeLabel: {
      STANDARD: '노드 A · 표준',
      HEAVY: '노드 B · 중량',
      ELITE: '노드 C · 보스',
    },
    sectorBreachedTitle: '섹터 돌파 완료',
    sectorBreachedSub: '할당량을 초과 달성했습니다! 보상을 정산하고 암시장 상점으로 이동하세요.',
    enterShopBtn: '암시장 상점 입장 →',
    claimBossRelicBtn: '보스 유물 보상 선택 →',
    nextSectorBtn: '다음 섹터 출격 →',
    runVictoryTitle: '앤티 8 최종 오버클럭!',
    runVictorySub: '24개 전 섹터와 오메가 방화벽을 돌파했습니다! 엔드리스에 도전하거나 빌드를 공유하세요.',
    continueEndlessBtn: '엔드리스 상점 → 앤티 9',
    newRunBtn: '새 런 시작',
    defeatTitle: '엔트로피 과부하',
    defeatSub: '할당량을 채우기 전에 실행 횟수가 모두 소진되었습니다.',
    retryBtn: '다시 도전',
    finalOutputLabel: '섹터 누적 출력',
    peakComboLabel: '최대 단일 출력',
    totalRunScoreLabel: '총 런 점수',
    payoutBase: '섹터 기본 보상',
    payoutCharges: '잔여 실행 보너스 (+2¢/회)',
    payoutInterest: '이자 보너스',
    payoutCombat: '전투 중 획득 크레딧',
    payoutContract: '손상 계약 보상',
    payoutTotal: '상점 정산 보상',
    downloadPngBtn: 'PNG 공유 카드 저장',
    copySummaryBtn: '요약 텍스트 복사',
    copiedToast: '런 요약이 클립보드에 복사되었습니다!',
    pngSavedToast: '1200×630 PNG 공유 카드가 다운로드되었습니다!',
    watchAdReviveBtn: '광고 보고 긴급 부활 (+1 차지 · 런당 1회)',
    watchAdShopBoostBtn: '광고 보고 +3¢ & 무료 리롤',
    adBoostClaimed: '스폰서 부스트 수령 완료',
    reviveSuccessToast: '긴급 오버클럭 부활! +1 차지 복구!',
    adSkippedToast: '광고가 완료되지 않아 보상이 지급되지 않았습니다.',
    shopBoostSuccessToast: '+3¢ 및 무료 리롤이 적용되었습니다!',
    supportDevBtn: '♥ 개발자 후원',
    adBreakBanner: '광고 재생 중...',
    testAdsPill: '테스트 광고',
    shopTitle: '암시장 터미널 (BLACK MARKET)',
    shopSub: '시너지 칩·패시브 유물 구매, MK-III 업그레이드, 칩 제거로 덱을 완성하세요.',
    shopStock: '입고된 칩 목록',
    shopRelicShelf: '유물 진열대 (최대 5개)',
    shopRelicFull: '유물 슬롯 가득 참',
    shopBuy: '구매',
    shopSold: '판매됨',
    shopReroll: '리롤',
    shopFreeTag: '무료',
    shopUpgradeBay: '업그레이드 베이',
    shopPurgeProtocol: '칩 제거 (덱 압축)',
    shopBackToStock: '← 상점 목록으로',
    shopSelectUpgrade: '업그레이드할 보유 칩 선택 (MK-I→II: 6¢, MK-II→III: 10¢)',
    shopSelectPurge: '덱에서 영구 삭제할 보유 칩 선택',
    shopMaxLevel: '최대 MK-III',
    shopMinDeckWarn: '덱은 최소 5장 이상 유지해야 합니다.',
    shopNotEnoughCredits: '크레딧이 부족합니다!',
    shopPurchased: '획득 완료!',
    shopUpgraded: '업그레이드 완료!',
    shopPurged: '덱에서 영구 제거되었습니다.',
    shopNextPreview: '다음 목표',
    shopInterestHint: '이자: 5¢당 +1¢',
    deckModalTitle: '보유 회로 덱 목록',
    deckModalSub: '현재 런에서 보유 중인 전체 칩 (MK 등급 및 희귀도 순)',
    closeBtn: '닫기',
    noPlacementsLeft: '이번 실행의 배치 횟수를 모두 사용했습니다 — [실행]을 누르세요!',
    cellOccupied: '이미 활성 칩이 배치된 칸입니다.',
    cellLocked: '방화벽/계약으로 봉쇄된 타일입니다!',
    coreProtected: '중앙 양자 코어(2,2)는 변경할 수 없습니다.',
    needChipOrExecute: '칩·유물·보스 배너에 마우스를 올리거나 탭하면 상세 효과를 볼 수 있습니다.',
    rarity: {
      COMMON: '일반',
      RARE: '희귀',
      OVERCLOCK: '오버클럭',
    },
    relicRarity: {
      RARE: '희귀 유물',
      OVERCLOCK: '오버클럭 유물',
    },
    category: {
      GENERATOR: '발전기',
      MULTIPLIER: '증폭기',
      SPLITTER: '분배기',
      EXPONENT: '지수 증폭',
      REPEATER: '반사 에코',
      AURA: '오라',
      REDIRECTOR: '반사경',
      ACCUMULATOR: '축전기',
      ECONOMY: '경제',
    },
  },
};

export function getDict(lang: Lang): I18nDict {
  return I18N[lang];
}

/**
 * AAA Exponential & Compact Number Formatter:
 * 950 -> "950"
 * 1,250 -> "1.25K"
 * 4,820,000 -> "4.82M"
 * 1,240,000,000 -> "1.24B"
 * 3.5e12+ -> "3.50e12"
 */
export function formatScore(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${abs.toExponential(2).replace('+', '')}`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}${(abs / 1e3).toFixed(2)}K`;
  return Math.round(value).toLocaleString('en-US');
}

export function formatMult(mult: number): string {
  if (!Number.isFinite(mult)) return '1x';
  if (mult >= 1e6) return `${mult.toExponential(2).replace('+', '')}x`;
  if (mult >= 1000) return `${(mult / 1000).toFixed(2)}Kx`;
  return `${Number(mult.toFixed(2))}x`;
}
