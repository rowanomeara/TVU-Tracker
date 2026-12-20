import { useSyncExternalStore } from 'react';
import { createStore, type AppData } from '../../domain';

export const store = createStore();

// The snapshot is cached here so React always sees a stable reference between
// changes, whatever the store returns from get().
let snapshot: AppData = store.get();
const listeners = new Set<() => void>();

store.subscribe(() => {
  snapshot = store.get();
  for (const fn of listeners) fn();
});

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function getSnapshot(): AppData {
  return snapshot;
}

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
