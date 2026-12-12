import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

// Native dialog retains focus trapping and Escape behavior; presentation is a side sheet.
export default function Modal({
  title,
  close,
  children,
  className = '',
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      queueMicrotask(() => {
        if (
          previousFocus?.isConnected &&
          !document.querySelector('dialog[open]')
        ) {
          previousFocus.focus({ preventScroll: true });
        }
      });
    };
  }, []);
  return (
    <dialog
      className={`side-sheet ${className}`}
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          close();
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Закрыть" onClick={close}>
          <X size={21} />
        </button>
      </div>
      <div className="sheet-scroll">{children}</div>
    </dialog>
  );
}
