export default function Welcome({ message, onChoose }: { message?: string; onChoose?: () => void }) {
  return (
    <div className="welcome">
      <h1>Notekeeper</h1>
      {onChoose && <p>Choose the folder where your notes are stored. Notes are plain markdown files.</p>}
      {message && <p className="warn">{message}</p>}
      {onChoose && <button className="primary" onClick={onChoose}>Choose notes folder</button>}
    </div>
  );
}
