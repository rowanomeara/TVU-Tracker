import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  addDays,
  computeStats,
  formatRange,
  formatWeeklyReport,
  funnelSteps,
  goalProgress,
  STAGES,
  STAGE_ORDER,
  weekComparison,
  weekRange,
  weekSpanLabel,
} from '../../domain';
import { useAppData } from '../hooks/useStore';
import { useToday } from '../hooks/useToday';
import { EASE_OUT } from '../lib/motion';
import { weekBars } from '../lib/chart';
import { platformIcon } from '../lib/platforms';
import { Card } from '../components/Bits';
import { IconButton } from '../components/Button';
import { CopyButton } from '../components/CopyButton';
import { CountUp } from '../components/CountUp';
import { Gauge } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { WeekBars } from '../components/WeekBars';
import type { View } from '../App';

function weekTitle(offset: number): string {
  if (offset === 0) return 'This week';
  if (offset === -1) return 'Last week';
  return `${Math.abs(offset)} weeks ago`;
}

function Delta({ value, label }: { value: number; label: string }) {
  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  return (
    <span className={`delta delta--${direction}`}>
      {direction !== 'flat' && <Icon name={direction === 'up' ? 'trendUp' : 'trendDown'} size={14} strokeWidth={2} />}
      <span className="num">
        {direction === 'flat' ? 'No change' : `${value > 0 ? '+' : '−'}${Math.abs(value)}`}
      </span>
      <span className="delta__label">{label}</span>
    </span>
  );
}

function GrowBar({ fraction, color, delay = 0 }: { fraction: number; color: string; delay?: number }) {
  return (
    <span className="grow">
      <motion.span
        className="grow__fill"
        style={{ background: color, transformOrigin: 'left center' }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: Math.max(0, Math.min(1, fraction)) }}
        transition={{ duration: 0.6, ease: EASE_OUT, delay }}
      />
    </span>
  );
}

export function Week({ onNavigate }: { onNavigate: (view: View) => void }) {
  const { connections, settings } = useAppData();
  const today = useToday();
  const [offset, setOffset] = useState(0);

  const range = useMemo(
    () => weekRange(addDays(today, offset * 7), settings.weekStartDay),
    [today, offset, settings.weekStartDay],
  );
  const stats = useMemo(() => computeStats(connections, range), [connections, range]);
  const prev = useMemo(
    () => computeStats(connections, weekRange(addDays(range.start, -7), settings.weekStartDay)),
    [connections, range, settings.weekStartDay],
  );
  const delta = useMemo(() => weekComparison(stats, prev), [stats, prev]);
  const goals = useMemo(() => goalProgress(stats, settings.goals), [stats, settings.goals]);
  const funnel = useMemo(() => funnelSteps(stats), [stats]);
  const bars = useMemo(() => weekBars(stats, range, today), [stats, range, today]);
  const anyGoal = goals.some((g) => g.goal > 0);
  const stageMax = Math.max(1, ...STAGE_ORDER.map((s) => stats.stageCounts[s]));
  const platformMax = Math.max(1, ...stats.platforms.map((p) => p.count));
  const compareLabel = offset === 0 ? 'vs last week' : 'vs the week before';

  return (
    <div className="week">
      <section className="card report" aria-label="Weekly catch-up report">
        <header className="report__nav">
          <IconButton icon="chevronLeft" label="Previous week" tone="outline" onClick={() => setOffset((o) => o - 1)} />
          <div className="report__when">
            <h2 className="report__title serif">{weekTitle(offset)}</h2>
            <p className="report__range">{formatRange(range.start, range.end)}</p>
          </div>
          <IconButton
            icon="chevronRight"
            label="Next week"
            tone="outline"
            disabled={offset >= 0}
            onClick={() => setOffset((o) => Math.min(0, o + 1))}
          />
        </header>

        <dl className="tally">
          <div className="tally__item">
            <dt>Conversations</dt>
            <dd>
              <CountUp value={stats.conversations} className="serif tally__value" />
            </dd>
            <Delta value={delta.conversations} label={compareLabel} />
          </div>
          <div className="tally__item">
            <dt>DTMs</dt>
            <dd>
              <CountUp value={stats.dtm} className="serif tally__value tally__value--mint" />
              <span className="tally__aside num">{stats.dtmRate}%</span>
            </dd>
            <Delta value={delta.dtm} label={compareLabel} />
          </div>
          <div className="tally__item">
            <dt>Connections</dt>
            <dd>
              <CountUp value={stats.connections} className="serif tally__value" />
            </dd>
            <span className="tally__split num">
              {stats.social} Social • {stats.business} Business
            </span>
            <Delta value={delta.connections} label={compareLabel} />
          </div>
        </dl>

        <div className="report__foot">
          <p className="report__runs">
            <Icon name="calendar" size={15} />
            Week runs {weekSpanLabel(settings.weekStartDay)}
          </p>
          <CopyButton
            variant="primary"
            label="Copy weekly report"
            copiedLabel="Report copied"
            getText={() => formatWeeklyReport(stats, range)}
          />
        </div>
      </section>

      <Card
        className="week-goals"
        title="Goals"
        subtitle={offset === 0 ? 'Progress this week' : 'How this week finished'}
        action={<IconButton icon="arrowUpRight" label="Edit goals in Settings" tone="outline" onClick={() => onNavigate('settings')} />}
      >
        <div className="goals__row">
          {goals.map((g) => (
            <Gauge key={`${g.key}-${range.start}`} label={g.label} value={g.value} goal={g.goal} pct={g.pct} />
          ))}
        </div>
        {!anyGoal && (
          <button type="button" className="goals__prompt" onClick={() => onNavigate('settings')}>
            <Icon name="target" size={18} />
            <span>Set goals in Settings to track your week</span>
            <Icon name="chevronRight" size={16} />
          </button>
        )}
      </Card>

      <Card
        className="daily"
        title="Day by day"
        action={
          <div className="legend">
            <span className="legend__item">
              <span className="legend__swatch" style={{ background: 'color-mix(in srgb, var(--accent) 44%, var(--surface-3))' }} />
              Conversations
            </span>
            <span className="legend__item">
              <span className="legend__swatch" style={{ background: 'var(--accent)' }} />
              DTMs
            </span>
          </div>
        }
      >
        <WeekBars key={range.start} data={bars} variant="detailed" />
      </Card>

      <Card className="stages" title="Stage breakdown" subtitle="Where each conversation ended up">
        <ul className="rows">
          {STAGE_ORDER.map((stage, i) => (
            <li key={stage} className="row" data-stage={stage}>
              <span className="row__dot" aria-hidden="true" />
              <span className="row__text">
                <span className="row__label">{STAGES[stage].label}</span>
                <span className="row__sub">{STAGES[stage].title}</span>
              </span>
              <span className="row__value serif num">{stats.stageCounts[stage]}</span>
              <GrowBar
                key={`${stage}-${range.start}`}
                fraction={stats.stageCounts[stage] / stageMax}
                color={`var(--stage-${stage})`}
                delay={i * 0.04}
              />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="funnel" title="Pipeline funnel" subtitle="How far conversations progressed">
        {stats.conversations === 0 ? (
          <p className="quiet">No conversations in this week.</p>
        ) : (
          <ol className="funnel__steps">
            {funnel.map((step, i) => (
              <li key={step.stage} className="funnel__step" data-stage={step.stage}>
                {i > 0 && (
                  <span className="funnel__drop num">
                    <Icon name="chevronDown" size={13} strokeWidth={2} />
                    {step.pctOfPrev}% carried on
                  </span>
                )}
                <span className="funnel__line">
                  <span className="funnel__label">{STAGES[step.stage].label}</span>
                  <span className="funnel__count num">
                    <span className="serif funnel__num">{step.count}</span>
                    <span className="funnel__pct">{step.pctOfTotal}%</span>
                  </span>
                </span>
                <span className="funnel__track">
                  <motion.span
                    key={`${step.stage}-${range.start}`}
                    className="funnel__bar"
                    // Width, not scaleX: a scaled pill would squash its rounded end.
                    initial={{ width: '0%' }}
                    animate={{ width: `${step.count > 0 ? Math.max(8, step.pctOfTotal) : 0}%` }}
                    transition={{ duration: 0.7, ease: EASE_OUT, delay: i * 0.06 }}
                  />
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card className="platforms" title="Platforms" subtitle="Where conversations started">
        {stats.platforms.length === 0 ? (
          <p className="quiet">No conversations in this week.</p>
        ) : (
          <ol className="rows">
            {stats.platforms.map((p, i) => (
              <li key={p.platform} className="row row--platform">
                <span className="row__rank num">{i + 1}</span>
                <span className="row__icon">
                  <Icon name={platformIcon(p.platform)} size={18} />
                </span>
                <span className="row__text">
                  <span className="row__label">{p.platform}</span>
                </span>
                <span className="row__value serif num">{p.count}</span>
                <GrowBar
                  key={`${p.platform}-${range.start}`}
                  fraction={p.count / platformMax}
                  color="var(--accent)"
                  delay={i * 0.04}
                />
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
