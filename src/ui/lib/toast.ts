export interface ToastItem {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'error';
  action?: { label: string; run: () => void };
  /** Shown in a selectable box, e.g. text the clipboard refused to take. */
  selectable?: string;
  duration: number;
}

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<Listener>();

function emit() {
  for (const fn of listeners) fn(items);
}

export function subscribeToasts(fn: Listener): () => void {
  listeners.add(fn);
  fn(items);
  return () => {
    listeners.delete(fn);
  };
}

export function dismissToast(id: number): void {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function toast(message: string, options: Partial<Omit<ToastItem, 'id' | 'message'>> = {}): number {
  const item: ToastItem = {
    id: nextId++,
    message,
    tone: options.tone ?? 'default',
    action: options.action,
    selectable: options.selectable,
    duration: options.duration ?? (options.selectable ? 12000 : options.action ? 6000 : 2800),
  };
  // Keep at most two on screen so they never stack into a wall.
  items = [...items.slice(-1), item];
  emit();
  return item.id;
}
