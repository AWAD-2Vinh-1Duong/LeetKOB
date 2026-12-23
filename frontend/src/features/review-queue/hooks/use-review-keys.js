import { useEffect } from 'react';

/**
 * Keyboard for the review queue: J / K move, P pass, V violation. Ignored while typing
 * in a field, with a modifier key held, or while a confirmation dialog is open.
 * @param {{
 *   onMove: (step: 1 | -1) => void,
 *   onDecide: (verdict: 'pass' | 'violation') => void,
 * }} handlers
 */
export function useReviewKeys({ onMove, onDecide }) {
  useEffect(() => {
    /** @param {KeyboardEvent} event */
    function onKey(event) {
      const target = /** @type {HTMLElement} */ (event.target);
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target.closest('input, textarea, select, [contenteditable="true"]') ||
        document.querySelector('[role="alertdialog"]')
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'j' || key === 'k') {
        event.preventDefault();
        onMove(key === 'j' ? 1 : -1);
      } else if (!event.repeat && key === 'p') {
        onDecide('pass');
      } else if (!event.repeat && key === 'v') {
        onDecide('violation');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}
