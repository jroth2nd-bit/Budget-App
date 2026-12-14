import { curriculum } from './bjjCurriculum';
import { validateBjjData } from './bjjData.js';
import type { BeltTheme } from './bjjTypes';

export const BJJ_LOCAL_KEY = 'milestone-bjj-local-v1';
export { positions, techniqueTypes, validVideoUrl } from './bjjData.js';
export type BjjMove = {
  id: string;
  name: string;
  position: string;
  type: string;
  notes: string;
  links: { label: string; url: string }[];
  blackLotus: boolean;
  lastReviewed: string;
  source: string;
};
export type BjjData = {
  version: 1;
  belt: BeltTheme;
  stripes: number;
  promotionDate: string;
  moves: BjjMove[];
};
export const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
export function parseBjjBackup(raw: string): BjjData {
  return validateBjjData(JSON.parse(raw));
}
export function initialBjjData(): BjjData {
  return {
    version: 1, belt: 'white', stripes: 0, promotionDate: '',
    moves: curriculum.map((entry, index) => ({
      ...entry, links: entry.links.map(link => ({ ...link })), id: `curriculum-${index + 1}`, blackLotus: true, lastReviewed: '',
    })),
  };
}
export function reviewQueue(moves: BjjMove[]) {
  return [...moves].sort((a, b) => {
    if (!a.lastReviewed && b.lastReviewed) return -1;
    if (a.lastReviewed && !b.lastReviewed) return 1;
    return a.lastReviewed.localeCompare(b.lastReviewed) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}
