import { useEffect } from 'react';

/**
 * Asks the browser to confirm before the tab closes or reloads while `dirty` is true,
 * so a half-written solution or lab is not lost by accident.
 * @param {boolean} dirty
 */
export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return;
    /** @param {BeforeUnloadEvent} event */
    const onBeforeUnload = (event) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);
}
