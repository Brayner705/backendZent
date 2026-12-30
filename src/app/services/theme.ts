import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export const DEFAULT_BACKGROUND = '#0a1626';
export const DEFAULT_TEXT = '#86c7ed';

export type ThemeMode = 'dark' | 'light';

export interface ThemePreset {
  id: string;
  name: string;
  mode: ThemeMode;
  background: string;
  text: string;
}

/**
 * Temas predefinidos: todos tienen contraste AA (>= 4,5:1) entre el fondo y
 * el color de acento, y en los claros el acento también contrasta con blanco
 * para que los botones sean legibles.
 */
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'oceano',
    name: 'Océano',
    mode: 'dark',
    background: DEFAULT_BACKGROUND,
    text: DEFAULT_TEXT,
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda',
    mode: 'dark',
    background: '#08201c',
    text: '#7ee0c0',
  },
  {
    id: 'medianoche',
    name: 'Medianoche',
    mode: 'dark',
    background: '#100e24',
    text: '#bbb0ff',
  },
  {
    id: 'atardecer',
    name: 'Atardecer',
    mode: 'dark',
    background: '#22110f',
    text: '#ffa68a',
  },
  {
    id: 'grafito',
    name: 'Grafito',
    mode: 'dark',
    background: '#13161b',
    text: '#cbd6e2',
  },
  {
    id: 'brisa',
    name: 'Brisa',
    mode: 'light',
    background: '#eef4fb',
    text: '#17578f',
  },
  {
    id: 'menta',
    name: 'Menta',
    mode: 'light',
    background: '#edf7f3',
    text: '#0f6b5c',
  },
  {
    id: 'lavanda',
    name: 'Lavanda',
    mode: 'light',
    background: '#f4f2fb',
    text: '#5a3fc0',
  },
  {
    id: 'arena',
    name: 'Arena',
    mode: 'light',
    background: '#fbf3ec',
    text: '#9a4708',
  },
  {
    id: 'nube',
    name: 'Nube',
    mode: 'light',
    background: '#f3f5f8',
    text: '#2f4b6e',
  },
];

export interface ThemePalette {
  mode: ThemeMode;
  background: string;
  accent: string;
  accentEnd: string;
  onAccent: string;
  surface: string;
  surfaceRaised: string;
  textTitle: string;
  secondaryText: string;
  placeholder: string;
  border: string;
  borderStrong: string;
  accentSoft: string;
  accentSoftStrong: string;
  accentGlow: string;
  surfaceSoft: string;
  surfaceSoftTint: string;
  surfaceHover: string;
  surfaceStrong: string;
  inputBg: string;
  navBg: string;
  sheetBg: string;
  backdrop: string;
  overlay: string;
  shadow: string;
  shadowStrong: string;
  navShadow: string;
  success: string;
  successSoft: string;
  successBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  warning: string;
  warningSoft: string;
  focus: string;
  focusRing: string;
  scrollbar: string;
  switchTrack: string;
  switchKnob: string;
  track: string;
  authCardGradient: string;
  heroGradient: string;
  accentShadow: string;
  accentShadowStrong: string;
  chart2: string;
  chart3: string;
}

const HEX_PATTERN = /^#?[0-9a-f]{6}$/i;

const normalizeHex = (value: string, fallback: string): string => {
  const raw = String(value ?? '').trim();
  if (!HEX_PATTERN.test(raw)) return fallback;
  const digits = raw.replace('#', '').toLowerCase();
  return `#${digits}`;
};

const parseHex = (hex: string): [number, number, number] => {
  const value = normalizeHex(hex, '#000000').slice(1);
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
};

const toHex = (value: number) =>
  Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');

const mixHex = (first: string, second: string, ratio: number): string => {
  const a = parseHex(first);
  const b = parseHex(second);
  const amount = Math.max(0, Math.min(1, ratio));
  const channels = a.map((channel, index) => channel + (b[index] - channel) * amount);
  return `#${channels.map(toHex).join('')}`;
};

const withAlpha = (hex: string, alpha: number): string => {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const channelLuminance = (component: number) => {
  const value = component / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
};

/** Un fondo con luminancia alta se considera tema claro. */
export const isLightThemeBackground = (background: string): boolean => luminance(background) > 0.35;

/**
 * Construye todos los tokens visuales de la app a partir del color de fondo y
 * del color de acento. El resto de colores (superficies, bordes, textos y
 * estados) se derivan para que cada tema, oscuro o claro, se vea coherente.
 */
export const buildThemePalette = (
  rawBackground: string,
  rawAccent: string,
  forcedMode?: ThemeMode,
): ThemePalette => {
  const mode = forcedMode ?? (isLightThemeBackground(rawBackground) ? 'light' : 'dark');
  const fallbackBackground = mode === 'light' ? '#eef4fb' : DEFAULT_BACKGROUND;
  const fallbackAccent = mode === 'light' ? '#17578f' : DEFAULT_TEXT;
  const background = normalizeHex(rawBackground, fallbackBackground);
  const accent = normalizeHex(rawAccent, fallbackAccent);

  if (mode === 'light') {
    const accentEnd = mixHex(accent, '#000000', 0.16);
    return {
      mode,
      background,
      accent,
      accentEnd,
      onAccent: '#ffffff',
      surface: '#ffffff',
      surfaceRaised: '#ffffff',
      textTitle: '#0f1b2a',
      secondaryText: '#4a5b6e',
      placeholder: '#7b8a99',
      border: withAlpha(accent, 0.24),
      borderStrong: withAlpha(accent, 0.46),
      accentSoft: withAlpha(accent, 0.1),
      accentSoftStrong: withAlpha(accent, 0.18),
      accentGlow: withAlpha(accent, 0.1),
      surfaceSoft: 'rgba(15, 27, 42, 0.035)',
      surfaceSoftTint: 'rgba(15, 27, 42, 0.025)',
      surfaceHover: 'rgba(15, 27, 42, 0.06)',
      surfaceStrong: 'rgba(15, 27, 42, 0.09)',
      inputBg: 'rgba(15, 27, 42, 0.04)',
      navBg: 'rgba(255, 255, 255, 0.9)',
      sheetBg: 'rgba(255, 255, 255, 0.98)',
      backdrop: 'rgba(15, 27, 42, 0.35)',
      overlay: 'rgba(240, 245, 250, 0.78)',
      shadow: '0 18px 40px rgba(15, 27, 42, 0.12)',
      shadowStrong: '0 24px 60px rgba(15, 27, 42, 0.2)',
      navShadow: '0 14px 36px rgba(15, 27, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
      success: '#0f7a55',
      successSoft: 'rgba(15, 122, 85, 0.12)',
      successBorder: 'rgba(15, 122, 85, 0.35)',
      danger: '#c62828',
      dangerSoft: 'rgba(198, 40, 40, 0.1)',
      dangerBorder: 'rgba(198, 40, 40, 0.35)',
      warning: '#9a5b00',
      warningSoft: 'rgba(154, 91, 0, 0.12)',
      focus: '#17578f',
      focusRing: withAlpha(accent, 0.18),
      scrollbar: withAlpha(accent, 0.35),
      switchTrack: 'rgba(15, 27, 42, 0.12)',
      switchKnob: '#ffffff',
      track: 'rgba(15, 27, 42, 0.1)',
      authCardGradient:
        'linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.75))',
      heroGradient: `linear-gradient(160deg, ${withAlpha(accent, 0.14)}, rgba(255, 255, 255, 0.65))`,
      accentShadow: withAlpha(accent, 0.32),
      accentShadowStrong: withAlpha(accent, 0.45),
      chart2: '#c2410c',
      chart3: '#0f7a55',
    };
  }

  const accentEnd = mixHex(accent, '#06111e', 0.22);
  return {
    mode,
    background,
    accent,
    accentEnd,
    onAccent: '#06111e',
    surface: mixHex(background, '#ffffff', 0.07),
    surfaceRaised: mixHex(background, '#ffffff', 0.13),
    textTitle: '#eef5fb',
    secondaryText: mixHex(background, '#dbe8f4', 0.68),
    placeholder: mixHex(background, '#dbe8f4', 0.45),
    border: withAlpha(accent, 0.22),
    borderStrong: withAlpha(accent, 0.45),
    accentSoft: withAlpha(accent, 0.12),
    accentSoftStrong: withAlpha(accent, 0.2),
    accentGlow: withAlpha(accent, 0.12),
    surfaceSoft: 'rgba(255, 255, 255, 0.035)',
    surfaceSoftTint: 'rgba(255, 255, 255, 0.03)',
    surfaceHover: 'rgba(255, 255, 255, 0.06)',
    surfaceStrong: 'rgba(255, 255, 255, 0.08)',
    inputBg: 'rgba(0, 0, 0, 0.22)',
    navBg: withAlpha(background, 0.86),
    sheetBg: withAlpha(mixHex(background, '#ffffff', 0.05), 0.97),
    backdrop: 'rgba(2, 8, 16, 0.64)',
    overlay: 'rgba(6, 14, 25, 0.72)',
    shadow: '0 18px 40px rgba(0, 0, 0, 0.35)',
    shadowStrong: '0 24px 60px rgba(0, 0, 0, 0.55)',
    navShadow: '0 14px 36px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
    success: '#6ee7b7',
    successSoft: 'rgba(110, 231, 183, 0.14)',
    successBorder: 'rgba(110, 231, 183, 0.4)',
    danger: '#ff8a80',
    dangerSoft: 'rgba(255, 138, 128, 0.12)',
    dangerBorder: 'rgba(255, 138, 128, 0.4)',
    warning: '#fbbf24',
    warningSoft: 'rgba(251, 191, 36, 0.14)',
    focus: '#f0f9ff',
    focusRing: withAlpha(accent, 0.16),
    scrollbar: withAlpha(accent, 0.35),
    switchTrack: 'rgba(255, 255, 255, 0.09)',
    switchKnob: '#eaf3fb',
    track: 'rgba(255, 255, 255, 0.1)',
    authCardGradient:
      'linear-gradient(180deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.02))',
    heroGradient: `linear-gradient(160deg, ${withAlpha(accent, 0.16)}, rgba(255, 255, 255, 0.03))`,
    accentShadow: withAlpha(accent, 0.42),
    accentShadowStrong: withAlpha(accent, 0.55),
    chart2: '#54a0ff',
    chart3: '#6ee7b7',
  };
};

const readStored = (key: string, fallback: string): string => {
  try {
    return normalizeHex(localStorage.getItem(key) ?? '', fallback);
  } catch {
    return fallback;
  }
};

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly background = signal(readStored('backgroundColor', DEFAULT_BACKGROUND));
  readonly text = signal(readStored('primaryText', DEFAULT_TEXT));
  readonly mode = computed<ThemeMode>(() =>
    isLightThemeBackground(this.background()) ? 'light' : 'dark',
  );
  readonly palette = computed(() => buildThemePalette(this.background(), this.text()));

  constructor() {
    this.applyToDocument(this.background(), this.text());
  }

  preview(background: string, text: string) {
    this.applyToDocument(background, text);
  }

  commit(background: string, text: string) {
    const safeBackground = normalizeHex(background, DEFAULT_BACKGROUND);
    const safeText = normalizeHex(text, DEFAULT_TEXT);

    try {
      localStorage.setItem('backgroundColor', safeBackground);
      localStorage.setItem('primaryText', safeText);
    } catch {
      // Sin almacenamiento disponible: el tema se aplica igualmente en memoria.
    }

    this.background.set(safeBackground);
    this.text.set(safeText);
    this.applyToDocument(safeBackground, safeText);
  }

  restore() {
    this.applyToDocument(this.background(), this.text());
  }

  reset() {
    try {
      localStorage.removeItem('backgroundColor');
      localStorage.removeItem('primaryText');
    } catch {
      // ignorar
    }

    this.background.set(DEFAULT_BACKGROUND);
    this.text.set(DEFAULT_TEXT);
    this.applyToDocument(DEFAULT_BACKGROUND, DEFAULT_TEXT);
  }

  /** Aplica la barra de estado nativa según el tema actual. */
  applyNativeChrome() {
    this.applyNativePalette(buildThemePalette(this.background(), this.text()));
  }

  private applyNativePalette(palette: ThemePalette) {
    if (!Capacitor.isNativePlatform()) return;

    // En Capacitor, Style.Light = iconos oscuros (fondo claro) y
    // Style.Dark = iconos claros (fondo oscuro).
    const light = palette.mode === 'light';

    void StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {});
    void StatusBar.setBackgroundColor({ color: palette.background }).catch(() => {});
  }

  private applyToDocument(background: string, text: string) {
    const palette = buildThemePalette(background, text);
    const root = this.document.documentElement;

    root.style.setProperty('--backgroundMain', palette.background);
    root.style.setProperty('--backgroundColor', palette.background);
    root.style.setProperty('--primaryText', palette.accent);
    root.style.setProperty('--primaryButton', palette.accentEnd);
    root.style.setProperty('--textLink', palette.accent);
    root.style.setProperty('--accentEnd', palette.accentEnd);
    root.style.setProperty('--onAccent', palette.onAccent);
    root.style.setProperty('--surface', palette.surface);
    root.style.setProperty('--surfaceRaised', palette.surfaceRaised);
    root.style.setProperty('--textTitle', palette.textTitle);
    root.style.setProperty('--secundaryText', palette.secondaryText);
    root.style.setProperty('--placeholder', palette.placeholder);
    root.style.setProperty('--border', palette.border);
    root.style.setProperty('--borderStrong', palette.borderStrong);
    root.style.setProperty('--accentSoft', palette.accentSoft);
    root.style.setProperty('--accentSoftStrong', palette.accentSoftStrong);
    root.style.setProperty('--accentGlow', palette.accentGlow);
    root.style.setProperty('--surfaceSoft', palette.surfaceSoft);
    root.style.setProperty('--surfaceSoftTint', palette.surfaceSoftTint);
    root.style.setProperty('--surfaceHover', palette.surfaceHover);
    root.style.setProperty('--surfaceStrong', palette.surfaceStrong);
    root.style.setProperty('--inputBg', palette.inputBg);
    root.style.setProperty('--navBg', palette.navBg);
    root.style.setProperty('--sheetBg', palette.sheetBg);
    root.style.setProperty('--backdrop', palette.backdrop);
    root.style.setProperty('--overlay', palette.overlay);
    root.style.setProperty('--shadow', palette.shadow);
    root.style.setProperty('--shadowStrong', palette.shadowStrong);
    root.style.setProperty('--navShadow', palette.navShadow);
    root.style.setProperty('--success', palette.success);
    root.style.setProperty('--successSoft', palette.successSoft);
    root.style.setProperty('--successBorder', palette.successBorder);
    root.style.setProperty('--danger', palette.danger);
    root.style.setProperty('--dangerSoft', palette.dangerSoft);
    root.style.setProperty('--dangerBorder', palette.dangerBorder);
    root.style.setProperty('--warning', palette.warning);
    root.style.setProperty('--warningSoft', palette.warningSoft);
    root.style.setProperty('--focus', palette.focus);
    root.style.setProperty('--focusRing', palette.focusRing);
    root.style.setProperty('--scrollbar', palette.scrollbar);
    root.style.setProperty('--switchTrack', palette.switchTrack);
    root.style.setProperty('--switchKnob', palette.switchKnob);
    root.style.setProperty('--track', palette.track);
    root.style.setProperty('--authCardGradient', palette.authCardGradient);
    root.style.setProperty('--heroGradient', palette.heroGradient);
    root.style.setProperty('--accentShadow', palette.accentShadow);
    root.style.setProperty('--accentShadowStrong', palette.accentShadowStrong);

    root.style.colorScheme = palette.mode;
    this.document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', palette.background);
    this.applyNativePalette(palette);
  }
}
