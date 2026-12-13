import { useEffect, useState } from 'react';
import { curriculum } from './bjjCurriculum';
import type { BeltTheme } from './bjjTypes';

export const BJJ_LOCAL_KEY = 'milestone-bjj-local-v1';
export const positions = [
  'Standing', 'Guard — bottom', 'Guard — top', 'Half guard — bottom', 'Half guard — top',
  'Side control — bottom', 'Side control — top', 'Mount — bottom', 'Mount — top',
  'North-south — bottom', 'North-south — top', 'Back control — attacking', 'Back control — defending',
  'Turtle — bottom', 'Turtle — top', 'Knee-on-belly — bottom', 'Knee-on-belly — top',
  'Solo / Not applicable',
];
export const techniqueTypes = [
  'Submission', 'Escape', 'Sweep', 'Takedown', 'Guard pass', 'Reversal', 'Transition',
  'Control', 'Defense', 'Guard retention / recovery', 'Setup', 'Movement / Drill',
  'Grip / Tie', 'Striking', 'Self-defense',
];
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
export type BjjSnapshot = { raw: string | null; data: BjjData | null; error: string };

const belts = ['white', 'blue', 'purple', 'brown', 'black'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (value: string) => {
  if (!datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
export const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function validVideoUrl(value: string) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}
function validateData(value: unknown): BjjData {
  if (!isObject(value) || value.version !== 1 || typeof value.belt !== 'string' || !belts.includes(value.belt) ||
      typeof value.stripes !== 'number' || !Number.isInteger(value.stripes) || value.stripes < 0 || value.stripes > 4 ||
      typeof value.promotionDate !== 'string' || (value.promotionDate !== '' && !isDate(value.promotionDate)) || !Array.isArray(value.moves)) {
    throw new Error('The saved BJJ data is invalid.');
  }
  const ids = new Set<string>();
  for (const move of value.moves) {
    if (!isObject(move) || typeof move.id !== 'string' || !move.id || ids.has(move.id) ||
        typeof move.name !== 'string' || !move.name.trim() || typeof move.position !== 'string' ||
        (move.position !== '' && !positions.includes(move.position)) ||
        typeof move.type !== 'string' || !techniqueTypes.includes(move.type) ||
        typeof move.notes !== 'string' || typeof move.source !== 'string' || typeof move.blackLotus !== 'boolean' ||
        typeof move.lastReviewed !== 'string' || (move.lastReviewed !== '' && !isDate(move.lastReviewed)) ||
        !Array.isArray(move.links) || !move.links.every((link: unknown) =>
          isObject(link) && typeof link.label === 'string' && typeof link.url === 'string' && validVideoUrl(link.url))) {
      throw new Error('A saved BJJ move is invalid.');
    }
    ids.add(move.id);
  }
  return value as BjjData;
}
export function parseBjjBackup(raw: string): BjjData {
  return validateData(JSON.parse(raw));
}
export function initialBjjData(): BjjData {
  return {
    version: 1, belt: 'white', stripes: 0, promotionDate: '',
    moves: curriculum.map((entry, index) => ({
      ...entry, links: entry.links.map(link => ({ ...link })), id: `curriculum-${index + 1}`, blackLotus: true, lastReviewed: '',
    })),
  };
}
export function readBjjData(): BjjSnapshot {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(BJJ_LOCAL_KEY);
    return { raw, data: raw === null ? initialBjjData() : parseBjjBackup(raw), error: '' };
  } catch (error) {
    return { raw, data: null, error: `Could not load local BJJ data: ${error instanceof Error ? error.message : String(error)}. Existing data was not replaced.` };
  }
}
export function saveBjjData(expected: string | null, data: BjjData): void {
  if (localStorage.getItem(BJJ_LOCAL_KEY) !== expected) throw new Error('BJJ data changed in another tab. Reload before saving.');
  const raw = JSON.stringify(validateData(data));
  localStorage.setItem(BJJ_LOCAL_KEY, raw);
  window.dispatchEvent(new Event('bjj-local-change'));
}
export function useBjjLocal(): BjjSnapshot {
  const [snapshot, setSnapshot] = useState(readBjjData);
  useEffect(() => {
    const refresh = () => setSnapshot(readBjjData());
    const storage = (event: StorageEvent) => { if (event.key === BJJ_LOCAL_KEY || event.key === null) refresh(); };
    window.addEventListener('bjj-local-change', refresh);
    window.addEventListener('storage', storage);
    return () => { window.removeEventListener('bjj-local-change', refresh); window.removeEventListener('storage', storage); };
  }, []);
  return snapshot;
}
export function reviewQueue(moves: BjjMove[]) {
  return [...moves].sort((a, b) => {
    if (!a.lastReviewed && b.lastReviewed) return -1;
    if (a.lastReviewed && !b.lastReviewed) return 1;
    return a.lastReviewed.localeCompare(b.lastReviewed) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}
