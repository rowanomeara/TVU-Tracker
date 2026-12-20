import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MICRO_SPRING, TAP } from '../lib/motion';
import { copyText, vibrate } from '../lib/clipboard';
import { toast } from '../lib/toast';
import { Icon } from './Icon';

interface CopyButtonProps {
  getText: () => string;
  label: string;
  copiedLabel?: string;
  variant?: 'primary' | 'secondary';
  block?: boolean;
}

/**
 * Morphs icon + label into a check, buzzes, and restores itself after 2.2s.
 * The press is never blocked: a second tap during the confirmed state copies again.
 */
export function CopyButton({ getText, label, copiedLabel = 'Copied', variant = 'secondary', block }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onCopy = async () => {
    const text = getText();
    const ok = await copyText(text);
    if (!ok) {
      toast('Could not copy automatically. Select the text below and copy it.', {
        tone: 'error',
        selectable: text,
      });
      return;
    }
    vibrate([25, 30, 25]);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <motion.button
      type="button"
      className={`btn btn--${variant} btn--lg copy-btn${block ? ' btn--block' : ''}${copied ? ' is-copied' : ''}`}
      onClick={onCopy}
      whileTap={TAP}
      transition={MICRO_SPRING}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? 'copied' : 'idle'}
          className="copy-btn__content"
          initial={{ opacity: 0, scale: 0.7, filter: 'blur(4px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.7, filter: 'blur(4px)', transition: { duration: 0.12 } }}
          transition={MICRO_SPRING}
        >
          <Icon name={copied ? 'check' : 'copy'} size={18} strokeWidth={copied ? 2.2 : 1.75} />
          <span>{copied ? copiedLabel : label}</span>
        </motion.span>
      </AnimatePresence>
      <span className="visually-hidden" role="status">
        {copied ? copiedLabel : ''}
      </span>
    </motion.button>
  );
}
