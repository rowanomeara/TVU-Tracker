import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'motion/react';
import { SHEET_SPRING } from '../lib/motion';
import { DESKTOP_QUERY, useMediaQuery } from '../hooks/useMediaQuery';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog. */
  label: string;
  /** When set, the panel morphs from the element sharing this layoutId and back again. */
  layoutId?: string;
  children: ReactNode;
}

const DISMISS_OFFSET = 120;
const DISMISS_VELOCITY = 600;
const NO_DRAG = 'input, textarea, select, button, a, label, [data-no-drag]';

let openSheets = 0;

function lockPage() {
  openSheets += 1;
  if (openSheets === 1) {
    document.documentElement.classList.add('has-sheet');
    document.getElementById('root')?.setAttribute('inert', '');
  }
}

function unlockPage() {
  openSheets = Math.max(0, openSheets - 1);
  if (openSheets === 0) {
    document.documentElement.classList.remove('has-sheet');
    document.getElementById('root')?.removeAttribute('inert');
  }
}

/**
 * Bottom sheet on phones, centred dialog on desktop.
 * Phone: follows the finger 1:1 downward, rubber-bands upward, and dismisses on
 * distance or flick velocity. The exit continues from wherever it was released.
 */
export function Sheet({ open, onClose, label, layoutId, children }: SheetProps) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const reduce = useReducedMotion();
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const dim = useTransform(y, [0, 360], [1, 0.3]);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    restoreFocus.current = document.activeElement as HTMLElement | null;
    lockPage();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    // Move focus into the dialog unless a field inside already claimed it.
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      unlockPage();
      restoreFocus.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (desktop || reduce) return;
    const target = event.target as HTMLElement;
    if (target.closest(NO_DRAG)) return;
    // Let a scrollable region scroll instead of dragging the sheet.
    const scroller = target.closest<HTMLElement>('[data-sheet-scroll]');
    if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) return;
    dragControls.start(event);
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > DISMISS_OFFSET || info.velocity.y > DISMISS_VELOCITY) closeRef.current();
  };

  const morph = Boolean(layoutId) && !reduce;
  const offscreen = typeof window === 'undefined' ? 900 : window.innerHeight;
  const enter = morph
    ? {}
    : reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
      : desktop
        ? {
            initial: { opacity: 0, scale: 0.96, y: 12 },
            animate: { opacity: 1, scale: 1, y: 0 },
            exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.16 } },
          }
        : { initial: { y: offscreen }, animate: { y: 0 }, exit: { y: offscreen } };

  return createPortal(
    <AnimatePresence onExitComplete={() => y.set(0)}>
      {open && (
        <div className={`sheet-root${desktop ? ' is-desktop' : ''}`} key="sheet-root">
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
            onClick={() => closeRef.current()}
          >
            <motion.div className="sheet-backdrop__fill" style={{ opacity: desktop ? 1 : dim }} />
          </motion.div>
          <motion.div
            ref={panelRef}
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            layoutId={morph ? layoutId : undefined}
            style={{ y, borderRadius: desktop ? 26 : 30 }}
            transition={SHEET_SPRING}
            drag={desktop || reduce ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.06, bottom: 1 }}
            dragTransition={{ bounceStiffness: 380, bounceDamping: 30 }}
            onDragEnd={onDragEnd}
            onPointerDown={startDrag}
            {...enter}
          >
            {/* In morph mode the inner layer keeps its natural size while the
                container box animates, and fades so the two states never overlap. */}
            <motion.div
              className="sheet__inner"
              layout={morph ? 'position' : false}
              initial={morph ? { opacity: 0 } : false}
              animate={{ opacity: 1, transition: { duration: 0.22, delay: morph ? 0.05 : 0 } }}
              exit={morph ? { opacity: 0, transition: { duration: 0.1 } } : undefined}
            >
              {!desktop && <div className="sheet__grabber" aria-hidden="true" />}
              {children}
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
