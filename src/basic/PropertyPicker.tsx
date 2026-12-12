import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ChevronDown, X } from 'lucide-react';
import './property-picker.css';

/** A small editor anchored to its value, kept inside the task's focus scope. */
export default function PropertyPicker({
  label,
  value,
  children,
  tone = '',
}: {
  label: string;
  value: ReactNode;
  children: (close: () => void) => ReactNode;
  tone?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  function close(restore = true) {
    setOpen(false);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!open) return;
    function position() {
      const button = trigger.current,
        box = panel.current;
      if (!button || !box) return;
      const rect = button.getBoundingClientRect(),
        width = Math.min(304, innerWidth - 24);
      const below = innerHeight - rect.bottom - 12,
        above = rect.top - 12;
      const down = below >= Math.min(box.scrollHeight, 390) || below >= above;
      const available = Math.max(120, down ? below : above);
      box.style.width = width + 'px';
      box.style.maxHeight = available + 'px';
      box.style.left =
        Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + 'px';
      box.style.top =
        (down
          ? rect.bottom + 6
          : Math.max(
              12,
              rect.top - Math.min(box.scrollHeight, available) - 6,
            )) + 'px';
    }
    position();
    const resize = new ResizeObserver(position);
    resize.observe(panel.current!);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    (
      (panel.current?.querySelector('[data-autofocus]') as HTMLElement) ||
      panel.current
    )?.focus({ preventScroll: true });
    return () => {
      resize.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (
        !panel.current?.contains(e.target as Node) &&
        !trigger.current?.contains(e.target as Node)
      )
        close(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div className="property-picker">
      <button
        ref={trigger}
        className={'property-value ' + tone}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {value}
        <ChevronDown className="property-chevron" size={13} />
      </button>
      {open && (
        <div
          ref={panel}
          className="property-popover"
          role="dialog"
          aria-label={'Выбор: ' + label}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
            if (e.key === 'Tab') {
              const items = Array.from(
                panel.current!.querySelectorAll<HTMLElement>(
                  'button:not(:disabled),input:not(:disabled),[tabindex="0"]',
                ),
              ).filter((el) => el.offsetParent !== null);
              if (!items.length) {
                e.preventDefault();
                return;
              }
              const first = items[0],
                last = items[items.length - 1];
              if (
                e.shiftKey &&
                (document.activeElement === first ||
                  document.activeElement === panel.current)
              ) {
                e.preventDefault();
                last.focus();
              } else if (
                !e.shiftKey &&
                (document.activeElement === last ||
                  document.activeElement === panel.current)
              ) {
                e.preventDefault();
                first.focus();
              }
            }
          }}
        >
          <div className="property-popover-heading">
            <span>{label}</span>
            <button
              type="button"
              aria-label="Закрыть выбор"
              onClick={() => close()}
            >
              <X size={15} />
            </button>
          </div>
          {children(() => close())}
        </div>
      )}
    </div>
  );
}
