import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DEFAULT_PLATFORMS,
  formatDayHeading,
  formatTime12,
  localDateStr,
  localTimeStr,
  STAGES,
  STAGE_ORDER,
  type Connection,
  type ConnType,
  type StageId,
} from '../../domain';
import { store, useAppData } from '../hooks/useStore';
import { useToday } from '../hooks/useToday';
import { vibrate } from '../lib/clipboard';
import { MICRO_SPRING, PILL_SPRING, TAP } from '../lib/motion';
import { CONN_TYPE_META, platformIcon } from '../lib/platforms';
import { toast } from '../lib/toast';
import { Button, IconButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Segmented, type SegmentedOption } from '../components/Segmented';
import { Sheet } from '../components/Sheet';
import type { LogTarget } from '../App';

interface LogSheetProps {
  open: boolean;
  target: LogTarget;
  onClose: () => void;
}

export function LogSheet({ open, target, onClose }: LogSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} label={target.mode === 'edit' ? 'Edit connection' : 'Log connection'}>
      <LogForm target={target} onClose={onClose} />
    </Sheet>
  );
}

const STAGE_OPTIONS: SegmentedOption<StageId>[] = STAGE_ORDER.map((id) => ({ value: id, label: STAGES[id].label }));

const TYPE_OPTIONS: SegmentedOption<ConnType>[] = (['none', 'social', 'business'] as ConnType[]).map((value) => ({
  value,
  label: value === 'none' ? 'None' : CONN_TYPE_META[value].short,
  icon: CONN_TYPE_META[value].icon,
}));

function LogForm({ target, onClose }: { target: LogTarget; onClose: () => void }) {
  const { connections, settings } = useAppData();
  const today = useToday();
  // Captured once so the form keeps working while the record is being removed.
  const existing = useRef<Connection | null>(
    target.mode === 'edit' ? connections.find((c) => c.id === target.id) ?? null : null,
  ).current;
  const editing = existing !== null;

  const [name, setName] = useState(existing?.name ?? '');
  const [stage, setStage] = useState<StageId>(existing?.stage ?? 'connected');
  const [connType, setConnType] = useState<ConnType>(existing?.connectionType ?? 'none');
  const [platform, setPlatform] = useState(existing?.platform ?? DEFAULT_PLATFORMS[0]);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  // Prefilled from the clock at the moment the sheet opens.
  const [date, setDate] = useState(() => existing?.date ?? localDateStr());
  const [time, setTime] = useState(() => existing?.time ?? localTimeStr());
  const [showWhen, setShowWhen] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  // Synchronous with the opening tap, so iOS raises the keyboard straight away.
  useLayoutEffect(() => {
    if (!editing) nameRef.current?.focus({ preventScroll: true });
  }, [editing]);

  const platforms = [...DEFAULT_PLATFORMS];
  for (const p of [...settings.customPlatforms, platform]) {
    if (p && !platforms.some((x) => x.toLowerCase() === p.toLowerCase())) platforms.push(p);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(true);
      nameRef.current?.focus();
      return;
    }
    const payload = {
      name: trimmed,
      stage,
      connectionType: connType,
      platform,
      notes: notes.trim(),
      date: date || localDateStr(),
      time: time || localTimeStr(),
    };
    if (existing) {
      store.update(existing.id, payload);
      toast('Changes saved', { tone: 'success' });
    } else {
      store.add(payload);
      vibrate(18);
      toast(`Logged ${trimmed}`, { tone: 'success' });
    }
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    const before = store.get();
    store.remove(existing.id);
    toast(`Deleted ${existing.name}`, { action: { label: 'Undo', run: () => store.replaceAll(before) } });
    onClose();
  };

  return (
    <form className="log" onSubmit={submit} noValidate>
      <header className="log__head">
        <h2 className="log__title serif">{editing ? 'Edit connection' : 'Log connection'}</h2>
        <IconButton icon="close" label="Close" tone="filled" onClick={onClose} />
      </header>

      {/* layoutScroll keeps the sliding pills accurate once this area has been scrolled. */}
      <motion.div className="log__body" data-sheet-scroll layoutScroll>
        <div className="field">
          <label className="field__label" htmlFor="log-name">
            Name
          </label>
          <input
            id="log-name"
            ref={nameRef}
            className={`input input--lg${nameError ? ' is-invalid' : ''}`}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(false);
            }}
            placeholder="Who did you talk to?"
            autoComplete="off"
            autoCapitalize="words"
            autoCorrect="off"
            enterKeyHint="next"
            maxLength={80}
            aria-invalid={nameError}
            aria-describedby={nameError ? 'log-name-error' : undefined}
          />
          {nameError && (
            <p className="field__error" id="log-name-error" role="alert">
              Add a name to save this conversation.
            </p>
          )}
        </div>

        <div className="field">
          <span className="field__label" id="log-stage-label">
            Stage
          </span>
          <Segmented id="log-stage" label="Stage" value={stage} options={STAGE_OPTIONS} onChange={setStage} />
          <p className="stage-hint" data-stage={stage}>
            <span className="stage-hint__title">{STAGES[stage].title}</span>
            <span className="stage-hint__desc">{STAGES[stage].description}</span>
          </p>
        </div>

        <div className="field">
          <span className="field__label">Connection acquired</span>
          <Segmented id="log-type" label="Connection acquired" value={connType} options={TYPE_OPTIONS} onChange={setConnType} />
        </div>

        <div className="field">
          <span className="field__label">Platform</span>
          <div className="chips" role="radiogroup" aria-label="Platform">
            {platforms.map((p) => {
              const active = p === platform;
              return (
                <motion.button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`chip${active ? ' is-active' : ''}`}
                  onClick={() => setPlatform(p)}
                  whileTap={TAP}
                  transition={MICRO_SPRING}
                >
                  {active && (
                    <motion.span layoutId="log-platform-pill" className="chip__pill" transition={PILL_SPRING} style={{ borderRadius: 999 }} />
                  )}
                  <span className="chip__content">
                    <Icon name={platformIcon(p)} size={16} />
                    {p}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="log-notes">
            Notes
          </label>
          <textarea
            id="log-notes"
            className="input input--area"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What stood out? Anything to follow up on?"
            maxLength={2000}
          />
        </div>

        <div className="when">
          <span className="when__summary num">
            <Icon name="clock" size={16} />
            {formatDayHeading(date, today)}, {formatTime12(time)}
          </span>
          <button type="button" className="text-btn" aria-expanded={showWhen} onClick={() => setShowWhen((v) => !v)}>
            {showWhen ? 'Done' : 'Change date/time'}
          </button>
        </div>
        {showWhen && (
          <div className="when__inputs">
            <label className="field">
              <span className="field__label">Date</span>
              <input
                className="input"
                type="date"
                value={date}
                max={today}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Time</span>
              <input className="input" type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} />
            </label>
          </div>
        )}
      </motion.div>

      <footer className="log__foot">
        <AnimatePresence mode="popLayout" initial={false}>
          {confirmDelete ? (
            <motion.div
              key="confirm"
              className="log__confirm"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={MICRO_SPRING}
            >
              <p className="log__confirm-text">Delete {existing?.name}? You can undo straight after.</p>
              <div className="log__confirm-actions">
                <Button variant="secondary" size="lg" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
                <Button variant="danger-solid" size="lg" icon="trash" onClick={remove}>
                  Delete
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="actions"
              className="log__actions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
            >
              {editing && (
                <IconButton icon="trash" label="Delete connection" tone="danger" onClick={() => setConfirmDelete(true)} />
              )}
              <Button type="submit" variant="primary" size="lg" block>
                {editing ? 'Save changes' : 'Save connection'}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </footer>
    </form>
  );
}
