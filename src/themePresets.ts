export const THEME_STORAGE_KEY = 'milestone-theme-preset';

export const themePresets = [
  { id: 'command-deck', name: 'Command Deck', description: 'The current dark starfield theme.' },
] as const;

export type ThemePresetId = (typeof themePresets)[number]['id'];
export const defaultThemePreset: ThemePresetId = 'command-deck';

export function isThemePresetId(value: string): value is ThemePresetId {
  return themePresets.some(preset => preset.id === value);
}

export type ThemePreference = { id: ThemePresetId; notice: string | null };

export function readThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === null) return { id: defaultThemePreset, notice: null };
    if (isThemePresetId(saved)) return { id: saved, notice: null };
    return {
      id: defaultThemePreset,
      notice: 'The saved theme is not available in this version. Command Deck is shown instead; applying a theme will replace the saved preference.',
    };
  } catch {
    return { id: defaultThemePreset, notice: 'Could not read the theme preference from this browser. Command Deck is shown instead.' };
  }
}
