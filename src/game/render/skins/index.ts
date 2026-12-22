import type { Skin } from './kit';
import { neonCitySkin } from './neonCity';
import { spaceStationSkin } from './spaceStation';
import { deepSeaSkin } from './deepSea';
import { lavaTempleSkin } from './lavaTemple';
import { hauntedCastleSkin } from './hauntedCastle';
import { jungleSkin } from './jungle';
import { iceFieldSkin } from './iceField';
import { steamFactorySkin } from './steamFactory';

/** 有新版外觀的檯面 */
export const SKINS: Record<string, Skin> = {
  'neon-city': neonCitySkin,
  'space-station': spaceStationSkin,
  'deep-sea': deepSeaSkin,
  'lava-temple': lavaTempleSkin,
  'haunted-castle': hauntedCastleSkin,
  jungle: jungleSkin,
  'ice-field': iceFieldSkin,
  'steam-factory': steamFactorySkin
};
