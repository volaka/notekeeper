use std::path::PathBuf;
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_fs::FsExt;
use tauri_plugin_opener::OpenerExt;

// Shows the folder picker and, when the user picks a folder, allows file access to it.
// Doing both here means the web page cannot grant itself access to a path it chose.
// Returns None when the dialog is cancelled.
#[tauri::command]
async fn choose_notes_dir(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let Some(picked) = app.dialog().file().blocking_pick_folder() else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    app.fs_scope()
        .allow_directory(&path, true)
        .map_err(|e| e.to_string())?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

// Opens an attached file in its default app. Only files inside a "<note>.assets" folder of an
// allowed location. Files that would run something are shown in Finder instead of opened.
#[tauri::command]
fn open_attachment(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let file = PathBuf::from(&path);
    let plain = !file
        .components()
        .any(|c| matches!(c, std::path::Component::ParentDir));
    let in_assets = file.ancestors().skip(1).any(|dir| {
        dir.file_name()
            .is_some_and(|n| n.to_string_lossy().to_lowercase().ends_with(".assets"))
    });
    if !plain || !in_assets || !app.fs_scope().is_allowed(&file) || !file.is_file() {
        return Err("not an attachment".into());
    }
    let runs_code = match file.extension() {
        None => true,
        Some(ext) => matches!(
            ext.to_string_lossy().to_lowercase().as_str(),
            "app" | "command" | "tool" | "terminal" | "sh" | "zsh" | "bash" | "pkg" | "mpkg"
                | "scpt" | "applescript" | "workflow" | "jar"
        ),
    };
    if runs_code {
        app.opener().reveal_item_in_dir(&file).map_err(|e| e.to_string())
    } else {
        app.opener()
            .open_path(path, None::<&str>)
            .map_err(|e| e.to_string())
    }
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
        .invoke_handler(tauri::generate_handler![choose_notes_dir, open_attachment])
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
