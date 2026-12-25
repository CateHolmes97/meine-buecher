// Kleiner Zustand, der im Gerätespeicher erhalten bleibt (z. B. Sortierung und Ansicht).
import { useCallback, useEffect, useState } from 'react';

import { storage } from './storage';

export function usePersistentState<T extends string>(key: string, initial: T, allowed: readonly T[]) {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    let cancelled = false;
    storage
      .getItem(key)
      .then((raw) => {
        if (!cancelled && raw && (allowed as readonly string[]).includes(raw)) setValue(raw as T);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (next: T) => {
      setValue(next);
      storage.setItem(key, next).catch(() => {});
    },
    [key],
  );

  return [value, set] as const;
}
