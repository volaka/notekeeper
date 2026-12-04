import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { addDays, addMonths, monthGrid, toIso } from "./lib/dates";

// first day of the week for the system locale (Monday where the webview can't tell)
function firstWeekDay(): number {
  const locale = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1) % 7;
}

type Props = {
  value: Date;
  anchor: DOMRect;
  onPick: (date: Date) => void;
  onEditText?: () => void; // without it there is no "Edit as text" button
  onClose: (refocus: boolean) => void;
};

export default function DatePicker({ value, anchor, onPick, onEditText, onClose }: Props) {
  const [cursor, setCursor] = useState(value); // the day the keyboard is on; its month is the one shown
  const box = useRef<HTMLDivElement>(null);
  const first = firstWeekDay();
  const days = monthGrid(cursor, first);
  const today = new Date();
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    box.current?.querySelector<HTMLButtonElement>(".dp-day[tabindex='0']")?.focus({ preventScroll: true });
  }, [toIso(cursor)]);

  useEffect(() => {
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) close.current(false);
    };
    const resize = () => close.current(false);
    window.addEventListener("mousedown", outside, true);
    window.addEventListener("wheel", outside, true); // the date would scroll away from under the picker
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("mousedown", outside, true);
      window.removeEventListener("wheel", outside, true);
      window.removeEventListener("resize", resize);
    };
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    e.stopPropagation(); // app shortcuts must not act while picking
    if (e.key === "Escape") {
      e.preventDefault();
      return onClose(true);
    }
    if (!(e.target as HTMLElement).classList.contains("dp-day")) return;
    const step: Record<string, () => Date> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => addMonths(cursor, -1),
      PageDown: () => addMonths(cursor, 1),
    };
    if (!step[e.key]) return;
    e.preventDefault();
    setCursor(step[e.key]());
  }

  const width = 284;
  const height = 360;
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
  const top = anchor.bottom + height + 6 > window.innerHeight ? Math.max(8, anchor.top - height - 6) : anchor.bottom + 6;

  return (
    <div className="datepicker" ref={box} role="dialog" aria-label="Pick a date" style={{ left, top, width }} onKeyDown={onKeyDown}>
      <div className="dp-head">
        <span className="dp-month" aria-live="polite">{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <button onClick={() => setCursor(addMonths(cursor, -1))} title="Previous month">‹</button>
        <button onClick={() => setCursor(addMonths(cursor, 1))} title="Next month">›</button>
      </div>
      <div className="dp-grid">
        {days.slice(0, 7).map((d) => (
          <span className="dp-weekday" key={d.getDay()}>{d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</span>
        ))}
        {days.map((d) => {
          const iso = toIso(d);
          const classes = [
            "dp-day",
            d.getMonth() !== cursor.getMonth() && "outside",
            iso === toIso(today) && "today",
            iso === toIso(value) && "selected",
          ];
          return (
            <button
              key={iso}
              className={classes.filter(Boolean).join(" ")}
              tabIndex={iso === toIso(cursor) ? 0 : -1}
              aria-label={d.toLocaleDateString(undefined, { dateStyle: "full" })}
              aria-pressed={iso === toIso(value)}
              onClick={() => onPick(d)}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
      <div className="dp-foot">
        <button onClick={() => onPick(today)}>Today</button>
        <button onClick={() => onPick(addDays(today, 1))}>Tomorrow</button>
        {onEditText && <button className="dp-text" onClick={onEditText}>Edit as text</button>}
      </div>
    </div>
  );
}
