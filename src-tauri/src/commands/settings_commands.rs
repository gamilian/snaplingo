use tauri::State;

use crate::application::settings::{AppLogEntry, SettingsPatch};
use crate::application::SettingsConfiguration;
use crate::domain::SettingsSnapshot;

#[tauri::command]
pub fn get_settings_snapshot(
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    get_settings_snapshot_for_configuration(state.settings.configuration.as_ref())
}

#[tauri::command]
pub fn update_general_settings(
    app: tauri::AppHandle,
    input: SettingsPatch,
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    let snapshot = state
        .settings
        .application
        .update_general(input)
        .map_err(|error| error.to_string())?;
    if let Err(error) = crate::app_shell::refresh_menu_language(&app, &snapshot.general.language) {
        log::warn!("Could not refresh tray language: {error}");
    }
    Ok(snapshot)
}

#[tauri::command]
pub fn update_last_result_window_position(
    x: i32,
    y: i32,
    state: State<'_, crate::AppState>,
) -> Result<(), String> {
    state
        .settings
        .configuration
        .update_last_result_window_position(x, y)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn update_screenshot_settings(
    input: SettingsPatch,
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    update_screenshot_settings_for_configuration(state.settings.configuration.as_ref(), input)
}

#[tauri::command]
pub fn update_annotation_colors(
    colors: Vec<[u8; 4]>,
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    update_annotation_colors_for_configuration(state.settings.configuration.as_ref(), colors)
}

#[tauri::command]
pub fn update_translation_settings(
    input: SettingsPatch,
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    update_translation_settings_for_configuration(state.settings.configuration.as_ref(), input)
}

#[tauri::command]
pub fn update_ocr_settings(
    input: SettingsPatch,
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    update_ocr_settings_for_configuration(state.settings.configuration.as_ref(), input)
}

#[tauri::command]
pub async fn update_history_settings(
    input: SettingsPatch,
    state: State<'_, crate::AppState>,
) -> Result<SettingsSnapshot, String> {
    state
        .settings
        .application
        .update_history(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_app_logs(
    limit: usize,
    state: State<'_, crate::AppState>,
) -> Result<Vec<AppLogEntry>, String> {
    state
        .settings
        .application
        .list_logs(limit)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn clear_app_logs(state: State<'_, crate::AppState>) -> Result<(), String> {
    state
        .settings
        .application
        .clear_logs()
        .map_err(|error| error.to_string())
}

fn get_settings_snapshot_for_configuration(
    configuration: &SettingsConfiguration,
) -> Result<SettingsSnapshot, String> {
    configuration.snapshot().map_err(|err| err.to_string())
}

fn update_screenshot_settings_for_configuration(
    configuration: &SettingsConfiguration,
    input: impl Into<SettingsPatch>,
) -> Result<SettingsSnapshot, String> {
    configuration
        .update_screenshot(input)
        .map_err(|err| err.to_string())
}

fn update_annotation_colors_for_configuration(
    configuration: &SettingsConfiguration,
    colors: Vec<[u8; 4]>,
) -> Result<SettingsSnapshot, String> {
    configuration
        .update_annotation_colors(colors)
        .map_err(|err| err.to_string())
}

fn update_translation_settings_for_configuration(
    configuration: &SettingsConfiguration,
    input: impl Into<SettingsPatch>,
) -> Result<SettingsSnapshot, String> {
    configuration
        .update_translation(input)
        .map_err(|err| err.to_string())
}

fn update_ocr_settings_for_configuration(
    configuration: &SettingsConfiguration,
    input: impl Into<SettingsPatch>,
) -> Result<SettingsSnapshot, String> {
    configuration
        .update_ocr(input)
        .map_err(|err| err.to_string())
}

#[cfg(test)]
mod settings_commands_tests {
    use std::sync::Arc;

    use tempfile::tempdir;

    use super::{
        get_settings_snapshot_for_configuration, update_annotation_colors_for_configuration,
        update_ocr_settings_for_configuration, update_translation_settings_for_configuration,
    };
    use crate::application::SettingsConfiguration;
    use crate::domain::{OcrSettings, ScreenshotSettings, SettingsSnapshot, TranslationSettings};
    use crate::infrastructure::storage::SqliteConfigStore;

    #[test]
    fn get_settings_snapshot_reads_from_backend_configuration() {
        let config_file = Arc::new(SqliteConfigStore::new_temp());
        let home_dir = tempdir().unwrap();
        let default_save_dir = home_dir.path().join("Snapshots");
        let configuration = SettingsConfiguration::with_paths(
            config_file,
            Some(home_dir.path().to_path_buf()),
            default_save_dir.clone(),
        );

        let snapshot = get_settings_snapshot_for_configuration(&configuration).unwrap();

        assert_eq!(snapshot, configuration.snapshot().unwrap());
        assert_eq!(
            snapshot.screenshot.save_path,
            default_save_dir.to_string_lossy().to_string()
        );
    }

    #[test]
    fn update_translation_settings_delegates_and_returns_updated_snapshot() {
        let config_file = Arc::new(SqliteConfigStore::new_temp());
        let home_dir = tempdir().unwrap();
        let configuration = SettingsConfiguration::with_paths(
            config_file,
            Some(home_dir.path().to_path_buf()),
            home_dir.path().join("Snapshots"),
        );

        let updated = update_translation_settings_for_configuration(
            &configuration,
            TranslationSettings {
                default_source_lang: "ja".to_string(),
                default_target_lang: "en".to_string(),
                ..TranslationSettings::default()
            },
        )
        .unwrap();

        assert_eq!(updated, configuration.snapshot().unwrap());
        assert_eq!(updated.translation.default_source_lang, "ja");
        assert_eq!(updated.translation.default_target_lang, "en");
        assert_eq!(updated.general, SettingsSnapshot::default().general);
    }

    #[test]
    fn update_annotation_colors_preserves_other_screenshot_settings() {
        let config_file = Arc::new(SqliteConfigStore::new_temp());
        let home_dir = tempdir().unwrap();
        let configuration = SettingsConfiguration::with_paths(
            config_file,
            Some(home_dir.path().to_path_buf()),
            home_dir.path().join("Snapshots"),
        );
        configuration
            .update_screenshot(ScreenshotSettings {
                save_path: home_dir.path().join("Custom").to_string_lossy().to_string(),
                format: "webp".to_string(),
                quality: 72,
                ..ScreenshotSettings::default()
            })
            .unwrap();
        let colors = vec![[12, 34, 56, 255], [200, 150, 100, 255]];

        let updated =
            update_annotation_colors_for_configuration(&configuration, colors.clone()).unwrap();

        assert_eq!(updated.screenshot.annotation_colors, colors);
        assert_eq!(updated.screenshot.format, "webp");
        assert_eq!(updated.screenshot.quality, 72);
        assert_eq!(updated, configuration.snapshot().unwrap());
    }

    #[test]
    fn update_ocr_settings_delegates_and_normalizes_language() {
        let config_file = Arc::new(SqliteConfigStore::new_temp());
        let home_dir = tempdir().unwrap();
        let configuration = SettingsConfiguration::with_paths(
            config_file,
            Some(home_dir.path().to_path_buf()),
            home_dir.path().join("Snapshots"),
        );

        let updated = update_ocr_settings_for_configuration(
            &configuration,
            OcrSettings {
                recognition_language: "  ja  ".to_string(),
                show_confidence: true,
                ..OcrSettings::default()
            },
        )
        .unwrap();

        assert_eq!(updated.ocr.recognition_language, "ja");
        assert!(updated.ocr.show_confidence);
        assert_eq!(updated, configuration.snapshot().unwrap());
    }
}
