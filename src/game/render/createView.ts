import type * as THREE from 'three';
import type { TableDef } from '../tables/types';
import type { Simulation } from '../sim/Simulation';
import { TableRenderer } from './TableRenderer';
import { NeonCityRenderer } from './NeonCityRenderer';

// 哪張檯面用哪種外觀。目前只有霓虹都市有新版，可以在設定裡切回原版比較。
export type Look = 'new' | 'classic';

const KEY = 'neon-strike-3d-save-v1:neon-city-look';

export const hasNewLook = (tableId: string) => tableId === 'neon-city';

export function loadLook(): Look {
  try {
    return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'new';
  } catch {
    return 'new';
  }
}

export function saveLook(look: Look) {
  try {
    localStorage.setItem(KEY, look);
  } catch {
    // 無法存就算了
  }
}

export function createView(def: TableDef, sim: Simulation, renderer: THREE.WebGLRenderer, lowQuality: boolean, look: Look): TableRenderer {
  const view = look === 'new' && hasNewLook(def.id) ? new NeonCityRenderer(def, sim) : new TableRenderer(def, sim);
  view.build(renderer, lowQuality);
  return view;
}
