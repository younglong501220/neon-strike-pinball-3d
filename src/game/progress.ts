// 存檔：累計紀錄與成就。每局結束時更新一次。
import type { GameMode, GameStats } from './rules/Rules';
import { TABLES } from './tables';

const KEY = 'neon-strike-3d-save-v1:profile';

export interface Profile {
  games: number;
  totalScore: number;
  tablesPlayed: string[];
  wizardTables: string[];
  unlocked: Record<string, number>; // 成就 id → 達成時間
}

export interface GameResult {
  tableId: string;
  mode: GameMode;
  score: number;
  stats: GameStats;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  test: (r: GameResult, p: Profile) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-coin', name: '初次投幣', desc: '玩完第一局', test: () => true },
  { id: 'score-250k', name: '暖身完畢', desc: '單局 250,000 分', test: (r) => r.score >= 250_000 },
  { id: 'score-1m', name: '百萬玩家', desc: '單局 1,000,000 分', test: (r) => r.score >= 1_000_000 },
  { id: 'score-3m', name: '霓虹傳說', desc: '單局 3,000,000 分', test: (r) => r.score >= 3_000_000 },
  { id: 'classic-500k', name: '經典之王', desc: '經典模式單局 500,000 分', test: (r) => r.mode === 'classic' && r.score >= 500_000 },
  { id: 'ramp-10', name: '坡道高手', desc: '單局上坡道 10 次', test: (r) => r.stats.ramps >= 10 },
  { id: 'combo-5', name: '連擊大師', desc: '單局連擊到 ×5', test: (r) => r.stats.bestCombo >= 5 },
  { id: 'mult-5', name: '獎勵全滿', desc: '獎勵倍數升到 5×', test: (r) => r.stats.maxMultiplier >= 5 },
  { id: 'multiball', name: '多球狂歡', desc: '開啟一次多球', test: (r) => r.stats.multiballs >= 1 },
  { id: 'jackpot-3', name: '大獎連發', desc: '單局拿到 3 次大獎', test: (r) => r.stats.jackpots >= 3 },
  { id: 'super-jackpot', name: '超級大獎', desc: '拿到一次超級大獎', test: (r) => r.stats.superJackpots >= 1 },
  { id: 'missions-3', name: '任務新手', desc: '一局完成 3 個任務', test: (r) => r.stats.missionsDone >= 3 },
  { id: 'wizard', name: '終極挑戰', desc: '進入一次終極任務', test: (r) => r.stats.wizards >= 1 },
  { id: 'wizard-all', name: '八方巔峰', desc: '八張檯面都進入過終極任務', test: (_r, p) => TABLES.every((t) => p.wizardTables.includes(t.id)) },
  { id: 'tables-all', name: '環遊八方', desc: '八張檯面都玩過', test: (_r, p) => TABLES.every((t) => p.tablesPlayed.includes(t.id)) },
  { id: 'games-20', name: '大型電玩常客', desc: '累計玩 20 局', test: (_r, p) => p.games >= 20 },
  { id: 'total-10m', name: '千萬累積', desc: '累計得分 10,000,000', test: (_r, p) => p.totalScore >= 10_000_000 }
];

function empty(): Profile {
  return { games: 0, totalScore: 0, tablesPlayed: [], wizardTables: [], unlocked: {} };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const p = JSON.parse(raw) as Partial<Profile>;
    return {
      games: Number(p.games) || 0,
      totalScore: Number(p.totalScore) || 0,
      tablesPlayed: Array.isArray(p.tablesPlayed) ? p.tablesPlayed : [],
      wizardTables: Array.isArray(p.wizardTables) ? p.wizardTables : [],
      unlocked: p.unlocked && typeof p.unlocked === 'object' ? p.unlocked : {}
    };
  } catch {
    return empty();
  }
}

function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // 無法存檔時略過
  }
}

/** 記錄一局，回傳這局新解鎖的成就 */
export function recordGame(r: GameResult): Achievement[] {
  const p = loadProfile();
  p.games += 1;
  p.totalScore += r.score;
  if (!p.tablesPlayed.includes(r.tableId)) p.tablesPlayed.push(r.tableId);
  if (r.stats.wizards > 0 && !p.wizardTables.includes(r.tableId)) p.wizardTables.push(r.tableId);
  const fresh: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (p.unlocked[a.id]) continue;
    if (a.test(r, p)) {
      p.unlocked[a.id] = Date.now();
      fresh.push(a);
    }
  }
  saveProfile(p);
  return fresh;
}

export function readHighScore(prefix: string, tableId: string, mode: GameMode): number {
  try {
    return Number(localStorage.getItem(`${prefix}hi-${tableId}-${mode}`)) || 0;
  } catch {
    return 0;
  }
}
