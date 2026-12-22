import type * as THREE from 'three';
import type { TableDef } from '../tables/types';
import type { Simulation } from '../sim/Simulation';
import { TableRenderer } from './TableRenderer';
import { SkinRenderer } from './SkinRenderer';
import { SKINS } from './skins';

// 哪張檯面用哪種外觀。有新版的檯面可以在設定裡切回原版比較，每張各記各的。
export type Look = 'new' | 'classic';

// 霓虹都市最早上線，沿用當時的存檔名稱
const key = (id: string) => 'neon-strike-3d-save-v1:' + (id === 'neon-city' ? 'neon-city-look' : 'look-' + id);

export const hasNewLook = (tableId: string) => tableId in SKINS;

export function loadLook(tableId: string): Look {
  try {
    return localStorage.getItem(key(tableId)) === 'classic' ? 'classic' : 'new';
  } catch {
    return 'new';
  }
}

export function saveLook(tableId: string, look: Look) {
  try {
    localStorage.setItem(key(tableId), look);
  } catch {
    // 無法存就算了
  }
}

export function createView(def: TableDef, sim: Simulation, renderer: THREE.WebGLRenderer, lowQuality: boolean, look: Look): TableRenderer {
  const view = look === 'new' && hasNewLook(def.id) ? new SkinRenderer(def, sim) : new TableRenderer(def, sim);
  view.build(renderer, lowQuality);
  return view;
}
