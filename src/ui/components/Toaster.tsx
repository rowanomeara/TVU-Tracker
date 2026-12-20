import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SHEET_SPRING } from '../lib/motion';
import { dismissToast, subscribeToasts, type ToastItem } from '../lib/toast';
import { Icon } from './Icon';

function ToastCard({ item }: { item: ToastItem }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    const id = window.setTimeout(() => dismissToast(item.id), item.duration);
    return () => window.clearTimeout(id);
  }, [item.id, item.duration]);

  return (
    <motion.div
      layout
      className={`toast toast--${item.tone}`}
      role={item.tone === 'error' ? 'alert' : 'status'}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.97, transition: { duration: 0.16 } }}
      transition={SHEET_SPRING}
    >
      <div className="toast__row">
        {item.tone !== 'default' && (
          <span className="toast__icon">
            <Icon name={item.tone === 'success' ? 'check' : 'alert'} size={16} strokeWidth={2} />
          </span>
        )}
        <span className="toast__message">{item.message}</span>
        {item.action && (
          <button
            type="button"
            className="toast__action"
            onClick={() => {
              item.action?.run();
              dismissToast(item.id);
            }}
          >
            {item.action.label}
          </button>
        )}
        {item.selectable && (
          <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => dismissToast(item.id)}>
            <Icon name="close" size={16} />
          </button>
        )}
      </div>
      {item.selectable && (
        <textarea
          className="toast__selectable"
          readOnly
          rows={4}
          value={item.selectable}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Text to copy"
        />
      )}
    </motion.div>
  );
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToasts(setItems), []);

  return createPortal(
    <div className="toaster" aria-live="polite">
      <AnimatePresence mode="popLayout">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
