mod commands;
#[cfg(any(target_os = "windows", target_os = "macos"))]
mod desktop;
mod droppy_menu;
mod filesystem;
mod hotkeys;
mod identity;
mod launcher;
#[cfg(any(target_os = "windows", target_os = "macos"))]
mod media;
mod overlay;
mod persistence;
mod render;
mod scratch;
mod security;
mod sound;
mod speech;
mod startup;
mod system;
mod titles;
#[cfg(target_os = "macos")]
mod traffic_lights;
mod tray;
mod whiteboard;
mod workspace;

use std::sync::Mutex;

use tauri::{Emitter, Manager};

use commands::app::{
    app_database_info, app_external_open_ready, app_health, app_metadata, queue_external_open,
    ExternalOpenState,
};
use commands::appdata::{appdata_read_file, appdata_write_file};
use commands::chat_attachment::{chat_attachment_pick, chat_attachment_read_dropped};
use commands::db::db_transaction;
use commands::file_store::{
    file_store_export, file_store_read, file_store_stage_bytes, file_store_stage_dropped,
    file_store_stage_pick, file_store_sweep, DroppedPaths,
};
use commands::oauth::{
    oauth_await_callback, oauth_begin_callback, oauth_cancel_callback, oauth_open_external,
    OAuthLoopbackState,
};
use commands::render::{svg_cancel_render, svg_render_png};
use commands::secure::{
    secure_delete_provider_credential, secure_get_provider_credential,
    secure_has_provider_credential, secure_read_provider_credential_record,
    secure_set_provider_credential, secure_write_provider_credential_record,
};
use commands::sound::{speech_sound_cut, speech_sound_start, speech_sound_stop, SoundSessions};
use commands::speech::{
    speech_catalog, speech_choose_runtime, speech_install, speech_install_runtime,
    speech_listen_feed, speech_listen_start, speech_listen_stop, speech_load_recognizer,
    speech_prepare, speech_remove, speech_runtimes, speech_set_up_engine, speech_speak,
    speech_stop_speaking, speech_transcribe, speech_unload,
};
use commands::titles::titles_write;
use commands::update::{app_update_check, app_update_download, app_update_install, UpdateState};
use filesystem::ensure_directory;
use persistence::file_store::FileStore;
use render::RenderCancellationState;
use security::path_guard::PathGuard;
use security::vault::{resolve_vault_paths, SecureVaultState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Before any thread reads the environment: the user's own PATH, for the agents, servers and commands Droppy starts.
    system::search_path::adopt();

    let builder = tauri::Builder::default()
        // Must be the first plugin: it intercepts a second process before
        // later plugins can consume or interfere with the forwarded argv.
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            // Starting Droppy again while it runs opens its window, even one started in the background.
            app.state::<startup::Launch>().reveal();
            focus_main_window(app);
            queue_external_open(app, argv, cwd);
        }))
        .manage(Mutex::new(ExternalOpenState::from_process()))
        .manage(startup::Launch::from_args())
        .manage(launcher::Launcher::default())
        .manage(hotkeys::Hotkeys::default())
        .manage(RenderCancellationState::default())
        .manage(OAuthLoopbackState::default())
        // Provider SDK requests use this native client, not the webview's fetch, keeping credentials and CORS out of the
        // renderer; the frontend pins every destination and validates redirects.
        .plugin(tauri_plugin_http::init())
        // Registration is side-effect free: the frontend opens the database lazily via `Database.load`; atomic batches go
        // through `db.transaction`.
        .plugin(tauri_plugin_sql::Builder::default().build())
        // Only read-image is granted to the main window; write/clear stay unavailable to the webview.
        .plugin(tauri_plugin_clipboard_manager::init())
        // Driven only through the app's `app.update_*` commands; the plugin's own IPC stays ungranted.
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(UpdateState::default())
        // The only paths `file_store.stage_dropped` reads.
        .manage(DroppedPaths::default())
        .manage(workspace::run::Runs::default())
        .manage(workspace::jobs::Jobs::default())
        .manage(workspace::stdio::Servers::default())
        .plugin(tauri_plugin_notification::init())
        // Esc is registered only while the agent drives the desktop.
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() != tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        return;
                    }

                    if launcher::summons(app, shortcut) {
                        launcher::toggle_when_released(app);
                    } else if !hotkeys::pressed(app, shortcut) {
                        overlay::escape_pressed(app);
                    }
                })
                .build(),
        )
        .manage(overlay::Overlay::default())
        .manage(whiteboard::WhiteboardFrames::default())
        .manage(SoundSessions::default())
        .register_uri_scheme_protocol(whiteboard::FRAME_SCHEME, |context, request| {
            whiteboard::serve(
                &context.app_handle().state::<whiteboard::WhiteboardFrames>(),
                &request,
            )
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                window.state::<DroppedPaths>().remember(paths);
            }
        });
    // Debug builds only: UI automation for the `tauri-test` MCP server. Needs `withGlobalTauri: true` and the
    // `mcp-bridge:default` capability.
    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_mcp_bridge::init());
    builder
        .setup(|app| {
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            {
                app.manage(desktop::worker::Desktop::default());
                app.manage(desktop::recorder::Recorder::default());

                // Droppy follows the pointer the agent moves; an Esc the agent presses does not stop it.
                let pointer = app.handle().clone();
                let escape = app.handle().clone();
                let highlight = app.handle().clone();
                let heading = app.handle().clone();
                let settled = app.handle().clone();
                let clicks = app.handle().clone();
                let marks = app.handle().clone();

                desktop::hooks::install(desktop::hooks::Hooks {
                    pointer: Box::new(move |point| {
                        overlay::takeover::agent_moved();
                        overlay::follow_pointer(&pointer, point)
                    }),
                    own_escape: Box::new(move || overlay::own_escape(&escape)),
                    highlight: Box::new(move |bounds| {
                        overlay::highlight(
                            &highlight,
                            (bounds.x, bounds.y, bounds.width, bounds.height),
                        )
                    }),
                    heading: Box::new(move |from, target| {
                        overlay::heading(
                            &heading,
                            from,
                            overlay::Rect::new(target.x, target.y, target.width, target.height),
                        )
                    }),
                    settled: Box::new(move |popups, clutter| {
                        let popups = popups
                            .into_iter()
                            .map(|popup| {
                                overlay::Rect::new(popup.x, popup.y, popup.width, popup.height)
                            })
                            .collect();

                        overlay::settled(&settled, popups, clutter)
                    }),
                    pass_clicks: Box::new(move |on| overlay::pass_clicks(&clicks, on)),
                    marks: Box::new(move |drawn| overlay::draw_marks(&marks, drawn)),
                    busy: Box::new(overlay::takeover::agent_busy),
                    target: Box::new(overlay::takeover::agent_target),
                });
            }

            if let Err(error) = overlay::create(app.handle()) {
                eprintln!("[droppy] the floating Droppy could not be made: {error}");
            }

            app.on_menu_event(droppy_menu::picked);

            if let Err(error) = launcher::create(app.handle()) {
                eprintln!("[droppy] the launcher could not be made: {error}");
            }

            // A lone Alt (two of them summon the launcher) never opens a window's own menu over the user's work.
            for window in app.webview_windows().values() {
                system::window_menu::keep_closed(window);
            }

            if let Err(error) = tray::create(app.handle()) {
                eprintln!("[droppy] the tray icon could not be made: {error}");
            }

            // Built once per process: started now so the first render does not wait for the scan.
            render::warm_up_system_fonts();

            // The web title bar draws replacements that align with the logo and gray out while inactive.
            #[cfg(target_os = "macos")]
            traffic_lights::hide_native_traffic_lights(app.handle());

            // Only these (plus files the user picked) are eligible for file operations.
            let app_data_dir = app.path().app_data_dir().ok();
            let app_cache_dir = app.path().app_cache_dir().ok();
            for dir in [&app_data_dir, &app_cache_dir].into_iter().flatten() {
                if let Err(error) = ensure_directory(dir) {
                    eprintln!(
                        "[droppy] cannot create app directory {}: {error}",
                        dir.display()
                    );
                }
            }
            scratch::start(app.handle());
            if let Some(dir) = &app_data_dir {
                app.manage(FileStore::new(dir.join("files")));
                let speech_models = speech::installer::ModelFolders::new(dir.join("speech-models"));
                // Beside the models, out of their pruning.
                speech::engine_process::set_engines_home(dir.join("speech-engines"));
                let offered: Vec<&str> = speech::catalog::SPEECH_MODELS
                    .iter()
                    .map(|entry| entry.id)
                    .collect();

                for name in speech_models.prune(&offered) {
                    eprintln!("[droppy] removed the speech model {name}: it is no longer offered");
                }

                let handle = app.handle().clone();
                let loads = speech::loads::Loads::new(
                    Box::new(move |load| {
                        let _ = handle.emit("speech:model-load", load);
                    }),
                    Some(dir.join("speech-load-times.json")),
                );

                let places = speech::places::Places::new(Some(dir.join("speech-runtimes.json")));

                app.manage(speech::state::SpeechState::new(
                    speech_models,
                    places,
                    loads,
                ));
            }
            app.manage(Mutex::new(PathGuard::new(app_data_dir.clone())));

            // Registered with the official Argon2 flow so key derivation matches `tauri_plugin_stronghold::kdf`. The plugin's
            // own commands are not granted; credentials go through `secure.*`, keeping the vault password on the Rust side.
            let vault_paths = app_data_dir
                .as_deref()
                .map(resolve_vault_paths)
                .ok_or_else(|| Box::<dyn std::error::Error>::from("cannot resolve app data dir"))?;
            app.handle().plugin(
                tauri_plugin_stronghold::Builder::with_argon2(&vault_paths.salt_path).build(),
            )?;
            app.manage(SecureVaultState::default());

            let metadata = app_metadata(app.handle().clone());
            println!(
                "[droppy] native runtime ready: {} {} ({}/{})",
                metadata.name, metadata.version, metadata.platform, metadata.arch
            );

            // The window starts hidden so its transparent frame never flashes while the shell boots; the renderer reveals it
            // after the first paint. This watchdog opens it anyway if the frontend never runs (a bundle error, an early crash):
            // an invisible window cannot report anything.
            let watchdog = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(10));

                let Some(window) = watchdog.get_webview_window("main") else {
                    return;
                };

                // Started in the background on purpose: hidden is right.
                if window.is_visible().unwrap_or(true)
                    || watchdog.state::<startup::Launch>().hidden()
                {
                    return;
                }

                let _ = window.show();
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_metadata,
            app_health,
            chat_attachment_pick,
            chat_attachment_read_dropped,
            app_database_info,
            app_external_open_ready,
            app_update_check,
            app_update_download,
            app_update_install,
            file_store_stage_pick,
            file_store_stage_dropped,
            file_store_stage_bytes,
            file_store_read,
            file_store_export,
            file_store_sweep,
            whiteboard::whiteboard_put_frame,
            speech_catalog,
            speech_install,
            speech_install_runtime,
            speech_runtimes,
            speech_choose_runtime,
            titles_write,
            speech_set_up_engine,
            speech_remove,
            speech_speak,
            speech_prepare,
            speech_stop_speaking,
            speech_unload,
            speech_load_recognizer,
            speech_listen_start,
            speech_listen_feed,
            speech_listen_stop,
            speech_transcribe,
            speech_sound_start,
            speech_sound_cut,
            speech_sound_stop,
            svg_render_png,
            svg_cancel_render,
            appdata_read_file,
            appdata_write_file,
            db_transaction,
            secure_get_provider_credential,
            secure_has_provider_credential,
            secure_set_provider_credential,
            secure_delete_provider_credential,
            secure_read_provider_credential_record,
            secure_write_provider_credential_record,
            oauth_begin_callback,
            oauth_await_callback,
            oauth_cancel_callback,
            oauth_open_external,
            commands::workspace::workspace_home,
            commands::workspace::workspace_scratch,
            commands::workspace::workspace_list,
            commands::workspace::workspace_read_text,
            commands::workspace::workspace_read_bytes,
            commands::workspace::workspace_write_bytes,
            commands::workspace::workspace_make_folder,
            commands::workspace::workspace_move,
            commands::workspace::workspace_trash,
            commands::workspace::workspace_info,
            commands::workspace::workspace_search,
            commands::workspace::workspace_run,
            commands::workspace::workspace_cancel_run,
            commands::workspace::workspace_detach_run,
            commands::workspace::workspace_job_start,
            commands::workspace::workspace_job_read,
            commands::workspace::workspace_job_stop,
            commands::workspace::workspace_pick_folder,
            commands::workspace::workspace_open,
            commands::workspace::mcp_stdio_start,
            commands::workspace::mcp_stdio_send,
            commands::workspace::mcp_stdio_stop,
            commands::overlay::overlay_set_floating,
            commands::overlay::overlay_begin_control,
            commands::overlay::overlay_end_control,
            commands::overlay::overlay_open_main,
            commands::overlay::overlay_hide_droppy,
            commands::overlay::overlay_drag_droppy,
            commands::overlay::overlay_hold,
            commands::overlay::overlay_droppy_menu,
            commands::overlay::overlay_configure_droppy,
            commands::overlay::overlay_droppy_settings,
            commands::overlay::overlay_droppy_hit,
            commands::overlay::overlay_companion_spot,
            commands::launcher::launcher_configure,
            commands::launcher::launcher_submit,
            commands::launcher::launcher_dismiss,
            commands::launcher::launcher_summon,
            commands::launcher::hotkey_set,
            commands::launcher::hotkey_set_prompts,
            commands::permissions::permissions_ask,
            commands::permissions::permissions_list,
            commands::permissions::permissions_restart,
            commands::launcher::startup_launch,
            commands::launcher::startup_read,
            commands::launcher::startup_write,
            commands::programs::programs_find,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_windows,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_look,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_focus,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_act,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_keys,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_pointer,
            commands::desktop::desktop_mark,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_shot,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_glance,
            commands::recording::record_start,
            commands::recording::record_take,
            commands::recording::record_stop,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_after,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_frames,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_window,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_open_app,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_clipboard_read,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::desktop::desktop_clipboard_write,
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            commands::media::media_read
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                // Local MCP servers and background jobs end with the app, with everything they started.
                let servers = app.state::<workspace::stdio::Servers>();
                tauri::async_runtime::block_on(async { servers.stop_all() });
                app.state::<workspace::jobs::Jobs>().stop_all();
            }
        });
}

fn focus_main_window(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        log::debug!("external open received before the main window was available");
        return;
    };

    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}
