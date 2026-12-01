export type ChoreCompletion = { id: string; date: string };
export type Chore = { id: string; title: string; description: string; notes: string; dueDate: string | null; recurring: boolean; reminderDays: number | null; completions: ChoreCompletion[] };
export function validateChores(value: unknown, legacy?: boolean): Chore[];
export function lastChoreCompletion(chore: Chore): string | null;
export function choreDueDay(chore: Chore): number | null;
export function choreDueStatus(chore: Chore, today: string): string | null;
export function sortedPrioritizedChores(chores: Chore[]): Chore[];
export function daysSinceChore(date: string, today: string): number;
