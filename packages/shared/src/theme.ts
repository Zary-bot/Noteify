import type { ColorThemeId, FontFamilyId, FontSizeId } from './schemas';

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
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  shadowCard: string;
}

/**
 * Ivory Green (#E4EBD2) & Gold Light Palette — Noteify v2.3 default theme.
 */
export const ivoryGoldLightPalette: NoteifyPalette = {
  mode: 'light',
  bgCanvas: '#E4EBD2',
  bgSurface: '#F0F4E4',
  bgElevated: '#F9FBF3',
  bgSubtle: '#D6E0BC',
  borderSubtle: '#C5D2A8',
  borderStrong: '#A6B984',
  textPrimary: '#173B23',
  textSecondary: '#2F5239',
  textMuted: '#5C7461',
  accentCoral: '#C48F28',
  accentCoralHover: '#AD7B1D',
  accentCoralSoft: '#F3E6C4',
  accentSage: '#1B5E32',
  accentSageSoft: '#D1E5D6',
  accentAmber: '#B97B16',
  accentAmberSoft: '#F5E8C8',
  warning: '#B97B16',
  warningSoft: '#F5E8C8',
  danger: '#B84035',
  dangerSoft: '#F5DCD8',
  shadowCard: '0 10px 30px rgba(23, 59, 35, 0.08)',
};

/**
 * Forest-Obsidian & Warm Gold Dark Palette — Noteify v2.3 default dark theme.
 */
export const ivoryGoldDarkPalette: NoteifyPalette = {
  mode: 'dark',
  bgCanvas: '#101A14',
  bgSurface: '#18271E',
  bgElevated: '#213529',
  bgSubtle: '#213529',
  borderSubtle: '#2A4033',
  borderStrong: '#3B5746',
  textPrimary: '#ECF2DC',
  textSecondary: '#C2D1B8',
  textMuted: '#8CA18A',
  accentCoral: '#DDA73C',
  accentCoralHover: '#E8B854',
  accentCoralSoft: '#3B2F17',
  accentSage: '#4EA870',
  accentSageSoft: '#1B3626',
  accentAmber: '#E5A93B',
  accentAmberSoft: '#3A2D15',
  warning: '#E5A93B',
  warningSoft: '#3A2D15',
  danger: '#E36B5E',
  dangerSoft: '#3B1F1C',
  shadowCard: '0 14px 36px rgba(0, 0, 0, 0.42)',
};

/**
 * Warm Editorial Light Palette — classic Cream (#F7F4EF), Ink (#272522), Coral (#D97757), and Sage (#6E8B74).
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
  warning: '#C88A36',
  warningSoft: '#F9F0DF',
  danger: '#B84A39',
  dangerSoft: '#F9E6E3',
  shadowCard: '0 10px 30px rgba(39, 37, 34, 0.06)',
};

/**
 * Warm Espresso Dark Palette — classic editorial night theme.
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
  warning: '#DDA04B',
  warningSoft: '#352A1B',
  danger: '#E06C5A',
  dangerSoft: '#38201D',
  shadowCard: '0 14px 36px rgba(0, 0, 0, 0.36)',
};

export const oceanSlateLightPalette: NoteifyPalette = {
  mode: 'light',
  bgCanvas: '#E8EFF5',
  bgSurface: '#F3F7FB',
  bgElevated: '#FFFFFF',
  bgSubtle: '#DCE6F0',
  borderSubtle: '#C8D6E5',
  borderStrong: '#A5B9CE',
  textPrimary: '#13283C',
  textSecondary: '#304961',
  textMuted: '#5D748B',
  accentCoral: '#2563EB',
  accentCoralHover: '#1D4ED8',
  accentCoralSoft: '#DBEAFE',
  accentSage: '#0F766E',
  accentSageSoft: '#CCFBF1',
  accentAmber: '#B45309',
  accentAmberSoft: '#FEF3C7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#C2413B',
  dangerSoft: '#FDE2E1',
  shadowCard: '0 10px 30px rgba(19, 40, 60, 0.08)',
};

export const oceanSlateDarkPalette: NoteifyPalette = {
  mode: 'dark',
  bgCanvas: '#0E1722',
  bgSurface: '#152232',
  bgElevated: '#1D2E42',
  bgSubtle: '#1A2A3D',
  borderSubtle: '#263B54',
  borderStrong: '#385272',
  textPrimary: '#EAF2FA',
  textSecondary: '#BDCEE0',
  textMuted: '#849BB3',
  accentCoral: '#60A5FA',
  accentCoralHover: '#7CB8FC',
  accentCoralSoft: '#19304D',
  accentSage: '#2DD4BF',
  accentSageSoft: '#133536',
  accentAmber: '#F59E0B',
  accentAmberSoft: '#3A2B12',
  warning: '#F59E0B',
  warningSoft: '#3A2B12',
  danger: '#F87171',
  dangerSoft: '#3B1D22',
  shadowCard: '0 14px 36px rgba(0, 0, 0, 0.42)',
};

export const roseLinenLightPalette: NoteifyPalette = {
  mode: 'light',
  bgCanvas: '#F6ECEE',
  bgSurface: '#FCF6F7',
  bgElevated: '#FFFFFF',
  bgSubtle: '#ECDFE2',
  borderSubtle: '#DFCBD0',
  borderStrong: '#C8AAB2',
  textPrimary: '#361B23',
  textSecondary: '#593640',
  textMuted: '#83606A',
  accentCoral: '#C44569',
  accentCoralHover: '#AA3657',
  accentCoralSoft: '#F9DDE5',
  accentSage: '#5C7C6B',
  accentSageSoft: '#E2EFE8',
  accentAmber: '#BD7B28',
  accentAmberSoft: '#F9ECD6',
  warning: '#BD7B28',
  warningSoft: '#F9ECD6',
  danger: '#B83B3B',
  dangerSoft: '#F9DFDF',
  shadowCard: '0 10px 30px rgba(54, 27, 35, 0.07)',
};

export const roseLinenDarkPalette: NoteifyPalette = {
  mode: 'dark',
  bgCanvas: '#1A1215',
  bgSurface: '#261A1E',
  bgElevated: '#322328',
  bgSubtle: '#2C1E23',
  borderSubtle: '#3E2B32',
  borderStrong: '#563D46',
  textPrimary: '#FAF0F3',
  textSecondary: '#D8C2C8',
  textMuted: '#A48891',
  accentCoral: '#E86F91',
  accentCoralHover: '#F088A5',
  accentCoralSoft: '#41202B',
  accentSage: '#78A88F',
  accentSageSoft: '#1E3128',
  accentAmber: '#E2A34B',
  accentAmberSoft: '#3A2B18',
  warning: '#E2A34B',
  warningSoft: '#3A2B18',
  danger: '#F06A6A',
  dangerSoft: '#3F1F21',
  shadowCard: '0 14px 36px rgba(0, 0, 0, 0.42)',
};

export const midnightJadeLightPalette: NoteifyPalette = {
  mode: 'light',
  bgCanvas: '#E2EFEA',
  bgSurface: '#EFF7F4',
  bgElevated: '#F8FCFA',
  bgSubtle: '#D1E5DE',
  borderSubtle: '#B8D4CA',
  borderStrong: '#93B9AC',
  textPrimary: '#0E2E26',
  textSecondary: '#274F45',
  textMuted: '#51746B',
  accentCoral: '#0F766E',
  accentCoralHover: '#0D5F59',
  accentCoralSoft: '#CBECE7',
  accentSage: '#C48F28',
  accentSageSoft: '#F3E8C8',
  accentAmber: '#B87A19',
  accentAmberSoft: '#F5E7C8',
  warning: '#B87A19',
  warningSoft: '#F5E7C8',
  danger: '#B84035',
  dangerSoft: '#F6DDD9',
  shadowCard: '0 10px 30px rgba(14, 46, 38, 0.08)',
};

export const midnightJadeDarkPalette: NoteifyPalette = {
  mode: 'dark',
  bgCanvas: '#0B1715',
  bgSurface: '#122421',
  bgElevated: '#1A332F',
  bgSubtle: '#172C29',
  borderSubtle: '#223E39',
  borderStrong: '#325851',
  textPrimary: '#E6F5F1',
  textSecondary: '#B9D6CE',
  textMuted: '#7EA198',
  accentCoral: '#2DD4BF',
  accentCoralHover: '#5EEAD4',
  accentCoralSoft: '#133935',
  accentSage: '#DDA73C',
  accentSageSoft: '#362B15',
  accentAmber: '#E5A93B',
  accentAmberSoft: '#3A2D15',
  warning: '#E5A93B',
  warningSoft: '#3A2D15',
  danger: '#E36B5E',
  dangerSoft: '#3B1F1C',
  shadowCard: '0 14px 36px rgba(0, 0, 0, 0.45)',
};

/**
 * Default light & dark palettes (Ivory Green & Gold).
 */
export const LIGHT_PALETTE: NoteifyPalette = ivoryGoldLightPalette;
export const DARK_PALETTE: NoteifyPalette = ivoryGoldDarkPalette;

export type PresetColorThemeId = Exclude<ColorThemeId, 'custom'>;

export const THEME_PALETTES: Record<
  PresetColorThemeId,
  { light: NoteifyPalette; dark: NoteifyPalette }
> = {
  'ivory-gold': {
    light: ivoryGoldLightPalette,
    dark: ivoryGoldDarkPalette,
  },
  'warm-editorial': {
    light: editorialLightPalette,
    dark: editorialDarkPalette,
  },
  'ocean-slate': {
    light: oceanSlateLightPalette,
    dark: oceanSlateDarkPalette,
  },
  'rose-linen': {
    light: roseLinenLightPalette,
    dark: roseLinenDarkPalette,
  },
  'midnight-jade': {
    light: midnightJadeLightPalette,
    dark: midnightJadeDarkPalette,
  },
};

export interface ColorThemeOption {
  id: ColorThemeId;
  label: string;
  description: string;
  previewCanvas: string;
  previewAccent: string;
  previewSecondary: string;
}

export const COLOR_THEME_OPTIONS: readonly ColorThemeOption[] = [
  {
    id: 'ivory-gold',
    label: 'Ivory & Gold',
    description: 'Ivory green canvas with rich gold & deep forest accents',
    previewCanvas: '#E4EBD2',
    previewAccent: '#C48F28',
    previewSecondary: '#1B5E32',
  },
  {
    id: 'warm-editorial',
    label: 'Warm Editorial',
    description: 'Warm cream paper with terracotta coral & sage',
    previewCanvas: '#F7F4EF',
    previewAccent: '#D97757',
    previewSecondary: '#6E8B74',
  },
  {
    id: 'ocean-slate',
    label: 'Ocean Slate',
    description: 'Crisp coastal mist with cobalt blue & seafoam teal',
    previewCanvas: '#E8EFF5',
    previewAccent: '#2563EB',
    previewSecondary: '#0F766E',
  },
  {
    id: 'rose-linen',
    label: 'Rose Linen',
    description: 'Soft blush linen with berry rose & eucalyptus',
    previewCanvas: '#F6ECEE',
    previewAccent: '#C44569',
    previewSecondary: '#5C7C6B',
  },
  {
    id: 'midnight-jade',
    label: 'Midnight Jade',
    description: 'Cool jade tint with emerald teal & warm gold',
    previewCanvas: '#E2EFEA',
    previewAccent: '#0F766E',
    previewSecondary: '#C48F28',
  },
  {
    id: 'custom',
    label: 'Custom Colors',
    description: 'Pick your own accent and background hex colors',
    previewCanvas: '#E4EBD2',
    previewAccent: '#C48F28',
    previewSecondary: '#1B5E32',
  },
] as const;

export const FONT_SIZE_SCALES: Record<FontSizeId, number> = {
  small: 0.9,
  medium: 1,
  large: 1.12,
  xlarge: 1.24,
};

export interface FontFamilyOption {
  id: FontFamilyId;
  label: string;
  description: string;
  webStack: string;
  iosFamily?: string;
  androidFamily?: string;
}

export const FONT_FAMILY_OPTIONS: readonly FontFamilyOption[] = [
  {
    id: 'system',
    label: 'System Default',
    description: 'Native platform UI typography',
    webStack:
      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    iosFamily: 'System',
    androidFamily: 'sans-serif',
  },
  {
    id: 'serif',
    label: 'Editorial Serif',
    description: 'Classic literary serif for calm reading',
    webStack: 'Georgia, Cambria, "Times New Roman", Times, serif',
    iosFamily: 'Georgia',
    androidFamily: 'serif',
  },
  {
    id: 'sans',
    label: 'Clean Sans',
    description: 'Crisp humanist geometric sans-serif',
    webStack: '"Plus Jakarta Sans", "Inter", "Helvetica Neue", Arial, sans-serif',
    iosFamily: 'Avenir Next',
    androidFamily: 'sans-serif-medium',
  },
  {
    id: 'mono',
    label: 'Monospace',
    description: 'Fixed-width precision for structured notes',
    webStack: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    iosFamily: 'Menlo',
    androidFamily: 'monospace',
  },
  {
    id: 'rounded',
    label: 'Soft Rounded',
    description: 'Friendly rounded letterforms',
    webStack:
      'ui-rounded, "SF Pro Rounded", "Nunito", "Quicksand", system-ui, sans-serif',
    iosFamily: 'AvenirNextRounded-Medium',
    androidFamily: 'sans-serif-light',
  },
] as const;

export interface FontSizeOption {
  id: FontSizeId;
  label: string;
  scale: number;
}

export const FONT_SIZE_OPTIONS: readonly FontSizeOption[] = [
  { id: 'small', label: 'Small', scale: FONT_SIZE_SCALES.small },
  { id: 'medium', label: 'Medium', scale: FONT_SIZE_SCALES.medium },
  { id: 'large', label: 'Large', scale: FONT_SIZE_SCALES.large },
  { id: 'xlarge', label: 'Extra Large', scale: FONT_SIZE_SCALES.xlarge },
] as const;

const HEX_SHORT_RE = /^#?([0-9a-fA-F]{3})$/;
const HEX_FULL_RE = /^#?([0-9a-fA-F]{6})$/;

export function normalizeHexColor(hex: string | null | undefined): string | null {
  if (!hex || typeof hex !== 'string') return null;
  const trimmed = hex.trim();
  const fullMatch = HEX_FULL_RE.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  const shortMatch = HEX_SHORT_RE.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

export function isValidHexColor(hex: string | null | undefined): boolean {
  return normalizeHexColor(hex) !== null;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    r1 * (1 - w) + r2 * w,
    g1 * (1 - w) + g2 * w,
    b1 * (1 - w) + b2 * w
  );
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Resolves the active NoteifyPalette for a given light/dark mode, preset theme,
 * and optional custom accent/background hex overrides (safely deriving soft & surface tints).
 */
export function resolveNoteifyPalette(
  mode: 'light' | 'dark',
  colorTheme: ColorThemeId = 'ivory-gold',
  customAccentColor?: string | null,
  customBackgroundColor?: string | null
): NoteifyPalette {
  const presetKey: PresetColorThemeId =
    colorTheme !== 'custom' && colorTheme in THEME_PALETTES
      ? colorTheme
      : 'ivory-gold';
  const base: NoteifyPalette = { ...THEME_PALETTES[presetKey][mode] };

  const customBg = normalizeHexColor(customBackgroundColor);
  if (customBg) {
    const isDarkBg = relativeLuminance(customBg) < 0.32;
    base.bgCanvas = customBg;
    if (isDarkBg) {
      base.bgSurface = mixHex(customBg, '#FFFFFF', 0.06);
      base.bgElevated = mixHex(customBg, '#FFFFFF', 0.12);
      base.bgSubtle = mixHex(customBg, '#FFFFFF', 0.09);
      base.borderSubtle = mixHex(customBg, '#FFFFFF', 0.16);
      base.borderStrong = mixHex(customBg, '#FFFFFF', 0.28);
      base.textPrimary = '#EFF4EA';
      base.textSecondary = '#C5D1BE';
      base.textMuted = '#8EA08B';
    } else {
      base.bgSurface = mixHex(customBg, '#FFFFFF', 0.45);
      base.bgElevated = mixHex(customBg, '#FFFFFF', 0.8);
      base.bgSubtle = mixHex(customBg, '#000000', 0.06);
      base.borderSubtle = mixHex(customBg, '#000000', 0.14);
      base.borderStrong = mixHex(customBg, '#000000', 0.26);
      base.textPrimary = '#172E20';
      base.textSecondary = '#314D3B';
      base.textMuted = '#5E7464';
    }
  }

  const customAccent = normalizeHexColor(customAccentColor);
  if (customAccent) {
    const isDarkSurface = relativeLuminance(base.bgCanvas) < 0.32;
    base.accentCoral = customAccent;
    base.accentCoralHover = isDarkSurface
      ? mixHex(customAccent, '#FFFFFF', 0.14)
      : mixHex(customAccent, '#000000', 0.14);
    base.accentCoralSoft = isDarkSurface
      ? mixHex(customAccent, base.bgCanvas, 0.78)
      : mixHex(customAccent, base.bgElevated, 0.82);
  }

  return base;
}

export const CATEGORY_SWATCHES = [
  '#C48F28', // Rich Gold
  '#1B5E32', // Deep Forest Green
  '#D97757', // Warm Coral
  '#2563EB', // Ocean Slate
  '#C44569', // Berry Rose
  '#5B7B8C', // Slate Teal
] as const;

export const PRIORITY_META = {
  low: { label: 'Low', tone: 'muted' },
  medium: { label: 'Medium', tone: 'sage' },
  high: { label: 'High', tone: 'amber' },
  urgent: { label: 'Urgent', tone: 'coral' },
} as const;
