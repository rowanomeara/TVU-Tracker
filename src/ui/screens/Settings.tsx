import { useState } from 'react';
import { motion } from 'motion/react';
import { DEFAULT_PLATFORMS, GOAL_LABELS, weekSpanLabel, type Settings as SettingsData, type ThemeMode } from '../../domain';
import { store, useAppData } from '../hooks/useStore';
import type { InstallPromptState } from '../hooks/useInstallPrompt';
import { ACCENT_PRESETS, accentVars, normaliseHex, resolveAccent } from '../lib/accent';
import { WEEKDAYS_LONG } from '../lib/dates';
import { MICRO_SPRING, PILL_SPRING, TAP_SMALL } from '../lib/motion';
import { platformIcon } from '../lib/platforms';
import { toast } from '../lib/toast';
import { Card } from '../components/Bits';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Segmented, type SegmentedOption } from '../components/Segmented';
import { ShareCard } from '../components/ShareCard';
import { Stepper } from '../components/Stepper';

const THEME_OPTIONS: SegmentedOption<ThemeMode>[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

const GOAL_HINTS: Record<keyof SettingsData['goals'], string> = {
  conversations: 'Every conversation you log',
  masawa: 'Conversations that reach MASAWA or DTM',
  business: 'Business contact details collected',
};

export function Settings({ install }: { install: InstallPromptState }) {
  const { settings } = useAppData();
  const accentHex = resolveAccent(settings.accent);
  const isCustom = settings.accent.preset === 'custom';
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const [platformDraft, setPlatformDraft] = useState('');

  const setGoal = (key: keyof SettingsData['goals'], value: number) => {
    // Read the live goals so quick successive taps never write over each other.
    store.setSettings({ goals: { ...store.get().settings.goals, [key]: value } });
  };

  const setCustomAccent = (hex: string) => {
    store.setSettings({ accent: { preset: 'custom', custom: hex } });
  };

  const addPlatform = () => {
    const name = platformDraft.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const exists = [...DEFAULT_PLATFORMS, ...settings.customPlatforms].some(
      (p) => p.toLowerCase() === name.toLowerCase(),
    );
    if (exists) {
      toast(`${name} is already in your platforms`);
    } else {
      store.setSettings({ customPlatforms: [...settings.customPlatforms, name] });
    }
    setPlatformDraft('');
  };

  const preview = accentVars(accentHex, settings.theme);

  return (
    <div className="settings">
      <Card className="set-week" title="Tracking week" subtitle="Totals, goals and the weekly report all follow this.">
        <label className="field">
          <span className="field__label">Week starts on</span>
          <span className="select">
            <select
              value={settings.weekStartDay}
              onChange={(e) =>
                store.setSettings({ weekStartDay: Number(e.target.value) as SettingsData['weekStartDay'] })
              }
            >
              {WEEKDAYS_LONG.map((day, i) => (
                <option key={day} value={i}>
                  {day}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" size={18} />
          </span>
        </label>
        <p className="field__note">Your week runs {weekSpanLabel(settings.weekStartDay)}.</p>
      </Card>

      <Card className="set-goals" title="Weekly goals" subtitle="Targets for each tracking week. Leave one at zero to turn it off.">
        <div className="steppers">
          {(Object.keys(GOAL_LABELS) as (keyof SettingsData['goals'])[]).map((key) => (
            <Stepper
              key={key}
              label={key === 'conversations' ? 'Total conversations' : GOAL_LABELS[key]}
              hint={GOAL_HINTS[key]}
              value={settings.goals[key]}
              onChange={(v) => setGoal(key, v)}
            />
          ))}
        </div>
      </Card>

      <Card className="set-accent" title="Appearance" subtitle="Theme and accent colour">
        <div className="field" style={{ marginBottom: 18 }}>
          <span className="field__label">Theme</span>
          <Segmented
            id="theme-mode"
            label="Theme"
            value={settings.theme}
            options={THEME_OPTIONS}
            onChange={(theme) => store.setSettings({ theme })}
          />
        </div>

        <span className="field__label" style={{ display: 'block', marginBottom: 10 }}>Accent colour</span>
        <div className="swatches" role="radiogroup" aria-label="Accent colour">
          {ACCENT_PRESETS.map((p) => {
            const active = !isCustom && settings.accent.preset === p.id;
            return (
              <motion.button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={p.label}
                title={p.label}
                className="swatch"
                whileTap={TAP_SMALL}
                transition={MICRO_SPRING}
                onClick={() => store.setSettings({ accent: { preset: p.id, custom: settings.accent.custom } })}
              >
                {active && <motion.span layoutId="swatch-ring" className="swatch__ring" transition={PILL_SPRING} style={{ borderRadius: 999 }} />}
                <span className="swatch__dot" style={{ background: p.hex }} />
              </motion.button>
            );
          })}
          <motion.label className="swatch swatch--custom" whileTap={TAP_SMALL} transition={MICRO_SPRING} title="Custom colour">
            {isCustom && <motion.span layoutId="swatch-ring" className="swatch__ring" transition={PILL_SPRING} style={{ borderRadius: 999 }} />}
            <span
              className="swatch__dot"
              style={isCustom ? { background: accentHex } : undefined}
            >
              {!isCustom && <Icon name="plus" size={16} strokeWidth={2} />}
            </span>
            <input
              type="color"
              aria-label="Custom accent colour"
              value={normaliseHex(settings.accent.custom) ?? accentHex}
              onChange={(e) => {
                setHexDraft(null);
                setCustomAccent(e.target.value);
              }}
            />
          </motion.label>
        </div>

        <div className="accent-row">
          <label className="field field--inline">
            <span className="field__label">Hex</span>
            <input
              className="input input--hex num"
              value={hexDraft ?? accentHex}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              maxLength={7}
              onChange={(e) => {
                const raw = e.target.value;
                setHexDraft(raw);
                const hex = raw.replace(/^#/, '').length === 6 ? normaliseHex(raw) : null;
                if (hex) setCustomAccent(hex);
              }}
              onBlur={() => setHexDraft(null)}
            />
          </label>
          <div className="accent-preview" aria-hidden="true">
            <span className="accent-preview__btn" style={{ background: preview.accent, color: preview.ink }}>
              Log connection
            </span>
            <span className="accent-preview__pill" style={{ background: preview.soft, color: 'var(--text)', boxShadow: `inset 0 0 0 1.5px ${preview.accent}` }}>
              Selected
            </span>
            <span className="accent-preview__bars">
              <i style={{ height: '45%', background: preview.deep }} />
              <i style={{ height: '100%', background: preview.accent }} />
              <i style={{ height: '70%', background: preview.tint }} />
            </span>
          </div>
        </div>
      </Card>

      <Card className="set-platforms" title="Platforms" subtitle="Add the places you meet people that are not on the standard list.">
        <ul className="plat-list">
          {DEFAULT_PLATFORMS.map((p) => (
            <li key={p} className="plat plat--fixed">
              <Icon name={platformIcon(p)} size={16} />
              {p}
            </li>
          ))}
          {settings.customPlatforms.map((p) => (
            <li key={p} className="plat">
              <Icon name={platformIcon(p)} size={16} />
              {p}
              <button
                type="button"
                className="plat__remove"
                aria-label={`Remove ${p}`}
                onClick={() =>
                  store.setSettings({ customPlatforms: settings.customPlatforms.filter((x) => x !== p) })
                }
              >
                <Icon name="close" size={13} strokeWidth={2.2} />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="plat-add"
          onSubmit={(e) => {
            e.preventDefault();
            addPlatform();
          }}
        >
          <input
            className="input"
            value={platformDraft}
            onChange={(e) => setPlatformDraft(e.target.value)}
            placeholder="Add a platform"
            maxLength={32}
            aria-label="New platform name"
            enterKeyHint="done"
          />
          <Button type="submit" variant="secondary" icon="plus" disabled={!platformDraft.trim()}>
            Add
          </Button>
        </form>
      </Card>

      <ShareCard install={install} />

      <p className="settings__foot">See you on the beaches of the world!</p>
    </div>
  );
}
