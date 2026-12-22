import type { Settings, ThemeMode } from '../../domain';

export interface AccentPreset {
  id: string;
  label: string;
  hex: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'emerald', label: 'Emerald', hex: '#2fa866' },
  { id: 'lilac', label: 'Lilac', hex: '#cfc6fa' },
  { id: 'sky', label: 'Sky', hex: '#7cc0f2' },
  { id: 'amber', label: 'Amber', hex: '#eeb45e' },
  { id: 'rose', label: 'Rose', hex: '#ee93a9' },
  { id: 'slate', label: 'Slate', hex: '#a8b4c7' },
];

export const DEFAULT_ACCENT = ACCENT_PRESETS[0].hex;
const CANVAS: RGB = [11, 14, 19];
const SURFACE: RGB = [20, 24, 31];
const LIGHT_SURFACE: RGB = [255, 255, 255];
const WHITE: RGB = [255, 255, 255];
const DARK_INK: RGB = [6, 12, 10];
const DARK_HERO_BASE: RGB = [15, 23, 42];

type RGB = [number, number, number];

export function normaliseHex(input: string | undefined | null): string | null {
  if (!input) return null;
  let hex = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return `#${hex.toLowerCase()}`;
}

function toRGB(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hue < 60) [rn, gn, bn] = [c, x, 0];
  else if (hue < 120) [rn, gn, bn] = [x, c, 0];
  else if (hue < 180) [rn, gn, bn] = [0, c, x];
  else if (hue < 240) [rn, gn, bn] = [0, x, c];
  else if (hue < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return [(rn + m) * 255, (gn + m) * 255, (bn + m) * 255];
}

function mix(a: RGB, b: RGB, amountOfA: number): RGB {
  return [0, 1, 2].map((i) => a[i] * amountOfA + b[i] * (1 - amountOfA)) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Keep the accent readable against either dark or light surfaces. */
function ensureVisible(rgb: RGB, theme: ThemeMode): RGB {
  let out = rgb;
  if (theme === 'light') {
    for (let i = 0; i < 16 && contrast(out, LIGHT_SURFACE) < 3.8; i++) out = mix(out, DARK_INK, 0.86);
  } else {
    for (let i = 0; i < 12 && contrast(out, SURFACE) < 3.2; i++) out = mix(out, WHITE, 0.86);
  }
  return out;
}

export function resolveAccent(accent: Settings['accent'] | undefined): string {
  if (!accent) return DEFAULT_ACCENT;
  if (accent.preset === 'custom') return normaliseHex(accent.custom) ?? DEFAULT_ACCENT;
  return ACCENT_PRESETS.find((p) => p.id === accent.preset)?.hex ?? normaliseHex(accent.custom) ?? DEFAULT_ACCENT;
}

export interface AccentVars {
  accent: string;
  ink: string;
  soft: string;
  deep: string;
  deeper: string;
  tint: string;
  stageOlb: string;
  stageMasawa: string;
}

function deriveStageHarmony(base: RGB, theme: ThemeMode): { stageOlb: string; stageMasawa: string } {
  const [h, s] = rgbToHsl(base);
  const isChromatic = s >= 0.22;
  const olbHue = isChromatic ? (h + 150) % 360 : 208;
  const masawaHue = isChromatic ? (h + 210) % 360 : 266;
  const targetSat = isChromatic ? Math.max(0.48, Math.min(0.64, s)) : 0.48;
  const targetLight = theme === 'light' ? 0.42 : isChromatic ? 0.70 : 0.72;
  const olbRgb = ensureVisible(hslToRgb(olbHue, targetSat, targetLight), theme);
  const masawaRgb = ensureVisible(hslToRgb(masawaHue, targetSat, targetLight), theme);
  return {
    stageOlb: toHex(olbRgb),
    stageMasawa: toHex(masawaRgb),
  };
}

export function accentVars(hex: string, theme: ThemeMode = 'dark'): AccentVars {
  const raw = toRGB(normaliseHex(hex) ?? DEFAULT_ACCENT);
  const base = ensureVisible(raw, theme);
  const ink = contrast(base, DARK_INK) >= contrast(base, WHITE) ? mix(base, DARK_INK, 0.12) : WHITE;
  const { stageOlb, stageMasawa } = deriveStageHarmony(base, theme);
  if (theme === 'light') {
    return {
      accent: toHex(base),
      ink: toHex(ink),
      soft: `rgba(${base.map((v) => Math.round(v)).join(', ')}, 0.13)`,
      deep: toHex(mix(base, DARK_HERO_BASE, 0.56)),
      deeper: toHex(mix(base, DARK_HERO_BASE, 0.36)),
      tint: toHex(mix(raw, WHITE, 0.45)),
      stageOlb,
      stageMasawa,
    };
  }
  return {
    accent: toHex(base),
    ink: toHex(ink),
    soft: `rgba(${base.map((v) => Math.round(v)).join(', ')}, 0.14)`,
    deep: toHex(mix(base, CANVAS, 0.3)),
    deeper: toHex(mix(base, CANVAS, 0.17)),
    tint: toHex(mix(base, WHITE, 0.52)),
    stageOlb,
    stageMasawa,
  };
}

export function applyAccent(hex: string, theme: ThemeMode = 'dark', target: HTMLElement = document.documentElement): void {
  const v = accentVars(hex, theme);
  target.style.setProperty('--accent', v.accent);
  target.style.setProperty('--accent-ink', v.ink);
  target.style.setProperty('--accent-soft', v.soft);
  target.style.setProperty('--accent-deep', v.deep);
  target.style.setProperty('--accent-deeper', v.deeper);
  target.style.setProperty('--accent-tint', v.tint);
  target.style.setProperty('--stage-olb', v.stageOlb);
  target.style.setProperty('--stage-masawa', v.stageMasawa);
}

export function applyTheme(theme: ThemeMode, target: HTMLElement = document.documentElement): void {
  target.dataset.theme = theme;
  target.style.colorScheme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'light' ? '#f4f6f9' : '#0b0e13';
}
