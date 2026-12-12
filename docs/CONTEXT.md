# Domain Language

## Project Name

**SnapLingo** is a cross-platform desktop application for screenshot capture & annotation, scrolling capture, OCR, multi-provider translation, pinned images, and a unified library.

## Core Concepts

### App Shell

SnapLingo uses a menu-bar / tray resident app shell. Startup initializes the application runtime, global shortcuts, and tray status menu without automatically opening the Settings Window. Settings opens only through explicit entrypoints (`Settings`, `History`, `About`, or single-instance activation).

### Provider

A pluggable implementation of translation or OCR. A Provider owns its provider-specific request, authentication, response parsing, and credential validation rules. Built-in implementations include Google Translate, DeepL / DeepLX, Baidu Translation, System OCR (macOS Apple Vision and Windows OCR), local PaddleOCR (`PP-OCRv6 small` via MNN CPU), Tesseract (Linux default; opt-in `--features tesseract-ocr` on macOS), and Baidu OCR, alongside user-configured custom LLM translation providers (OpenAI, Anthropic, and Gemini API formats).

### Coordinator

The Application module that owns Provider registration, active-provider state, persistence through its narrow store port, and request coordination (`TranslationCoordinator` supports multiple active Providers concurrently; `OcrCoordinator` supports one active Provider).

Execution Commands call a Coordinator. Provider administration Commands call `ProviderAdministration`; Commands do not read Coordinator state, select an implementation, or persist Provider state themselves.

### Workflow Application

An Application module that owns sequencing and fallback policy across narrower modules. `OcrFavoriteApplication` coordinates Provider, History, and Favorites through local seams. `ProviderAdministration` coordinates Provider configuration, introspection, prompt configuration, and Coordinator state. Commands only convert IPC data and call these interfaces.

### Application Port

A narrow trait declared beside the Application module that consumes it. It describes a capability, not a concrete technology. Composition injects an Infrastructure implementation.

Examples:

- Settings, Hotkeys, and Providers own independent configuration/credential store ports.
- Providers own HTTP transport, LLM runtime, and event-sink ports.
- History owns repository and event-source ports.
- Capture, Result Window, and Pinned Image own their runtime-host ports.

An Application module must not import Infrastructure or crate-root startup adapters in production code.

### Platform Adapter

A concrete Tauri, operating-system, storage, network, or native-library implementation of an Application or frontend port. Platform adapters live under `src/platform/tauri/` on the frontend and `src-tauri/src/infrastructure/` on the backend.

### Composition

The only place that chooses concrete adapters and injects them into a runtime.

- Frontend view entry points create an Application runtime with `src/platform/tauri/*` adapters.
- Backend `src-tauri/src/composition.rs` and its builders create Application runtimes with Infrastructure adapters.
- Infrastructure may conditionally compile platform implementations, but only Composition selects which concrete adapter satisfies an Application seam.

### Capture Session

A frozen snapshot of the desktop used to produce screenshot output, OCR input, and capture-window effects. Capture policy is owned by `application/capture`; OS screenshot and window mechanics are Infrastructure adapters.

The selection surface displays the same frozen monitor images used by preview, magnification, OCR, and output. Once native geometry and the selection overlay are ready, it accepts input while the frozen images decode in the background; image-based editing waits for those images. Selection completion never replaces the session pixels with another desktop capture. Windows uses one primary-display coordinate scale for the spanning WebView, monitor snapshots, and cursor/window geometry.

On macOS, the session pins the selection window and frontend monitor view to the display under the pointer before capture begins. A spanning NSWindow is clipped to one display when displays have separate Spaces; the session retains all monitor layouts for native cursor coordinates and output.

### File OCR

The workflow that reads one image file, uses those same bytes for both OCR input and its preview, and returns recognition metadata. File access is supplied by an adapter; Provider selection and execution remain with the OCR Coordinator.

### Local PaddleOCR

The built-in offline `paddle-ocr` Provider shared by screenshot OCR and file OCR. It bundles the same `PP-OCRv6 small` MNN CPU models and dictionary on macOS, Windows, and Linux, executing in a short-lived worker subprocess launched from the application executable before Tauri initialization. The worker returns results through temporary files and exits after each request so no model session remains resident in the desktop process. Requests are serialized (at most one running request and one waiter) without prewarming or idle inference.

### Selection Translation

The workflow that reads the current selection-text mode, acquires selected text, and presents it in the Result Window with Selection origin and automatic translation. Hotkey and IPC entry points share the same sequencing; failed acquisition leaves the current result intact.

### Capture OCR Delivery

The handoff of a Capture Session OCR result to the OCR window, translation window, or clipboard. After releasing the capture overlay, window handoffs prepare a hidden Result Window. The frontend applies the current payload, sizes and positions the rendered content, then requests native presentation with the current request identity; stale or repeated presentation acknowledgements do not show the window. Loading, completion, failure and cancellation share a Result Window request identity; completion updates the existing window without showing or focusing it again. A newer request supersedes older results and errors, and closing or editing the result dismisses late updates from that request. Clipboard delivery does not open a result window or replace a pending Result Window request.

### Capture Editing

The editing state within a Capture Session: selection geometry, annotation gestures, selected annotations, text drafts, styles, and undo/redo history. Pointer, keyboard, and toolbar intents share its state transitions. An edit commit publishes a consistent snapshot; Capture Session loading, cancellation, and output remain separate workflows.

Each new capture starts editing with the rectangle tool. Tool changes persist within that edit, including after drawing, resizing the selection, and undo/redo. Mosaic and Blur use round brush strokes sampled from the frozen capture pixels; brush size and blur strength are separate properties.

### Scrolling Capture

A sequence of images from one selected viewport while the user scrolls its content. Matching overlapping content produces one long image spanning the initial viewport and the current viewport, retaining fixed headers and footers once. Scrolling back retracts the excess rows; crossing the initial position starts extending in the other direction. The latest retained appended segment can be undone without discarding earlier content. A Scrolling Capture is distinct from the frozen desktop image of an ordinary Capture Session. Complete copies and saves a PNG; reaching its configured height limit (default 50,000 px) invokes the same output. A separate transparent Preview observes the task and passes mouse input through. A transparent viewport outline indicates the original capture region and also passes mouse input through.

### Result Window and Pinned Image

Application runtimes that own their workflows and request runtime-host effects. Result Window owns one read-only View-facing state projection, editable text and language intents, translation/OCR favorite sequencing, OCR Provider fallback, and clipboard intents. Their Tauri window, clipboard, and notification mechanics remain in Infrastructure.

### Hotkey

`domain/hotkey_config.rs` owns the supported category/action vocabulary. `application/hotkeys` owns configuration validation, registration state, display-key parsing, and pressed/released policy. The concrete global-shortcut registrar is an Infrastructure adapter. `startup_shortcuts.rs` only maps a valid category/action to an `AppAction` for startup composition.

### Settings

`application/settings` owns durable setting defaults, normalization, and section updates. Its frontend Settings Configuration module owns hydration, mutation serialization, Provider reload policy, Hotkey snapshots, and cross-window invalidation through narrow ports. Settings uses a single-level sidebar navigation and single-scroll section pages; UI navigation state is view-local and not durable settings.

### System Speech

The System Speech Application module owns text normalization, persisted voice and rate policy, and locale-based voice selection. A voice exposes an opaque platform ID separately from its display name. Platform adapters own native voice discovery, speech execution, rate conversion, and interruption mechanics; Composition selects the adapter for the current operating system.

### History

The History module turns Application events into stored records and serves history queries. It depends only on its event-source and repository ports.

### Library

The Library is the Settings Window's unified browsing surface for History and Favorites across screenshot, translation, and OCR content. Its frontend Application module owns cross-source filtering, ordering, pagination, and mutation sequencing; Views own rendering and local interaction state. A backend Library Index port performs lightweight global ordering before the frontend loads only the final page's source records and thumbnails.

Library hydrates the selected records by stable ID rather than source offsets. Its history-page projection includes favorite membership for only the visible content identities, without loading all Favorite records or thumbnails.

History and Favorites remain separate backend Application modules with independent persistence and mutation rules. The read-only Library Index combines ordering metadata without merging their storage models.

### Favorite Capacity

Favorite Capacity is the backend Application module that owns the global maximum across translation, OCR, and screenshot Favorites. All favorite insertion workflows share its atomic in-process gate; its repository port reports the combined persisted count without leaking one favorite storage model into another.

### Release Verification

`script/release-verification.mjs` is the shared release module used by local npm commands and native CI. It requires the package, Cargo, and Tauri versions to match, discovers the Cargo target directory through metadata, invokes the Tauri bundle build, and verifies the expected macOS, Linux, or Windows artifacts. macOS verification also mounts the final DMG and checks signing identity, bundled dependencies, architecture, and deployment targets. Official macOS builds use system OCR and bundled offline PaddleOCR small; Tesseract is opt-in via `tesseract-ocr`. Windows installation smoke tests run on GitHub Actions. `.github/workflows/release.yml` imports a persistent self-signed macOS identity from GitHub Secrets, pins its certificate fingerprint, builds macOS and unsigned Windows installers, and creates draft releases for version tags. The importer uses a temporary keychain without changing system trust; ordinary CI stays ad-hoc and never imports release keys. See `docs/RELEASING.md` for setup and manual acceptance.

### Permissions and Software Updates

`application/required_permissions` reads current OS grants and targets explicit requests/repairs to one permission. The system adapter detects temporary macOS installs, scopes TCC resets to this app and one service, and handles user-requested restarts. The first-use guide is confined to the Settings Window; the persistent General permissions section shares its frontend runtime.

`application/updates` selects newer stable GitHub releases and verified installers for the running platform/architecture. Its system adapter downloads to a private temporary directory, checks size and SHA-256, marks the internet origin, and opens the system installer. The frontend runtime checks once per settings session and serializes explicit checks/downloads. This uses the standard GitHub release packages and requires no Apple Developer ID; it does not silently replace the app. Stable self-signed releases keep the same code identity across upgrades, while macOS retains control over TCC permission retention.

## Dependency Direction

```text
Frontend: Views -> Application -> Platform port -> Tauri
Backend:  Commands -> Application <- Infrastructure
                         ^
                    Composition injects adapters
```

`domain/` contains shared data and vocabulary. It does not depend on Application, Platform, Tauri, or Infrastructure.

## Verification Rules

- Frontend production views and Application modules do not import Platform modules or Tauri packages.
- Backend Application production modules do not import `crate::infrastructure` or crate-root startup adapters.
- Architecture tests enforce these rules strictly across all production modules.
- Native CI runs the frontend test/build and backend format/test/check commands on macOS, Ubuntu, and Windows. It is native verification, not a cross-compilation claim.
