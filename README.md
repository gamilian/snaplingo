# SnapLingo

English | [简体中文](README.zh-CN.md)

A cross-platform desktop productivity application combining **screenshot capture & annotation, scrolling capture, offline & cloud OCR, multi-provider & custom AI translation, desktop pinned images, and a unified library**—built with Tauri 2, React 18, TypeScript, and Rust for macOS 12+ and Windows 10/11 (with Linux development and CI support).

---

## Key Features

- **Screenshot & Annotation**: Region, window, and macOS UI element detection with a cursor-following pixel magnifier and RGB/HEX color picker; supports rectangle, ellipse, arrow (with curvature control), line, pen, highlighter, region highlight, blur, spotlight, text, mosaic, and eraser tools, plus copy, save, favorite, and pin actions.
- **Scrolling Capture**: Real-time viewport stitching with fixed header/footer deduplication, reverse-scroll retraction, segment undo, and transparent live preview; exports and copies PNG upon completion.
- **Multi-Engine OCR**: Supports screenshot OCR, silent screenshot OCR (copies text directly to clipboard), and image file OCR via System OCR (macOS Apple Vision / Windows OCR), bundled offline `PaddleOCR small` (`PP-OCRv6`, MNN CPU), Baidu OCR, Google Cloud Vision OCR, Azure AI Vision OCR, and Tesseract (Linux default / macOS optional feature).
- **Multi-Provider & AI Translation**: Supports selection, screenshot, and standalone-window translation, with concurrent provider comparison and drag-and-drop ordering. Built-ins include Google Translate, Youdao, Bing web translation, Baidu, DeepL / DeepLX, Tencent Cloud TMT, Alibaba Cloud MT, Volcengine MT, Google Cloud Translation, and NiuTrans. Custom OpenAI-, Anthropic-, and Gemini-compatible providers support academic and GitHub prompt strategies, rich-text translation, request rate, concurrency, batch size, and temperature controls. The service list distinguishes public web endpoints from credentialed free tiers or trials; availability and quotas follow vendor policy. Youdao's current demo endpoint requires login and may not accept anonymous requests.
- **Pinned Images**: Pin capture selections or clipboard images as always-on-top floating windows with zoom, opacity control, grayscale/invert toggles, border toggle, grouping, thumbnail mode, and export actions.
- **System Speech & Unified Library**: Native system Text-to-Speech (macOS and Windows) for source and translated text; menu-bar/tray resident app shell with a unified Settings Window managing hotkeys, providers, network proxy, in-app updates, and a cross-source Library for history and favorites.

> See [Features & UI Specification](docs/FEATURES.md) for complete behavior specifications and [v0.0.1 Release Notes](docs/releases/v0.0.1.md) for the initial release overview.

---

## Download & Installation

Installers are built natively on GitHub Actions and published on [GitHub Releases](https://github.com/gamilian/snaplingo/releases), accompanied by `SHA256SUMS.txt` and per-target build provenance metadata (`*.build.json`).

| Platform | Default Artifact | Installation |
| --- | --- | --- |
| macOS 12+ · Apple Silicon | `snaplingo-v0.0.3-macos-aarch64.dmg` | Quit any running instance and drag `SnapLingo.app` into **Applications** |
| macOS 12+ · Intel | `snaplingo-v0.0.3-macos-x86_64.dmg` | Quit any running instance and drag `SnapLingo.app` into **Applications** |
| Windows 10 / 11 · x64 | `snaplingo-v0.0.3-windows-x86_64-setup.exe` | Run the installer (`.msi` and `-portable.zip` are also provided) |

### Platform Notes & Permissions

- **macOS**: Releases are signed with a persistent self-signed certificate without Apple notarization. On first launch, if blocked by Gatekeeper, open **System Settings → Privacy & Security** and click **Open Anyway**. Screen capture requires **Screen Recording** permission; selection translation and UI element detection prompt for **Accessibility** permission on demand (manual translation and file OCR work without granting either permission).
- **Windows**: Installers and executables are currently unsigned. SnapLingo requires Microsoft Edge WebView2 Runtime: standard installers download the runtime automatically when missing, whereas the portable ZIP expects WebView2 to be installed on the system; see [Windows Portable Guide](docs/WINDOWS_PORTABLE.md).
- **Linux**: Supported for local development and Ubuntu native CI verification; official release binaries are not published yet, and X11/Wayland desktop interactions require on-device verification. See [Releasing Guide](docs/RELEASING.md) for build, signing, and acceptance details.

---

## Default Shortcuts & Configuration

### Default Global Shortcuts

All global shortcuts, the pin border shortcut, and capture editor single-key bindings can be customized and checked for conflicts in **Settings → Overview & Shortcuts**:

| Action | Default Shortcut | Description |
| --- | --- | --- |
| Screenshot | `F1` | Start region/window capture and annotation |
| Screenshot & Copy | `⌘F1` / `Ctrl+F1` | Copy selection directly to clipboard |
| Pin / Restore Pin | `F3` | Pin active selection or clipboard image |
| Toggle All Pins | `⇧F3` / `Shift+F3` | Show or hide all pinned images |
| Switch Pin Group | `⌘F3` / `Ctrl+F3` | Cycle through pinned image groups |
| Translate Selection | `⌥D` / `Alt+D` | Acquire selected text and translate |
| Screenshot Translate | `⌥S` / `Alt+S` | Capture region, run OCR, and translate |
| Show Translation Window | `⌥A` / `Alt+A` | Open or focus the translation window |
| Screenshot OCR | `⇧⌥S` / `Shift+Alt+S` | Capture region and show OCR result |
| Silent Screenshot OCR | `⌥C` / `Alt+C` | Capture region and copy recognized text silently |
| Upload Image OCR | `⌥O` / `Alt+O` | Select an image file for OCR |

> Inside the capture editor, press `S` after selecting a region to launch **Scrolling Capture**. Scroll the target page and click **Complete** (or press `Enter`) to copy and save the stitched PNG.

### Default Configuration

| Setting | Default Value |
| --- | --- |
| Translation Provider | Google Translate (extensible with concurrent providers) |
| OCR Engine | System OCR (macOS Apple Vision / Windows OCR); bundled offline PaddleOCR small (MNN CPU) |
| Default Languages | Source: `Auto-detect`; Target: `Simplified Chinese (zh-CN)` |
| Selection / Screenshot Result Position | Near cursor |
| Manual Translation Window Position | Center of screen |
| OCR Result Window Position | Near cursor |
| Capture Magnifier | Enabled, 12× zoom |
| Scrolling Capture Max Height | 50,000 px (auto-completes when reached) |

- Windows System OCR requires the corresponding OCR language feature pack installed in Windows Settings; switching to the bundled `PaddleOCR small` engine provides fully offline CPU recognition without system language packs.
- Upgrading preserves existing settings, provider configurations, credentials, history, and favorites in `snaplingo.db`.

---

## Local Development & Verification

### Prerequisites

- **Node.js 22.12+** and **npm** (`.nvmrc` selects Node.js 22)
- **Stable Rust toolchain** (version constraints declared in [src-tauri/Cargo.toml](src-tauri/Cargo.toml))
- Platform native dependencies:
  - **macOS**: Xcode Command Line Tools
  - **Windows**: Rust MSVC toolchain, Visual Studio C++ Build Tools, and WebView2 Runtime
  - **Linux (Ubuntu/Debian)**: GTK 3, WebKitGTK 4.1, Ayatana AppIndicator, Tesseract/Leptonica, PipeWire, Clang, and `libxdo`; see [CONTRIBUTING.md](CONTRIBUTING.md)

### Commands

```bash
# Install frontend dependencies
npm ci

# Start desktop dev mode (prepares bundled OCR assets and enables hot reload)
npm run tauri:dev
```

Run tests, type checks, and Rust verification:

```bash
npm run verify
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo check --locked --manifest-path src-tauri/Cargo.toml --all-targets
```

Build and verify native desktop packages:

```bash
npm run tauri:build         # Build and verify current platform installers
npm run tauri:build:beta    # Clean frontend/release outputs before building
npm run release:verify      # Verify existing release bundles without rebuilding
npm run licenses:generate   # Regenerate third-party license notices
```

> Additional build, signing, and release workflow details are documented in [Releasing Guide](docs/RELEASING.md).

---

## Architecture & Project Structure

SnapLingo enforces a domain-oriented **Ports and Adapters** architecture (Frontend: `Views -> Application -> Platform -> Tauri`; Backend: `Commands -> Application <- Infrastructure`, wired by `Composition` and guarded by automated dependency tests):

```text
src/
  domain/           Portable frontend types, shortcut defaults, and third-party notices
  application/      Window workflows, state transitions, and inward port contracts
  platform/tauri/   Typed Tauri commands, event parsing, and window adapters
  composition/      Per-window runtime composition entry points
  views/            Settings, Capture Workspace, Scrolling Capture, Pinned Image, and Result Windows
  components/       Shared UI controls and icon primitives
  stores/           Zustand state projections for Views
  styles/           Theme variables and global stylesheets
src-tauri/src/
  domain/           Rust domain models and default configuration
  application/      Capture, OCR, translation, TTS, hotkeys, settings, library, and updates
  infrastructure/   OS, Tauri window, SQLite, HTTP/LLM, shortcut, and native OCR adapters
  commands/         IPC boundary deserialization and error mapping
  composition/      Concrete adapter wiring (entry point: composition.rs)
script/             Development, OCR asset preparation, signing, and release verification scripts
docs/               Product specifications, release guides, and platform setup docs
```

---

## Documentation

| Document | Description |
| --- | --- |
| [简体中文 README](README.zh-CN.md) | Simplified Chinese project overview |
| [Features & UI Specification](docs/FEATURES.md) | Complete feature behavior, shortcuts, UI design tokens, and default settings |
| [Architecture](ARCHITECTURE.md) | Module boundaries, runtime composition map, cross-platform strategy, and enforcement |
| [Domain Language](CONTEXT.md) | Core domain concepts, workflow definitions, and dependency rules |
| [Contributing](CONTRIBUTING.md) | Environment setup, coding conventions, PR guidelines, and check commands |
| [Releasing Guide](docs/RELEASING.md) | Build scripts, GitHub Actions release flow, macOS signing, and acceptance checklist |
| [Windows Portable Guide](docs/WINDOWS_PORTABLE.md) | Portable ZIP layout, WebView2 requirement, and upgrade instructions |
| [Tesseract Setup](docs/TESSERACT_SETUP.md) | Tesseract OCR setup for Linux and optional macOS builds |
| [v0.0.1 Release Notes](docs/releases/v0.0.1.md) | Summary of v0.0.1 features, downloads, and verification |

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request and use concise Conventional Commits messages (for example `feat: add capture tools`, `fix: handle OCR errors`, `docs: update installation guide`).

## License

Licensed under the [MIT License](LICENSE). Bundled third-party components and fonts retain their respective licenses, including [Noto Sans](src-tauri/assets/fonts/LICENSE-NotoSans.txt) and the generated third-party notice manifest.
