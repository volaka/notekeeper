import { useEffect, useState, type ReactNode } from "react";
import { getVersion } from "@tauri-apps/api/app";
import type { EditorWidth, Palette, Settings, SortMode, Theme } from "./lib/config";

type Props = {
  settings: Settings;
  notesPath: string;
  configFile: string;
  onChange: (patch: Partial<Settings>) => void;
  onChooseFolder: () => void;
  onExportZip: () => Promise<void>;
  onClose: () => void;
};

const PALETTES: { id: Palette; label: string; color: string }[] = [
  { id: "indigo", label: "Indigo & olive", color: "#7b82f0" },
  { id: "teal", label: "Teal & sand", color: "#3fa7a3" },
  { id: "rose", label: "Rose & slate", color: "#d1607f" },
  { id: "forest", label: "Paper & forest", color: "#2f6b4f" },
];

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <div className="set-label">
        {label}
        {hint && <div className="set-hint">{hint}</div>}
      </div>
      <div className="set-control">{children}</div>
    </div>
  );
}

function Seg<T extends string | number>({ value, options, onPick }: { value: T; options: { id: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.id)} className={o.id === value ? "on" : ""} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function SettingsDialog({ settings: s, notesPath, configFile, onChange, onChooseFolder, onExportZip, onClose }: Props) {
  const [version, setVersion] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    getVersion().then(setVersion).catch(() => {});
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  async function exportZip() {
    setExporting(true);
    try {
      await onExportZip();
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal settings" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Settings</h3>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        <div className="set-section">Appearance</div>
        <Row label="Theme">
          <Seg<Theme> value={s.theme} onPick={(theme) => onChange({ theme })} options={[{ id: "dark", label: "Dark" }, { id: "light", label: "Light" }]} />
        </Row>
        <Row label="Color palette">
          <div className="swatches">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                className={"swatch" + (s.palette === p.id ? " on" : "")}
                style={{ background: p.color }}
                title={p.label}
                onClick={() => onChange({ palette: p.id })}
              />
            ))}
          </div>
        </Row>
        <Row label="Text size">
          <Seg<number>
            value={s.fontSize}
            onPick={(fontSize) => onChange({ fontSize })}
            options={[{ id: 14, label: "Small" }, { id: 16, label: "Normal" }, { id: 18, label: "Large" }, { id: 20, label: "Larger" }]}
          />
        </Row>
        <Row label="Editor width">
          <Seg<EditorWidth>
            value={s.width}
            onPick={(width) => onChange({ width })}
            options={[{ id: "narrow", label: "Narrow" }, { id: "normal", label: "Normal" }, { id: "wide", label: "Wide" }]}
          />
        </Row>

        <div className="set-section">Editing</div>
        <Row label="Autosave" hint="Wait this long after you stop typing">
          <Seg<number>
            value={s.autosaveMs}
            onPick={(autosaveMs) => onChange({ autosaveMs })}
            options={[{ id: 300, label: "0.3 s" }, { id: 800, label: "0.8 s" }, { id: 2000, label: "2 s" }, { id: 5000, label: "5 s" }]}
          />
        </Row>
        <Row label="Spellcheck">
          <Seg<string> value={s.spellcheck ? "on" : "off"} onPick={(v) => onChange({ spellcheck: v === "on" })} options={[{ id: "on", label: "On" }, { id: "off", label: "Off" }]} />
        </Row>
        <Row label="Web link titles" hint="Look up the page title for pasted links (goes online). Images linked by web address load either way.">
          <Seg<string> value={s.linkTitles ? "on" : "off"} onPick={(v) => onChange({ linkTitles: v === "on" })} options={[{ id: "on", label: "On" }, { id: "off", label: "Off" }]} />
        </Row>

        <div className="set-section">Notes</div>
        <Row label="Default sort">
          <Seg<SortMode> value={s.sort} onPick={(sort) => onChange({ sort })} options={[{ id: "name", label: "Name" }, { id: "modified", label: "Last modified" }]} />
        </Row>
        <Row label="Notes folder" hint={notesPath}>
          <button className="set-btn" onClick={onChooseFolder}>Change…</button>
        </Row>
        <Row label="Empty trash automatically" hint="Deletes trashed items for good after this time">
          <Seg<number>
            value={s.trashDays ?? 0}
            onPick={(d) => onChange({ trashDays: d === 0 ? null : d })}
            options={[{ id: 0, label: "Never" }, { id: 7, label: "7 days" }, { id: 30, label: "30 days" }, { id: 90, label: "90 days" }]}
          />
        </Row>
        <Row label="Daily notes folder" hint="Cmd/Ctrl+D opens today's note here (YYYY-MM-DD.md)">
          <input className="set-input" value={s.dailyFolder} onChange={(e) => onChange({ dailyFolder: e.target.value })} />
        </Row>
        <Row label="Templates folder" hint="Notes in this folder are templates">
          <input className="set-input" value={s.templatesFolder} onChange={(e) => onChange({ templatesFolder: e.target.value })} />
        </Row>
        <Row label="Daily note template" hint="Template name, empty = none">
          <input className="set-input" value={s.dailyTemplate} onChange={(e) => onChange({ dailyTemplate: e.target.value })} />
        </Row>
        <Row label="Version history" hint="Keep a snapshot of a note at most this often when it is saved (in .history, not part of backups)">
          <Seg<number>
            value={s.historyMinutes}
            onPick={(historyMinutes) => onChange({ historyMinutes })}
            options={[{ id: 1, label: "1 min" }, { id: 5, label: "5 min" }, { id: 15, label: "15 min" }, { id: 60, label: "1 hour" }]}
          />
        </Row>
        <Row label="Versions kept per note">
          <Seg<number>
            value={s.historyKeep}
            onPick={(historyKeep) => onChange({ historyKeep })}
            options={[{ id: 10, label: "10" }, { id: 50, label: "50" }, { id: 100, label: "100" }, { id: 500, label: "500" }]}
          />
        </Row>
        <Row label="Backup" hint="One zip with all notes and images (without the trash)">
          <button className="set-btn" disabled={exporting} onClick={() => void exportZip()}>
            {exporting ? "Exporting…" : "Export as zip…"}
          </button>
        </Row>

        <div className="set-section">About</div>
        <Row label="Notekeeper" hint={version ? `Version ${version}` : undefined}>
          <span className="set-hint">No database: notes are plain .md files.</span>
        </Row>
        <Row label="Settings file" hint={configFile}>
          <span />
        </Row>
      </div>
    </div>
  );
}
