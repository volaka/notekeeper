import { formatDate, formatFullDate } from "./lib/sort";

export default function NoteDate({ ms }: { ms: number }) {
  if (!ms) return null;
  return (
    <time className="date" dateTime={new Date(ms).toISOString()} title={formatFullDate(ms)}>
      {formatDate(ms)}
    </time>
  );
}
