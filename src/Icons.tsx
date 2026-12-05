// Small line icons; they take their color from CSS (currentColor).
function Icon({ d }: { d: string }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function FolderIcon({ open = false }: { open?: boolean }) {
  return (
    <Icon
      d={
        open
          ? "M2 12.5v-9h4l1.5 2h5v2M2 12.5l2-5h10.5l-2 5z"
          : "M2 3.5h4l1.5 2h6.5v7H2z"
      }
    />
  );
}

export function NoteIcon() {
  return <Icon d="M3.5 2h6l3 3v9h-9zM9.5 2v3h3M5.5 8.5h5M5.5 11h5" />;
}

// arrows pointing out (go full width) or in (back to the set width), between two edge lines
export function WidthIcon({ full }: { full: boolean }) {
  return (
    <Icon
      d={
        full
          ? "M1.5 3v10M14.5 3v10M4 8h3M5.5 6.5 7 8 5.5 9.5M12 8H9M10.5 6.5 9 8l1.5 1.5"
          : "M1.5 3v10M14.5 3v10M4 8h8M5.5 6.5 4 8l1.5 1.5M10.5 6.5 12 8l-1.5 1.5"
      }
    />
  );
}
