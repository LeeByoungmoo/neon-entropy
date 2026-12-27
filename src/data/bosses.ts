import { BossDef, BossId } from '../engine/types';

export const OMEGA_SHIELD_TRIGGERS = 20;

export const BOSS_DEFS: Record<BossId, BossDef> = {
  FIREWALL_LOCK: {
    id: 'FIREWALL_LOCK',
    symbol: '🔒',
    color: '#FF3B30',
    name: { en: 'FIREWALL LOCK', ko: '방화벽 봉쇄' },
    desc: {
      en: '4 symmetric outer tiles are locked with crimson hazard firewalls.',
      ko: '대칭 외곽 타일 4칸이 방화벽으로 영구 봉쇄됩니다.',
    },
  },
  BURNT_CIRCUIT: {
    id: 'BURNT_CIRCUIT',
    symbol: '🔥',
    color: '#F97316',
    name: { en: 'BURNT CIRCUIT', ko: '회로 소손' },
    desc: {
      en: 'Shattered chips permanently lock their tile for the rest of the Sector.',
      ko: '파손된 칩 자리가 이번 섹터 동안 봉쇄되어 덮어쓸 수 없습니다.',
    },
  },
  ENTROPY_TAX: {
    id: 'ENTROPY_TAX',
    symbol: '⚖',
    color: '#FACC15',
    name: { en: 'ENTROPY TAX', ko: '엔트로피 징수' },
    desc: {
      en: 'Each chip placed costs 1¢ (if at 0¢, free placement inflicts -15% Base Score).',
      ko: '칩 배치당 1¢ 소모 (0¢ 시 무료 배치 대신 해당 실행 기본 점수 -15%).',
    },
  },
  SIGNAL_DAMPENER: {
    id: 'SIGNAL_DAMPENER',
    symbol: '⇣',
    color: '#A855F7',
    name: { en: 'SIGNAL DAMPENER', ko: '신호 감쇠기' },
    desc: {
      en: 'Hard pulse cap squeezed to 90 steps this Sector (+60 with Superconductor).',
      ko: '이번 섹터 최대 발동 상한이 90스텝으로 제한됩니다 (초전도체 보유 시 +60).',
    },
  },
  CORE_THROTTLE: {
    id: 'CORE_THROTTLE',
    symbol: '⇕',
    color: '#38BDF8',
    name: { en: 'CORE THROTTLE', ko: '코어 축 교란' },
    desc: {
      en: 'Core only fires N/S on odd Charges and E/W on even Charges.',
      ko: '홀수 실행엔 상/하(N·S), 짝수 실행엔 좌/우(E·W) 2방향만 발사됩니다.',
    },
  },
  STATIC_INTERFERENCE: {
    id: 'STATIC_INTERFERENCE',
    symbol: '⚡',
    color: '#EC4899',
    name: { en: 'STATIC INTERFERENCE', ko: '정전기 간섭' },
    desc: {
      en: 'Maximum 2 chip placements allowed per Charge instead of 3.',
      ko: '실행당 칩 배치 가능 횟수가 3개에서 2개로 제한됩니다.',
    },
  },
  OVERHEAT_LIMIT: {
    id: 'OVERHEAT_LIMIT',
    symbol: '🌡',
    color: '#EF4444',
    name: { en: 'OVERHEAT LIMIT', ko: '과열 압축' },
    desc: {
      en: 'Mult gained above 10x is halved: 10 + (Mult - 10) × 0.5.',
      ko: '10배수를 초과하는 배수 증가량이 절반으로 압축됩니다.',
    },
  },
  OMEGA_FIREWALL: {
    id: 'OMEGA_FIREWALL',
    symbol: '☠',
    color: '#FFD000',
    name: { en: 'OMEGA FIREWALL', ko: '오메가 방화벽' },
    desc: {
      en: 'Final Boss: Locks all 4 corners, 1.35x Quota & 20-hit Shield before scoring starts!',
      ko: '최종 보스: 4개 모서리 봉쇄, 할당량 1.35배, 초반 20히트 방어막 파괴 후 점수 누적!',
    },
  },
};

export const ALL_BOSS_IDS = Object.keys(BOSS_DEFS) as BossId[];
export const REGULAR_BOSS_IDS: BossId[] = ALL_BOSS_IDS.filter(
  (id) => id !== 'OMEGA_FIREWALL'
);

export function getInitialLockedTilesForBoss(bossId: BossId | null): string[] {
  if (bossId === 'FIREWALL_LOCK') {
    return ['1,0', '3,0', '1,4', '3,4'];
  }
  if (bossId === 'OMEGA_FIREWALL') {
    return ['0,0', '4,0', '0,4', '4,4'];
  }
  return [];
}
