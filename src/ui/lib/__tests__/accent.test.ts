import { describe, expect, it } from 'vitest';
import { ACCENT_PRESETS, accentVars } from '../accent';

describe('split-complementary stage harmony', () => {
  const hexes = [...ACCENT_PRESETS.map((p) => p.hex), '#ff5500'];

  for (const theme of ['dark', 'light'] as const) {
    it(`produces distinct accent, OLB, and MASAWA colors in ${theme} mode`, () => {
      for (const hex of hexes) {
        const v = accentVars(hex, theme);
        expect(v.stageOlb).toMatch(/^#[0-9a-f]{6}$/);
        expect(v.stageMasawa).toMatch(/^#[0-9a-f]{6}$/);
        expect(new Set([v.accent, v.stageOlb, v.stageMasawa]).size).toBe(3);
      }
    });
  }

  it('shifts OLB and MASAWA dynamically when the accent changes', () => {
    const emerald = accentVars('#2fa866', 'dark');
    const amber = accentVars('#eeb45e', 'dark');
    const rose = accentVars('#ee93a9', 'dark');
    expect(emerald.stageOlb).not.toBe(amber.stageOlb);
    expect(emerald.stageMasawa).not.toBe(amber.stageMasawa);
    expect(amber.stageOlb).not.toBe(rose.stageOlb);
    expect(amber.stageMasawa).not.toBe(rose.stageMasawa);
  });
});
