import { useEffect, type ReactNode } from 'react';

interface PopupProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

export default function Popup({ title, onClose, children, wide = false }: PopupProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay popup-overlay" onClick={onClose}>
      <section
        className={wide ? 'popup popup-wide' : 'popup'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="popup-header">
          <h2 id="popup-title">{title}</h2>
          <button type="button" className="popup-close" onClick={onClose} aria-label="Schließen" autoFocus>
            ×
          </button>
        </header>
        <div className="popup-body">{children}</div>
      </section>
    </div>
  );
}
