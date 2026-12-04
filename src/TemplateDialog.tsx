import { useEffect, useRef, useState } from "react";
import type { TemplateInfo } from "./lib/dailyFiles";

type Props = {
  templates: TemplateInfo[];
  folderLabel: string; // where the note will be created
  templatesFolder: string;
  onCreate: (template: TemplateInfo, name: string) => void;
  onClose: () => void;
};

// Pick a template, name the note, Enter creates it.
export default function TemplateDialog({ templates, folderLabel, templatesFolder, onCreate, onClose }: Props) {
  const [index, setIndex] = useState(0);
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const submit = () => {
    const t = templates[index];
    if (t && name.trim()) onCreate(t, name);
  };

  function onKeyDown(e: React.KeyboardEvent) {
    e.stopPropagation(); // app shortcuts must not act while this is open
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") (e.preventDefault(), setIndex((i) => Math.min(templates.length - 1, i + 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setIndex((i) => Math.max(0, i - 1)));
    else if (e.key === "Enter") (e.preventDefault(), submit());
  }

  return (
    <div className="modal-backdrop" onClick={onClose} onKeyDown={onKeyDown}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>New from template</h3>
        {templates.length === 0 ? (
          <div className="set-hint">No templates yet. Add notes to the “{templatesFolder}” folder.</div>
        ) : (
          <>
            <div className="modal-list">
              {templates.map((t, i) => (
                <button key={t.path} className={i === index ? "tpl-active" : ""} onClick={() => (setIndex(i), input.current?.focus())}>
                  {t.name}
                </button>
              ))}
            </div>
            <input
              ref={input}
              className="tpl-name"
              value={name}
              placeholder="Name of the new note"
              onChange={(e) => setName(e.target.value)}
            />
            <div className="set-hint">Created in {folderLabel}</div>
          </>
        )}
        <div className="modal-actions">
          <button className="link" onClick={onClose}>Cancel</button>
          {templates.length > 0 && <button onClick={submit} disabled={!name.trim()}>Create</button>}
        </div>
      </div>
    </div>
  );
}
