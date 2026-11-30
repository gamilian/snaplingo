# SnapLingo Architecture

## Goal

SnapLingo uses domain-oriented Application modules with explicit inward ports. This keeps business workflows cohesive, makes platform mechanics replaceable, and permits native macOS, Windows, and Linux adapters without changing a workflow.

## Design Vocabulary

- **Module**: A cohesive body of behavior hidden behind a narrow interface.
- **Depth**: Interface leverage—how much workflow or platform complexity a narrow interface hides from its callers.
- **Seam**: A boundary where an outward implementation can be substituted.
- **Port**: An inward-owned trait or interface declared adjacent to its consuming Application module.
- **Adapter**: A concrete platform, storage, network, or Tauri implementation of an Application port.
- **Locality**: Related state, invariants, and workflow policy reside together in one module.

## Module & Runtime Map

```text
React Views
  -> Frontend Application runtimes
  -> Frontend Platform adapters (`src/platform/tauri`)
  -> Tauri commands (`src-tauri/src/commands`)
  -> Backend Application modules (`src-tauri/src/application`)
  <- Infrastructure adapters (`src-tauri/src/infrastructure`)
       selected and injected by Backend Composition (`src-tauri/src/composition.rs`)
```

### Frontend Window Composition & Runtime Map

`src/App.tsx` selects a lazy composition entry from `src/composition/` based on the native window label and launch parameters. Capture retains its dedicated `src/CaptureApp.tsx` entry. Each entry supplies a scoped Application runtime to its View:

```text
SettingsWindow       -> application/settings (plus embedded Result runtime & Library)
CaptureWorkspace     -> application/capture-workspace
ResultWindow         -> application/result-window
PinnedImageWindow    -> application/pinned-image
Scrolling Capture    -> application/scrolling-capture
Scrolling Preview    -> application/scrolling-capture (sampling disabled)
Scrolling Outline    -> viewport rendering only
Permission Gate      -> application/permissions
```

- `src/views/` renders the Settings, Capture Workspace, Scrolling Capture (controls, preview, and outline), Result Window, Pinned Image, and permission-gate windows. Views receive an Application runtime through local runtime context and do not call Tauri directly. Result Window reads its Application state through a single projection rather than selecting multiple Stores.
- `src/application/` owns window workflows and their narrow ports:
  - `capture-workspace`: the Capture Session runtime, frozen-image readiness, cancellation, OCR recovery, and output workflow. Its `editing` module concentrates pointer/keyboard/toolbar state transitions and publishes consistent edit snapshots through one internal state seam. Views supply DOM decoding, Canvas rendering, input conversion, and printing through local ports.
  - `result-window`: translation session state, request validity, Provider retry, deduplication, 150/500 ms automatic translation scheduling, and file-OCR/favorite workflows. Zustand subscribes to runtime snapshots and combines them with Settings into the View projection.
  - `pinned-image`: pinned-image workflow.
  - `scrolling-capture`: serialized live-frame sampling, revision ordering, preview state, retry, undo, and output through its own ports. Capture Workspace starts it from the existing frozen selection.
  - `settings`: configuration hydration, serialized field patches, Provider/Hotkey reload, cross-window invalidation, and Library cross-source filtering, ordering, and pagination. Writes send only changed fields; the backend merges against current durable Settings under its update lock. Pinned and Scrolling entries initialize only their own workflow and durable Settings projection, subscribing to Settings changes before initial hydration and disposing cleanly. The Library hydrates final-page records by stable ID and returns favorite membership for visible content identities; Stores do not hydrate complete Favorite lists.
  - `permissions`: required-permission polling and explicit request workflow.
- Result Window and Settings declare separate narrow speech ports. The shared Tauri adapter implements both without becoming part of either workflow.
- `src/platform/tauri/` owns typed command invocation, event parsing, and Tauri-window effects. It implements the frontend ports.
- `src/domain/` holds portable frontend data types and vocabulary, including Translation results.
- `src/views/shared/imageSampling.ts` is the shared browser adapter for Canvas/image pixels; Application owns the pure color and coordinate rules.
- UI copy lives with the Settings View; OCR text processing lives in `application/ocr`.

### Backend Runtime & Composition

`src-tauri/src/lib.rs` is the Tauri startup shell. It initializes logging, builds `AppState` through `composition.rs`, registers IPC commands, sets up the menu-bar resident shell, and coordinates lifecycle shutdown.

- `src-tauri/src/commands/` is the IPC adapter seam. A command parses an IPC request, obtains `AppState`, makes one Application call, and converts the result to an IPC response. Pure clipboard IPC has no business workflow and forwards directly to the Infrastructure clipboard adapter.
- `src-tauri/src/application/` owns business workflows:
  - `providers` owns Provider coordination (`TranslationCoordinator` and `OcrCoordinator`), administration, runtime configuration, credentials, HTTP/LLM vocabulary, and Provider event publication through local ports. Its File OCR workflow reads through `ImageFileReader` and uses identical bytes for recognition and preview.
  - `settings` and `hotkeys` own their independent durable-store ports.
  - `history` owns its repository and event-source ports.
  - `favorite_capacity` owns the global Favorites maximum and serializes capacity check plus insertion across regular and screenshot Favorites.
  - `favorites::OcrFavoriteApplication` owns Provider fallback, History source recovery, Favorite insertion, and OCR Favorite replay through local seams.
  - `library_index` owns lightweight cross-source ordering so only final-page History and Favorites records are hydrated.
  - `capture`, `result_window`, and `pinned_image` own window/runtime-host ports. Capture serializes startup across entry points, owns failure cleanup, frozen monitor coordinates, and output delivery. Its pin shortcut selects an active visible Capture Session before delegating idle clipboard pinning. Its `CapturePinOutput` port is implemented by the existing Pinned Image runtime and wired by Composition; Commands do not chain the two workflows. `CaptureOcrDelivery` owns OCR target mapping and stale-request policy; Composition injects the existing Result Window runtime and native clipboard/error effects instead of resolving them through global AppState.
  - `selected_text` owns its method and context ports. `SelectionTranslation` reads current Settings, acquires selected text, and opens Result Window; Hotkey and IPC adapters share this workflow.
  - `required_permissions` owns permission ordering and status policy.
  - `tts` owns speech normalization, locale-based voice selection, and persisted voice/rate policy. Voice IDs are opaque to Application so native adapters may use platform identifiers independently of display names.
- `src-tauri/src/infrastructure/` implements OS, Tauri-window, shortcut, storage (`snaplingo.db` via SQLite), network, native OCR, and event capabilities.
- Scrolling Capture remains in `application/capture`: it reuses the frozen layout while its host supplies fresh pixels and manages the compact control window, transparent input-pass-through preview and viewport outline, and temporary keys. The preview consumes revisioned updates without starting a second sampler. A pure stitcher owns overlap matching, segment undo, image limits, and thumbnails. Completion copies and saves PNG, including at the configurable image limit. System annotation fonts are supplied through the composer's font-provider port. Each new Capture Session starts with the rectangle tool; tool changes remain local to that capture, including selection resizing and undo/redo.
- `src-tauri/src/composition.rs` and `composition/*_runtime.rs` construct concrete Infrastructure adapters and inject them into Application runtimes.
- Composition initializes the History subscriber synchronously before exposing Providers. Quit stops new Translation/OCR admission, cancels in-flight requests and Capture OCR, waits for spawned futures and admitted History writes, then drains the EventBus with a five-second bound before exiting.
- Provider requests clone immutable `Arc` snapshots and release registry locks before awaiting network or OCR work. Reconfiguration prepares a replacement; existing requests retain the previous credentials. Translation batches own their spawned tasks, preserve configured result order, and return an individual failure when one task fails.
- Provider Configuration commits custom definitions, credentials (`SqliteCredentialStore`), and affected ordering namespaces in one SQLite transaction before publishing the runtime replacement. Failed persistence leaves durable and runtime state unchanged.
- Local PaddleOCR uses an asynchronous, short-lived child process launched from the application worker entrypoint with a 60-second execution timeout, termination on cancellation, and admission for one running request plus one waiter. The worker loads the bundled `PP-OCRv6 small` MNN CPU weights, exits after each request to release memory, and leaves no resident model session in the desktop process. Timeout kills and reaps the process; cancelling a waiter releases its admission slot.
- `app_actions.rs`, `app_shell.rs`, `settings_window.rs`, and `startup_shortcuts.rs` are startup-shell adapters. They map menu or hotkey intent to Application-facing actions; they do not own Application state.

### Capture Session Ordering & Reveal Invariants

To guarantee clean desktop snapshots without capturing the overlay itself or flashing blank frames:

1. Global shortcut or menu triggers first freeze the desktop snapshot in `CaptureSession` before any overlay is shown (never hide `main`, `pin-*`, or third-party windows prior to capture; only hide an already-visible capture overlay).
2. The `capture` WebView is created hidden (`.visible(false)`) and reused via event triggers without premature native `show()` / `set_focus()`.
3. Once the native geometry and selection surface are ready, the frontend requests reveal for the specific session identity. Frozen image decoding proceeds in the background; image-based editing waits for those pixels, and selection completion always uses the original frozen Capture Session.

## Ownership Rules

| Module | Owns | Must not own |
| --- | --- | --- |
| View | rendering, local interaction state, runtime injection | command names, Tauri listeners, business workflow orchestration |
| Frontend Application | workflow, state transitions, port contracts | Tauri imports and adapter selection |
| Frontend Platform | typed Tauri calls, event payload parsing, window effects | React rendering and workflow policy |
| Command | IPC boundary and error conversion | direct Infrastructure orchestration or duplicate workflow logic |
| Backend Application | workflows, policy, local port contracts | concrete storage, network, Tauri, native-library, or OS mechanics |
| Infrastructure | concrete capability implementations | business policy or provider-selection decisions |
| Composition | concrete adapter selection and construction | reusable workflow policy |

## Representative Seams

```text
Provider Configuration -> ProviderConfigStore / ProviderCredentialStore
Provider Administration -> Provider Coordinators / Provider Configuration / LlmIntrospection
OCR Favorite            -> OcrFavoriteHistory / OcrFavoriteStore / OcrFavoriteRecognizer
Required Permissions   -> RequiredPermissionsHost
System Speech          -> SystemTtsHost
Provider execution     -> HttpClient / LlmRuntime / ProviderEventSink
File OCR               -> ImageFileReader / OcrCoordinator
Local PaddleOCR        -> PaddleOcrEngine (models and worker execution in Infrastructure)
Selection Translation  -> SettingsConfiguration / SelectedTextAcquirer / ResultWindowRuntime
Capture OCR Delivery   -> ResultWindowRuntime / CaptureOcrEffects
History                -> HistoryEventSource / HistoryRepository
Library                -> SettingsHistoryPort / SettingsFavoritesPort / SettingsScreenshotFavoritesPort
Library Index          -> LibraryIndexRepository
Favorite Capacity      -> FavoriteCapacityRepository / FavoriteCapacityPolicyProvider
Capture                -> CaptureSessionSource / CaptureSessionRuntimeHost
Capture Pin output     -> CapturePinOutput (implemented by PinnedImageRuntime)
Hotkeys                -> HotkeyStore / HotkeyRegistrar
```

Each port is declared adjacent to its consumer. There is no generic global port bucket.

## Cross-Platform Strategy

Portable data and policy are kept in Domain or Application. Infrastructure contains OS-specific implementations; Composition selects concrete adapters with target-specific builders:

- Screenshot, selection, system OCR, paths, shortcuts, and desktop windows are Infrastructure concerns.
- Tauri-specific command/event/window APIs are frontend or backend adapter concerns.
- Result-window coordinates are durable settings; the window adapter only measures and applies physical positions.
- Capture sessions freeze monitor geometry with their pixels. Windows retains one primary-monitor scale for the spanning WebView; macOS and Linux retain their native logical-coordinate rules. Window preparation/reveal, cursor mapping, control detection, and output use the requested session's geometry, including after a refresh.
- Native System OCR is registered on macOS and Windows where the platform language engine is available; local PaddleOCR (`PP-OCRv6 small`, MNN CPU) is bundled offline across macOS, Windows, and Linux; Tesseract is registered on Linux and as an opt-in `--features tesseract-ocr` build option on macOS.
- System Speech uses a target-specific Infrastructure adapter selected by Composition: `MacOsSystemTtsHost` on macOS, `WindowsSystemTtsHost` on Windows, and `UnavailableSystemTtsHost` on Linux, where native speech is not yet implemented.
- CI verifies the real desktop targets on macOS, Ubuntu, and Windows rather than claiming cross-compilation coverage.
- `script/release-verification.mjs` owns version consistency, Tauri bundle invocation, Cargo target discovery, and the native artifact contract used by local builds and CI.

## Enforcement

`src/architecture/frontendDependencyRules.test.ts` rejects production imports of Platform/Tauri from Views and frontend Application modules. `src-tauri/tests/architecture_dependency_test.rs` rejects backend Application imports of Infrastructure and crate-root startup adapters. They also reject outward Domain dependencies. These boundary checks are strict and unconditional.

Capture guards also cover the actual frontend runtime's Application location and absence of View/DOM dependencies across all Application modules, backend startup/Pin policy and file/native mechanics staying out of Commands, and native window/control adapters using frozen session coordinates. Runtime interface tests verify scheduling, stale-result rejection, readiness, cancellation, overlapping startup, failure recovery, and frozen-pixel delivery.

## Data Persistence & IPC Contract

User data in `snaplingo.db` (settings, provider definitions, credentials, history, favorites, and logs) is preserved across upgrades through ordered SQLite schema migrations, with serialized settings structs supplying defaults for new fields. Provider credentials are configured exclusively through typed credential-map IPC contracts (`configure_translation_provider_credentials` and `configure_ocr_provider_credentials`) and stored in `snaplingo.db` with user-only filesystem permissions (`0700` directory, `0600` database on Unix).
