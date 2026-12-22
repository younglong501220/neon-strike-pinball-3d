// 畫質設定：自動（太卡就往下降）／高／中／低。偏好存在 localStorage。
export type QualityPref = 'auto' | 'high' | 'medium' | 'low';
export type QualityLevel = 'high' | 'medium' | 'low';

export const QUALITY_OPTIONS: { id: QualityPref; name: string; desc: string }[] = [
  { id: 'auto', name: '自動', desc: '先用合適的畫質，太卡就自動降低' },
  { id: 'high', name: '高', desc: '最清楚，有影子' },
  { id: 'medium', name: '中', desc: '解析度稍低，影子較粗' },
  { id: 'low', name: '低', desc: '最省電，沒有影子' }
];

export const QUALITY_NAME: Record<QualityLevel, string> = { high: '高', medium: '中', low: '低' };

const PREF_KEY = 'neon-strike-3d-save-v1:quality';
const AUTO_KEY = 'neon-strike-3d-save-v1:quality-auto-level';

export function loadQualityPref(): QualityPref {
  try {
    const v = localStorage.getItem(PREF_KEY);
    if (v === 'auto' || v === 'high' || v === 'medium' || v === 'low') return v;
  } catch {
    // 讀不到就用自動
  }
  return 'auto';
}

export function saveQualityPref(q: QualityPref) {
  try {
    localStorage.setItem(PREF_KEY, q);
  } catch {
    // 無法存就算了
  }
}

export function isTouchDevice(): boolean {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

export function defaultAutoLevel(): QualityLevel {
  return isTouchDevice() ? 'medium' : 'high';
}

/** 自動模式的起點：記得上次自動降到哪；沒有紀錄時手機用中、電腦用高。
 *  scope：比較吃效能的外觀自己記一份，不會連帶把其他檯面的畫質也降低 */
export function autoStartLevel(scope = ''): QualityLevel {
  try {
    const v = localStorage.getItem(AUTO_KEY + scope);
    if (v === 'high' || v === 'medium' || v === 'low') return v;
  } catch {
    // 沒有紀錄
  }
  return defaultAutoLevel();
}

export function saveAutoLevel(l: QualityLevel, scope = '') {
  try {
    localStorage.setItem(AUTO_KEY + scope, l);
  } catch {
    // 無法存就算了
  }
}

export function levelSettings(l: QualityLevel) {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  switch (l) {
    case 'high':
      return { pixelRatio: Math.min(dpr, 2), shadows: true, shadowMap: 2048 };
    case 'medium':
      return { pixelRatio: Math.min(dpr, 1.5), shadows: true, shadowMap: 1024 };
    default:
      return { pixelRatio: Math.min(dpr, 1), shadows: false, shadowMap: 1024 };
  }
}
