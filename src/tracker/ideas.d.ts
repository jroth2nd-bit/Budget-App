import type { Extensions, JSONContent } from '@tiptap/core';
import '@tiptap/starter-kit';

export type Idea = { id: string; type: 'prompt' | 'tracker'; title: string; date: string; completed: boolean; notes: JSONContent };
export const ideaExtensions: Extensions;
export function validateIdeas(value: unknown): Idea[];
