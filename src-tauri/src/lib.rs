use std::path::PathBuf;
use tauri::Manager;
use tauri_plugin_fs::FsExt;

// Called from the UI right after the user picks a notes folder in the dialog.
#[tauri::command]
fn allow_notes_dir(app: tauri::AppHandle, path: String) -> Result<(), String> {
    app.fs_scope()
        .allow_directory(PathBuf::from(path), true)
        .map_err(|e| e.to_string())
}

// Notes folder saved in ~/.config/notekeeper/config.json, if any.
fn saved_notes_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    let file = app
        .path()
        .home_dir()
        .ok()?
        .join(".config")
        .join("notekeeper")
        .join("config.json");
    let text = std::fs::read_to_string(file).ok()?;
    let json: serde_json::Value = serde_json::from_str(&text).ok()?;
    json.get("notesPath")?.as_str().map(PathBuf::from)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![allow_notes_dir])
        .setup(|app| {
            // Re-grant access to the notes folder the user chose earlier.
            if let Some(path) = saved_notes_path(app.handle()) {
                let _ = app.fs_scope().allow_directory(path, true);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Notekeeper");
}
