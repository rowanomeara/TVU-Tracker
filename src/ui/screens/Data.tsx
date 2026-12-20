import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { applyImport, exportJSON, parseImport, toCSV, type AppData, type ImportPreview } from '../../domain';
import { store, useAppData } from '../hooks/useStore';
import { useToday } from '../hooks/useToday';
import { saveFile } from '../lib/download';
import { longDate } from '../lib/dates';
import { MICRO_SPRING, SHEET_SPRING, TAP } from '../lib/motion';
import { toast } from '../lib/toast';
import { Card, StageBadge } from '../components/Bits';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';

type Mode = 'merge' | 'replace';

const SOURCE_LABELS: Record<string, string> = {
  v2: 'Connection Tracker backup',
  v1: 'Backup from the previous app',
  'legacy-storage': 'Saved data from the previous app',
  array: 'List of connections',
};

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function Data() {
  const data = useAppData();
  const today = useToday();
  const { connections } = data;
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ preview: ImportPreview; name: string; text: string } | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('merge');
  const [error, setError] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const span = useMemo(() => {
    if (connections.length === 0) return null;
    let min = connections[0].date;
    let max = connections[0].date;
    for (const c of connections) {
      if (c.date < min) min = c.date;
      if (c.date > max) max = c.date;
    }
    return min === max ? longDate(min) : `${longDate(min)} to ${longDate(max)}`;
  }, [connections]);

  const loadText = (text: string, name: string) => {
    try {
      const next = parseImport(text, store.get());
      setPreview({ preview: next, name, text });
      setMode('merge');
      setError(null);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'That file could not be read.');
    }
  };

  const loadFile = async (file: File | undefined | null) => {
    if (!file) return;
    try {
      loadText(await file.text(), file.name);
    } catch {
      setPreview(null);
      setError('That file could not be opened. Try again, or paste its contents instead.');
    }
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragOver(false);
    void loadFile(e.dataTransfer.files?.[0]);
  };

  const confirmImport = () => {
    if (!preview) return;
    const before: AppData = store.get();
    const p = mode === 'replace' ? replacePreview ?? preview.preview : preview.preview;
    store.replaceAll(applyImport(before, p, mode));
    const changed = p.added.length + p.updated.length;
    toast(
      mode === 'replace'
        ? `Replaced everything with ${plural(changed, 'connection')}`
        : `Imported ${plural(p.added.length, 'connection')}${p.updated.length ? `, updated ${p.updated.length}` : ''}`,
      { tone: 'success', action: { label: 'Undo', run: () => store.replaceAll(before) } },
    );
    setPreview(null);
    setPasted('');
    setPasteOpen(false);
  };

  const download = async (kind: 'csv' | 'json') => {
    if (kind === 'csv') {
      // The BOM makes Excel read the file as UTF-8.
      const result = await saveFile(`connections-${today}.csv`, `﻿${toCSV(connections)}`, 'text/csv;charset=utf-8');
      if (result === 'downloaded') toast('CSV downloaded', { tone: 'success' });
    } else {
      const result = await saveFile(`connection-tracker-backup-${today}.json`, exportJSON(data), 'application/json');
      if (result === 'downloaded') toast('Backup downloaded', { tone: 'success' });
    }
  };

  // The merge preview is diffed against current data, so records that already
  // exist unchanged are left out of it. Replace needs every record in the file,
  // so it gets its own preview parsed without the existing data.
  const replacePreview = useMemo(() => {
    if (!preview) return null;
    try {
      return parseImport(preview.text);
    } catch {
      return null;
    }
  }, [preview]);
  // On a phone the preview lands below the fold; bring it up once it has mounted.
  useEffect(() => {
    if (!preview) return;
    const id = window.setTimeout(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    return () => window.clearTimeout(id);
  }, [preview]);
  const p = mode === 'replace' && replacePreview ? replacePreview : preview?.preview;
  const known = new Set(data.settings.customPlatforms.map((x) => x.toLowerCase()));
  const newPlatforms = p ? p.customPlatforms.filter((x) => !known.has(x.toLowerCase())) : [];
  const nothingToImport = p ? p.added.length + p.updated.length === 0 : false;

  return (
    <div className="data">
      <Card className="data-import" title="Import from your phone" subtitle="Bring in a backup from this app or the previous Connection Tracker.">
        <label
          className={`drop${dragOver ? ' is-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <input
            ref={fileInput}
            type="file"
            className="visually-hidden"
            accept=".json,application/json,text/plain,*/*"
            onChange={(e) => {
              void loadFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <span className="drop__icon">
            <Icon name="upload" size={22} />
          </span>
          <span className="drop__title">Choose a backup file</span>
          <span className="drop__hint">A .json export. Nothing changes until you confirm.</span>
        </label>

        <button type="button" className="text-btn" aria-expanded={pasteOpen} onClick={() => setPasteOpen((v) => !v)}>
          <Icon name="clipboard" size={16} />
          {pasteOpen ? 'Hide paste box' : 'Paste JSON instead'}
        </button>

        {pasteOpen && (
          <div className="paste">
            <textarea
              className="input input--area input--mono"
              rows={5}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder='{"appName": "…", "version": 1, "connections": […]}'
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label="Backup JSON"
            />
            <Button variant="secondary" disabled={!pasted.trim()} onClick={() => loadText(pasted, 'Pasted JSON')}>
              Preview import
            </Button>
          </div>
        )}

        {error && (
          <div className="notice notice--error" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        )}

        <AnimatePresence initial={false}>
          {p && preview && (
            <motion.div
              key="preview"
              ref={previewRef}
              className="preview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={SHEET_SPRING}
            >
              <header className="preview__head">
                <span className="preview__file">
                  <Icon name="file" size={18} />
                  <span className="preview__name">{preview.name}</span>
                </span>
                {p.source && <span className="preview__source">{SOURCE_LABELS[p.source] ?? 'Backup'}</span>}
              </header>

              <dl className="preview__counts">
                {mode === 'replace' ? (
                  <>
                    <div>
                      <dd className="serif num">{p.added.length + p.updated.length}</dd>
                      <dt>In file</dt>
                    </div>
                    <div className="is-danger">
                      <dd className="serif num">{connections.length}</dd>
                      <dt>Removed</dt>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <dd className="serif num">{p.added.length}</dd>
                      <dt>New</dt>
                    </div>
                    <div>
                      <dd className="serif num">{p.updated.length}</dd>
                      <dt>Updated</dt>
                    </div>
                  </>
                )}
                <div>
                  <dd className="serif num">{p.skipped}</dd>
                  <dt>Skipped</dt>
                </div>
              </dl>

              {p.added.length > 0 && (
                <ul className="preview__sample">
                  {p.added.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <span className="preview__sample-name">{c.name}</span>
                      <span className="preview__sample-meta">{c.platform}</span>
                      <StageBadge stage={c.stage} />
                    </li>
                  ))}
                  {p.added.length > 4 && <li className="preview__more">and {p.added.length - 4} more</li>}
                </ul>
              )}

              {newPlatforms.length > 0 && (
                <p className="preview__line">Adds platforms: {newPlatforms.join(', ')}</p>
              )}

              {p.warnings.length > 0 && (
                <ul className="preview__warnings">
                  {p.warnings.slice(0, 5).map((w, i) => (
                    <li key={i}>
                      <Icon name="alert" size={15} />
                      <span>{w}</span>
                    </li>
                  ))}
                  {p.warnings.length > 5 && <li className="preview__more">and {p.warnings.length - 5} more notes</li>}
                </ul>
              )}

              <Segmented
                id="import-mode"
                label="Import mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'merge', label: 'Merge' },
                  { value: 'replace', label: 'Replace' },
                ]}
              />
              <p className={`preview__mode${mode === 'replace' ? ' is-danger' : ''}`}>
                {mode === 'merge'
                  ? 'Adds new records and updates matching ones. Everything else stays.'
                  : `Deletes your ${plural(connections.length, 'current record')} and keeps only what is in this file.`}
              </p>

              <div className="preview__actions">
                <Button variant="ghost" onClick={() => setPreview(null)}>
                  Cancel
                </Button>
                <Button
                  variant={mode === 'replace' ? 'danger-solid' : 'primary'}
                  size="lg"
                  disabled={mode === 'merge' && nothingToImport}
                  onClick={confirmImport}
                >
                  {mode === 'replace'
                    ? 'Replace all data'
                    : nothingToImport
                      ? 'Nothing new to import'
                      : `Import ${plural(p.added.length + p.updated.length, 'record')}`}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      <Card className="data-export" title="Export" subtitle="Take your records with you.">
        <div className="actions">
          <ActionRow
            icon="download"
            title="Download CSV"
            hint="Opens in Excel, Numbers or Sheets"
            disabled={connections.length === 0}
            onClick={() => void download('csv')}
          />
          <ActionRow
            icon="file"
            title="Download backup"
            hint="A complete JSON copy, including settings"
            onClick={() => void download('json')}
          />
        </div>
      </Card>

      <Card className="data-storage" title="Storage" subtitle="Kept in this browser on this device only.">
        <dl className="facts">
          <div>
            <dt>Records</dt>
            <dd className="serif num">{connections.length}</dd>
          </div>
          <div>
            <dt>Date span</dt>
            <dd>{span ?? 'No records yet'}</dd>
          </div>
        </dl>
        <div className="storage-actions">
          <Button
            variant="secondary"
            icon="refresh"
            onClick={() => {
              const before = store.get();
              store.loadSample();
              toast('Sample data loaded', { tone: 'success', action: { label: 'Undo', run: () => store.replaceAll(before) } });
            }}
          >
            Load sample data
          </Button>
          <AnimatePresence mode="popLayout" initial={false}>
            {confirmReset ? (
              <motion.div
                key="confirm"
                className="confirm"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={MICRO_SPRING}
              >
                <p className="confirm__text">
                  Delete {plural(connections.length, 'record')} and reset settings? Download a backup first if you might want them back.
                </p>
                <div className="confirm__actions">
                  <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                    Keep my data
                  </Button>
                  <Button
                    variant="danger-solid"
                    icon="trash"
                    onClick={() => {
                      const before = store.get();
                      store.reset();
                      setConfirmReset(false);
                      toast('All data deleted', { action: { label: 'Undo', run: () => store.replaceAll(before) } });
                    }}
                  >
                    Delete everything
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div key="ask" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                <Button variant="danger" icon="trash" onClick={() => setConfirmReset(true)}>
                  Reset all data
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}

function ActionRow({
  icon,
  title,
  hint,
  disabled,
  onClick,
}: {
  icon: 'download' | 'file';
  title: string;
  hint: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      className="action-row"
      disabled={disabled}
      onClick={onClick}
      whileTap={disabled ? undefined : TAP}
      transition={MICRO_SPRING}
    >
      <span className="action-row__icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="action-row__text">
        <span className="action-row__title">{title}</span>
        <span className="action-row__hint">{hint}</span>
      </span>
      <Icon name="chevronRight" size={18} className="action-row__chev" />
    </motion.button>
  );
}
