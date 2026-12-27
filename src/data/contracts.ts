import { ContractDef, ContractId } from '../engine/types';

export const CONTRACT_DEFS: Record<ContractId, ContractDef> = {
  DARK_DEAL: {
    id: 'DARK_DEAL',
    symbol: '⛓',
    color: '#FF3B30',
    name: { en: 'DARK DEAL', ko: '암흑 거래' },
    penaltyDesc: {
      en: 'Lock 3 random outer tiles this Sector',
      ko: '이번 섹터 무작위 외곽 타일 3칸 봉쇄',
    },
    rewardDesc: {
      en: '+6¢ on clear',
      ko: '클리어 시 +6¢',
    },
  },
  SPEED_HACK: {
    id: 'SPEED_HACK',
    symbol: '⏩',
    color: '#FF2A85',
    name: { en: 'SPEED HACK', ko: '스피드 핵' },
    penaltyDesc: {
      en: '-1 Charge this Sector',
      ko: '이번 섹터 실행 횟수 -1',
    },
    rewardDesc: {
      en: '+8¢ & 1 Free Shop Reroll',
      ko: '+8¢ 및 다음 상점 무료 리롤 1회',
    },
  },
  FRAGILE_GRID: {
    id: 'FRAGILE_GRID',
    symbol: '◫',
    color: '#F59E0B',
    name: { en: 'FRAGILE GRID', ko: '취약 그리드' },
    penaltyDesc: {
      en: 'Max 2 placements per Charge',
      ko: '실행당 최대 2개 배치 제한',
    },
    rewardDesc: {
      en: '1 Free MK Upgrade in next Shop',
      ko: '다음 상점 무료 MK 업그레이드 1회',
    },
  },
  HIGH_STAKES: {
    id: 'HIGH_STAKES',
    symbol: '🎲',
    color: '#A855F7',
    name: { en: 'HIGH STAKES', ko: '하이 스테이크' },
    penaltyDesc: {
      en: '+35% Quota this Sector',
      ko: '이번 섹터 목표 할당량 +35%',
    },
    rewardDesc: {
      en: '+1 Random Relic (or +12¢ if full)',
      ko: '랜덤 유물 +1개 (가득 찬 경우 +12¢)',
    },
  },
  BLIND_PROTOCOL: {
    id: 'BLIND_PROTOCOL',
    symbol: '◉',
    color: '#38BDF8',
    name: { en: 'BLIND PROTOCOL', ko: '블라인드 프로토콜' },
    penaltyDesc: {
      en: 'Hide Live Score preview number (rays still show)',
      ko: '예상 점수 수치 숨김 (네온 궤적은 유지)',
    },
    rewardDesc: {
      en: '+7¢ on clear',
      ko: '클리어 시 +7¢',
    },
  },
  OVERCLOCK_SURGE: {
    id: 'OVERCLOCK_SURGE',
    symbol: '☢',
    color: '#FFD000',
    name: { en: 'OVERCLOCK SURGE', ko: '오버클럭 폭주' },
    penaltyDesc: {
      en: 'Durability chips lose +1 extra durability per hit',
      ko: '내구도 칩 발동 시 추가 내구도 -1 소모',
    },
    rewardDesc: {
      en: 'x1.5 Final Execution Output this Sector!',
      ko: '이번 섹터 최종 출력 ×1.5 증폭!',
    },
  },
};

export const ALL_CONTRACT_IDS = Object.keys(CONTRACT_DEFS) as ContractId[];

export const OUTER_RING_COORDS: readonly string[] = [
  '0,0', '1,0', '2,0', '3,0', '4,0',
  '4,1', '4,2', '4,3', '4,4',
  '3,4', '2,4', '1,4', '0,4',
  '0,3', '0,2', '0,1',
];
