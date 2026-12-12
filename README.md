<div align="center">

<img src="src-tauri/icons/128x128.png" width="96" height="96" alt="SnapLingo Logo" />

# SnapLingo

**Cross-platform desktop tool for screenshot annotation, scrolling capture, offline & cloud OCR, multi-engine AI translation, and pinned images.**

Built with Tauri 2, React, TypeScript, and Rust.

English | [简体中文](README.zh-CN.md)

[![GitHub Release](https://img.shields.io/github/v/release/gamilian/snaplingo?include_prereleases&style=flat-square)](https://github.com/gamilian/snaplingo/releases)
[![CI](https://github.com/gamilian/snaplingo/actions/workflows/ci.yml/badge.svg)](https://github.com/gamilian/snaplingo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux%20(dev)-lightgrey?style=flat-square)

[Download](https://github.com/gamilian/snaplingo/releases/latest) · [Features](docs/FEATURES.md) · [Changelog](CHANGELOG.md) · [Report Bug](https://github.com/gamilian/snaplingo/issues/new?template=bug_report.yml)

</div>

<!-- Tip: Add screenshots or demo GIFs under docs/images/ and embed them here, e.g.:
![SnapLingo Overview](docs/images/overview.png)
-->

---

## Highlights

- **Screenshot & Annotation**: Capture regions, windows, or macOS UI elements with a 12× pixel magnifier and RGB/HEX color picker. Annotate with shapes, curved arrows, pen, highlighter, blur, mosaic, spotlight, and text, then copy, save, favorite, or pin.
- **Scrolling Capture**: Stitch long pages in real time with automatic fixed header/footer deduplication, reverse-scroll retraction, segment undo, and live transparent preview.
- **Offline & Cloud OCR**: Run screenshot OCR, silent copy-to-clipboard OCR, or image file OCR. Includes native System OCR (Apple Vision / Windows OCR) and bundled offline `PaddleOCR small` out of the box, plus Baidu, Google Cloud Vision, Azure AI Vision, and Tesseract.
- **Multi-Engine & AI Translation**: Translate selected text, screenshots, or manual input across multiple providers side by side. Built-in support for Google, Youdao, Bing, Baidu, DeepL / DeepLX, Tencent, Alibaba, Volcengine, and NiuTrans—plus custom OpenAI-, Anthropic-, and Gemini-compatible LLM providers with prompt strategies.
- **Desktop Pins, Speech & Library**: Pin images as always-on-top floating windows (zoom, opacity, grayscale/invert, grouping, thumbnail mode), listen via native Text-to-Speech, and browse all history & favorites in a unified local library.
- **Local-First Privacy**: Settings, API credentials, history, and favorites are stored locally in `snaplingo.db`.

---

## Download & Installation

Download installers for your platform from [GitHub Releases](https://github.com/gamilian/snaplingo/releases/latest). Every release ships with `SHA256SUMS.txt` and per-target build metadata (`*.build.json`).

| Platform | Package | Notes |
| --- | --- | --- |
| **macOS 12+ (Apple Silicon)** | `*-macos-aarch64.dmg` | Quit running instance and drag `SnapLingo.app` into **Applications** |
| **macOS 12+ (Intel)** | `*-macos-x86_64.dmg` | Quit running instance and drag `SnapLingo.app` into **Applications** |
| **Windows 10 / 11 (x64)** | `*-windows-x86_64-setup.exe` | Standard installer (`.msi` and `-portable.zip` also provided) |
| **Linux** | Build from source | Local development & Ubuntu CI supported; prebuilt packages not yet published |

<details>
<summary>First-launch permissions, signing notes & checksum verification</summary>

- **macOS**: Releases are signed with a persistent self-signed certificate (not Apple-notarized). If Gatekeeper blocks first launch, open **System Settings → Privacy & Security** and click **Open Anyway**. Screen capture requires **Screen Recording** permission; selection translation and UI element detection prompt for **Accessibility** permission on demand.
- **Windows**: Installers are currently unsigned (SmartScreen may prompt on first run). Standard installers bootstrap Microsoft Edge WebView2 Runtime if missing; the portable ZIP requires WebView2 on the host—see the [Windows Portable Guide](docs/WINDOWS_PORTABLE.md).
- **Verify checksums**:
  ```bash
  # macOS
  shasum -a 256 snaplingo-*.dmg
  ```
  ```powershell
  # Windows PowerShell
  Get-FileHash .\snaplingo-*.exe -Algorithm SHA256
  ```

</details>

---

## Default Shortcuts

All shortcuts can be customized in **Settings → Overview & Shortcuts**.

| Action | Default Shortcut |
| --- | --- |
| Screenshot (Region / Window) | `F1` |
| Screenshot & Copy | `⌘F1` / `Ctrl+F1` |
| Pin / Restore Pin | `F3` |
| Translate Selection | `⌥D` / `Alt+D` |
| Screenshot Translate | `⌥S` / `Alt+S` |
| Show Translation Window | `⌥A` / `Alt+A` |
| Screenshot OCR | `⇧⌥S` / `Shift+Alt+S` |
| Silent Screenshot OCR | `⌥C` / `Alt+C` |
| Upload Image OCR | `⌥O` / `Alt+O` |

> Tip: Press `S` inside the capture editor after selecting a region to start **Scrolling Capture**. Toggle all pins with `⇧F3` / `Shift+F3`, or switch pin groups with `⌘F3` / `Ctrl+F3`.

---

## Build from Source

Requires **Node.js 22.12+** (see [`.nvmrc`](.nvmrc)) and a **stable Rust toolchain** (`rust-version` in [`src-tauri/Cargo.toml`](src-tauri/Cargo.toml)).

```bash
# Install frontend dependencies
npm ci

# Start desktop dev mode (prepares bundled OCR assets automatically)
npm run tauri:dev

# Run checks, unit tests, and build verification
npm run verify
cargo test --locked --manifest-path src-tauri/Cargo.toml

# Build native installers for the current platform
npm run tauri:build
```

For Linux system packages, Tesseract setup, signing, and release workflows, see [CONTRIBUTING.md](CONTRIBUTING.md) and the [Releasing Guide](docs/RELEASING.md).

---

## Documentation

- [Features & UI Specification](docs/FEATURES.md) — Complete feature behavior, shortcuts, and UI defaults
- [Architecture](docs/ARCHITECTURE.md) & [Domain Language](docs/CONTEXT.md) — Module boundaries, Ports & Adapters design, and runtime invariants
- [Windows Portable Guide](docs/WINDOWS_PORTABLE.md) — Portable ZIP layout and upgrade instructions
- [Tesseract Setup](docs/TESSERACT_SETUP.md) — Optional Tesseract OCR setup on Linux and macOS
- [Releasing Guide](docs/RELEASING.md) — Build scripts, GitHub Actions release flow, and acceptance checklist
- [Security Policy](SECURITY.md) — Vulnerability reporting and local data handling

---

## Contributing & Acknowledgments

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

SnapLingo builds upon great open-source projects including [Tauri](https://tauri.app/), [React](https://react.dev/), [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), [ocr-rs](https://github.com/zibo-chen/ocr-rs), [MNN](https://github.com/alibaba/MNN), and [Tesseract](https://github.com/tesseract-ocr/tesseract).

## License

Licensed under the [MIT License](LICENSE). Bundled third-party components and fonts retain their respective licenses; see [Noto Sans](src-tauri/assets/fonts/LICENSE-NotoSans.txt) and the generated third-party notices included in release packages.
