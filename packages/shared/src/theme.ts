export type ThemeMode = 'light' | 'dark' | 'system';

export interface NoteifyPalette {
  mode: 'light' | 'dark';
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  bgSubtle: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentCoral: string;
  accentCoralHover: string;
  accentCoralSoft: string;
  accentSage: string;
  accentSageSoft: string;
  accentAmber: string;
  accentAmberSoft: string;
  danger: string;
  dangerSoft: string;
  shadowCard: string;
}

/**
 * Warm Editorial Light Palette — evolved from Noteify's original
 * Cream (#F7F4EF), Ink (#272522), Coral (#D97757), and Sage (#6E8B74).
 */
export const editorialLightPalette: NoteifyPalette = {
  mode: 'light',
  bgCanvas: '#F7F4EF',
  bgSurface: '#FFFDFA',
  bgElevated: '#FFFFFF',
  bgSubtle: '#EFEAE1',
  borderSubtle: '#E5DFD6',
  borderStrong: '#D2C9BC',
  textPrimary: '#272522',
  textSecondary: '#4E4A44',
  textMuted: '#77716A',
  accentCoral: '#D97757',
  accentCoralHover: '#C56445',
  accentCoralSoft: '#FAEBE5',
  accentSage: '#6E8B74',
  accentSageSoft: '#E7EFE9',
  accentAmber: '#C88A36',
  accentAmberSoft: '#F9F0DF',
  danger: '#B84A39',
  dangerSoft: '#F9E6E3',
  shadowCard: '0 10px 30px rgba(39, 37, 34, 0.06)',
};

/**
 * Warm Espresso Dark Palette — tactile editorial night theme
 * with zero cold blue/purple hues.
 */
export const editorialDarkPalette: NoteifyPalette = {
  mode: 'dark',
  bgCanvas: '#171513',
  bgSurface: '#221F1C',
  bgElevated: '#2B2723',
  bgSubtle: '#1D1A17',
  borderSubtle: '#332E2A',
  borderStrong: '#47403A',
  textPrimary: '#F5F1EB',
  textSecondary: '#CFC8BE',
  textMuted: '#9E968B',
  accentCoral: '#E48667',
  accentCoralHover: '#EE9679',
  accentCoralSoft: '#38251F',
  accentSage: '#84A68B',
  accentSageSoft: '#212D24',
  accentAmber: '#DDA04B',
  accentAmberSoft: '#352A1B',
  danger: '#E06C5A',
  dangerSoft: '#38201D',
  shadowCard: '0 14px 36px rgba(0, 0, 0, 0.36)',
};

export const CATEGORY_SWATCHES = [
  '#D97757', // Warm Coral
  '#6E8B74', // Editorial Sage
  '#C88A36', // Ochre Amber
  '#5B7B8C', // Slate Teal
  '#9C6B56', // Terracotta Sienna
  '#7D7463', // Warm Stone
] as const;

export const PRIORITY_META = {
  low: { label: 'Low', tone: 'muted' },
  medium: { label: 'Medium', tone: 'sage' },
  high: { label: 'High', tone: 'amber' },
  urgent: { label: 'Urgent', tone: 'coral' },
} as const;
