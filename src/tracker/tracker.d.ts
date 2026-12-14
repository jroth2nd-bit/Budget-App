import type { WeightData } from './weight.js';
import type { Book, ReadingData } from './books.js';
import type { StoicData } from './stoic.js';
import type { Idea } from './ideas.js';
import type { Chore } from './chores.js';
import type { BjjData } from './bjjLocal';

export type MercyHistoryEntry = {
  id: string;
  createdAt: string;
  kind: 'shard' | 'soul';
  source: string;
  rarity: string;
  quantity: number;
  rank?: number;
};

export type DemonLordRecord = {
  date: string;
  difficulties: Record<string, {
    chests: number;
    books: number;
    epicBooks: number | null;
    sacred: number;
    void: number;
    ancient: number;
  }>;
};

export type ChampionBuild = {
  id: string;
  name: string;
  statuses: {
    blessing: number | null;
    books: string;
    masteries: string;
    gear: string;
    glyphs: string;
    relic: string;
  };
  notes: string;
};

export type BjjSkill = {
  id: string;
  name: string;
  type: string;
  positions: string[];
  description: string;
  link: string;
  practice: 'unset' | 'not_yet' | 'learning' | 'sometimes' | 'consistently';
  live: 'unset' | 'not_yet' | 'learning' | 'sometimes' | 'consistently';
  preference: 'unset' | 'low' | 'medium' | 'high';
  mastered: boolean;
  workOnNext: boolean;
};

export type BjjDailyReview = {
  lastResetDate: string | null;
  reviewedSkillIds: string[];
};

export type BjjMoveReference = { skillId: string; name: string };
export type BjjClassNote = { id: string; date: string; notes: string; moves: BjjMoveReference[] };
export type BjjRollNote = { id: string; date: string; partner: string; notes: string; strategy: string; moves: (BjjMoveReference & { result: 'attempted' | 'landed' })[] };

export type TrackerState = {
  version: number;
  entries: MercyHistoryEntry[];
  clanBoss: DemonLordRecord[];
  champions: ChampionBuild[];
  bjj: { belt: string; stripes: number; skills: BjjSkill[]; trackedSkillIds: string[]; blackLotusSkillIds: string[]; classNotes: BjjClassNote[]; rollNotes: BjjRollNote[]; dailySkillReview: BjjDailyReview };
  bjjLibrary: BjjData | null;
  weight: WeightData;
  books: Book[];
  reading: ReadingData;
  ideas: Idea[];
  chores: Chore[];
  stoic: StoicData;
  [key: string]: unknown;
};

declare const tracker: {
  emptyState(): TrackerState;
  validateState(value: unknown): TrackerState;
  bjjConfidence(skill: BjjSkill): number | null;
  bjjLearningPriorities(skills: BjjSkill[], blackLotusSkillIds?: string[]): { skill: BjjSkill; confidence: number | null }[];
  buildCompletion(statuses: ChampionBuild['statuses']): { complete: number; applicable: number; percentage: number };
  clanRewardSeries(records: DemonLordRecord[], today: string, days: number, difficulty?: string, reward?: string): { date: string; value: number | null }[];
  rules: Record<string, Record<string, { threshold: number; base: number; increment: number }>>;
  calculate(state: TrackerState): { counters: Record<string, Record<string, { known: boolean; count: number }>> };
  nextChance(rule: { threshold: number; base: number; increment: number }, count: number): number;
  getTodaySkillReview(bjj: TrackerState['bjj'], today: string): BjjSkill | null;
  markSkillReviewedToday(bjj: TrackerState['bjj'], skillId: string, today: string): TrackerState['bjj'];
  getBjjReviewProgress(bjj: TrackerState['bjj'], today: string): { reviewed: number; total: number };
};
export default tracker;
