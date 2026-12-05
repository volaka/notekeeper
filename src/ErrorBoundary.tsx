import { Component, useState, useSyncExternalStore, type ReactNode } from "react";
import { subscribeUnsaved, unsavedNotes, type UnsavedNote } from "./lib/unsaved";

type Props = { children: ReactNode; reload?: () => void };
type State = { failure: { error: unknown } | null };

// A rendering error anywhere below shows an explanation instead of an empty window.
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failure: null };

  static getDerivedStateFromError(error: unknown): State {
    return { failure: { error } };
  }

  render() {
    if (!this.state.failure) return this.props.children;
    const { error } = this.state.failure;
    return (
      <CrashScreen
        message={error instanceof Error ? error.message : String(error)}
        reload={this.props.reload ?? (() => window.location.reload())}
      />
    );
  }
}

function CrashScreen({ message, reload }: { message: string; reload: () => void }) {
  // crashing unmounts the editor, which saves; the list shrinks when that save lands
  const unsaved = useSyncExternalStore(subscribeUnsaved, unsavedNotes);
  return (
    <div className="crash" role="alert">
      <h1>Something went wrong</h1>
      <p>Notekeeper hit an error and stopped drawing the window. Reloading usually fixes it.</p>
      <pre className="crash-error">{message}</pre>
      {unsaved.length === 0 ? (
        <p>No unsaved text is waiting.</p>
      ) : (
        <>
          <p className="warn">This text is not saved yet. Copy it before you reload or quit.</p>
          {unsaved.map((n) => (
            <Rescue key={n.path} note={n} />
          ))}
        </>
      )}
      <button className="primary" onClick={reload}>Reload</button>
    </div>
  );
}

function Rescue({ note }: { note: UnsavedNote }) {
  const [copied, setCopied] = useState<string | null>(null); // "Copied" or why it did not work
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(note.text);
      setCopied("Copied");
    } catch {
      setCopied("Select the text and copy it");
    }
  };
  return (
    <section className="crash-note">
      <div className="crash-note-head">
        <span>{note.path}</span>
        <button onClick={() => void copy()}>{copied ?? "Copy text"}</button>
      </div>
      <textarea readOnly value={note.text} rows={8} />
    </section>
  );
}
