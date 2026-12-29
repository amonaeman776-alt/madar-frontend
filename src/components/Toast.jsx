import { useEffect } from 'react';

export default function Toast({ message, tone = 'success', onClose, duration = 2600 }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => {
      onClose?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div
      className={`toast toast--${tone}`}
      role="status"
      aria-live="polite"
    >
      {message}
    </div>
  );
}
