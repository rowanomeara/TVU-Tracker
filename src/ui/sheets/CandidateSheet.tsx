import { useRef } from 'react';
import {
  CONN_TYPE_LABELS,
  formatCandidateCopy,
  formatDayHeading,
  formatTime12,
  STAGES,
  STAGE_ORDER,
  type Connection,
} from '../../domain';
import { useToday } from '../hooks/useToday';
import { CONN_TYPE_META, platformIcon } from '../lib/platforms';
import { Avatar } from '../components/Bits';
import { Button, IconButton } from '../components/Button';
import { CopyButton } from '../components/CopyButton';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';

interface CandidateSheetProps {
  candidate: Connection | null;
  onClose: () => void;
  onEdit: (id: string) => void;
}

export function CandidateSheet({ candidate, onClose, onEdit }: CandidateSheetProps) {
  const today = useToday();
  // Hold on to the last candidate so the sheet still has content while it collapses.
  const last = useRef<Connection | null>(null);
  if (candidate) last.current = candidate;
  const c = candidate ?? last.current;

  return (
    <Sheet
      open={candidate !== null}
      onClose={onClose}
      label={c ? `${c.name} details` : 'Candidate details'}
      layoutId={c ? `candidate-${c.id}` : undefined}
    >
      {c && (
        <div className="cs">
          <header className="cs__head">
            <Avatar name={c.name} stage={c.stage} size={60} />
            <div className="cs__who">
              <h2 className="cs__name serif">{c.name}</h2>
              <p className="cs__when num">
                {formatDayHeading(c.date, today)} • {formatTime12(c.time)}
              </p>
            </div>
            <IconButton icon="close" label="Close" tone="filled" onClick={onClose} className="cs__close" />
          </header>

          <div className="cs__body" data-sheet-scroll>
            <section className="stage-banner" data-stage={c.stage} aria-label="Stage">
              <div className="stage-banner__steps" aria-hidden="true">
                {STAGE_ORDER.map((s) => (
                  <span key={s} className={STAGES[s].order <= STAGES[c.stage].order ? 'is-on' : ''} />
                ))}
              </div>
              <p className="stage-banner__label">
                <span className="stage-banner__name">{STAGES[c.stage].label}</span>
                <span className="stage-banner__step num">
                  Stage {STAGES[c.stage].order} of {STAGE_ORDER.length}
                </span>
              </p>
              <p className="stage-banner__title">{STAGES[c.stage].title}</p>
              <p className="stage-banner__desc">{STAGES[c.stage].description}</p>
            </section>

            <dl className="cs__facts">
              <div className="cs__fact">
                <span className="cs__fact-icon">
                  <Icon name={platformIcon(c.platform)} size={18} />
                </span>
                <div>
                  <dt>Platform</dt>
                  <dd>{c.platform}</dd>
                </div>
              </div>
              <div className={`cs__fact cs__fact--${c.connectionType}`}>
                <span className="cs__fact-icon">
                  <Icon name={CONN_TYPE_META[c.connectionType].icon} size={18} />
                </span>
                <div>
                  <dt>Connection</dt>
                  <dd>{CONN_TYPE_LABELS[c.connectionType]}</dd>
                </div>
              </div>
            </dl>

            <section className="cs__notes" aria-label="Notes">
              <h3>Notes</h3>
              {c.notes ? <p>{c.notes}</p> : <p className="is-empty">No notes</p>}
            </section>
          </div>

          <footer className="cs__actions">
            <CopyButton label="Copy details" getText={() => formatCandidateCopy(c)} />
            <Button variant="primary" size="lg" icon="edit" onClick={() => onEdit(c.id)}>
              Edit
            </Button>
          </footer>
        </div>
      )}
    </Sheet>
  );
}
