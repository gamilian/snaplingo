<div align="center">

<img src="src-tauri/icons/128x128.png" width="96" height="96" alt="SnapLingo Logo" />

# SnapLingo

**跨平台桌面效率工具，集截图标注、滚动长截图、离线与云端 OCR、多引擎 AI 翻译与桌面贴图于一体。**

基于 Tauri 2、React、TypeScript 与 Rust 构建。

[English](README.md) | 简体中文

[![GitHub Release](https://img.shields.io/github/v/release/gamilian/snaplingo?include_prereleases&style=flat-square)](https://github.com/gamilian/snaplingo/releases)
[![CI](https://github.com/gamilian/snaplingo/actions/workflows/ci.yml/badge.svg)](https://github.com/gamilian/snaplingo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux%20(dev)-lightgrey?style=flat-square)

[下载安装包](https://github.com/gamilian/snaplingo/releases/latest) · [功能规范](docs/FEATURES.md) · [更新日志](CHANGELOG.md) · [反馈问题](https://github.com/gamilian/snaplingo/issues/new?template=bug_report.yml)

</div>

<!-- 提示：可将应用截图或演示 GIF 放到 docs/images/ 目录并在此嵌入，例如：
![SnapLingo 概览](docs/images/overview.png)
-->

---

## 核心特性

- **截图标注**：支持区域、窗口及 macOS 界面元素自动吸附，配备 12× 像素放大镜与 RGB/HEX 取色器；内置形状、曲线箭头、画笔、荧光笔、模糊、马赛克、聚光灯、文字等标注工具，支持复制、保存、收藏与贴图。
- **滚动长截图**：实时捕获并拼接长页面，自动去重固定页眉/页脚，支持反向滚动回退、片段撤销与透明悬浮预览。
- **离线与云端 OCR**：支持截图 OCR、静默截图 OCR（直接复制到剪贴板）与本地图片 OCR；开箱即用系统原生 OCR（Apple Vision / Windows OCR）和内置离线 `PaddleOCR small`，并支持百度、Google Cloud Vision、Azure AI Vision 与 Tesseract。
- **多引擎与 AI 翻译**：支持划词、截图与独立窗口翻译，可多引擎并发对比；内置 Google、有道、Bing、百度、DeepL / DeepLX、腾讯云、阿里云、火山引擎、小牛翻译，并支持自定义 OpenAI / Anthropic / Gemini 兼容模型与 Prompt 策略。
- **桌面贴图、朗读与资料库**：支持选区或剪贴板置顶贴图（缩放、透明度、灰度/反色、分组、缩略图模式）、系统原生语音朗读（TTS）及统一的历史记录与收藏夹。
- **本地优先隐私**：设置项、API 凭据、历史与收藏均保存在本地 `snaplingo.db` 中。

---

## 下载与安装

请前往 [GitHub Releases](https://github.com/gamilian/snaplingo/releases/latest) 下载对应平台安装包。每次发布均附带 `SHA256SUMS.txt` 校验清单与构建元数据（`*.build.json`）。

| 平台 | 安装包 | 安装说明 |
| --- | --- | --- |
| **macOS 12+ (Apple Silicon)** | `*-macos-aarch64.dmg` | 退出旧进程后，将 `SnapLingo.app` 拖入 **应用程序** |
| **macOS 12+ (Intel)** | `*-macos-x86_64.dmg` | 退出旧进程后，将 `SnapLingo.app` 拖入 **应用程序** |
| **Windows 10 / 11 (x64)** | `*-windows-x86_64-setup.exe` | 运行安装向导（另提供 `.msi` 与 `-portable.zip` 便携包） |
| **Linux** | 从源码构建 | 支持本地开发与 Ubuntu CI，暂未发布官方二进制包 |

<details>
<summary>首次启动权限、签名说明与校验方式</summary>

- **macOS**：发布包使用固定自签名证书（未经 Apple 公证）。首次启动若被 Gatekeeper 拦截，请前往 **系统设置 → 隐私与安全性** 点击 **“仍要打开”**。截图需要 **屏幕录制** 权限；划词翻译与界面元素检测会按需提示授予 **辅助功能** 权限。
- **Windows**：安装包暂未进行公开代码签名，首次运行可能出现 SmartScreen 提示。标准安装器会在缺少 Microsoft Edge WebView2 Runtime 时自动联网安装；便携版需系统已安装 WebView2，详见 [Windows 便携版说明](docs/WINDOWS_PORTABLE.md)。
- **核对 SHA-256 校验值**：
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

## 默认快捷键

所有快捷键均可与贴图边框键、编辑器单键一起在 **设置 → 概览与快捷键** 中自定义与冲突检测。

| 功能 | 默认快捷键 |
| --- | --- |
| 截屏（区域 / 窗口） | `F1` |
| 截屏并自动复制 | `⌘F1` / `Ctrl+F1` |
| 贴图 / 恢复贴图 | `F3` |
| 划词翻译 | `⌥D` / `Alt+D` |
| 截图翻译 | `⌥S` / `Alt+S` |
| 显示翻译窗口 | `⌥A` / `Alt+A` |
| 截图 OCR | `⇧⌥S` / `Shift+Alt+S` |
| 静默截图 OCR | `⌥C` / `Alt+C` |
| 上传图片 OCR | `⌥O` / `Alt+O` |

> 提示：在截图编辑器选定区域后按 `S` 可进入**滚动长截图**模式；使用 `⇧F3` / `Shift+F3` 显隐所有贴图，`⌘F3` / `Ctrl+F3` 切换贴图分组。

---

## 从源码构建

需要 **Node.js 22.12+**（见 [`.nvmrc`](.nvmrc)）与 **Rust 稳定版工具链**（版本要求见 [`src-tauri/Cargo.toml`](src-tauri/Cargo.toml)）。

```bash
# 安装前端依赖
npm ci

# 启动桌面端开发模式（自动准备内置 OCR 资源）
npm run tauri:dev

# 运行前端校验、测试与构建检查
npm run verify
cargo test --locked --manifest-path src-tauri/Cargo.toml

# 构建当前平台的原生安装包
npm run tauri:build
```

Linux 系统依赖、Tesseract 配置、签名与完整发布流程见 [贡献指南](CONTRIBUTING.md) 与 [发布指南](docs/RELEASING.md)。

---

## 相关文档

- [功能与界面规范](docs/FEATURES.md) — 完整功能行为、快捷键与默认配置说明
- [架构总览](docs/ARCHITECTURE.md) & [领域语言](docs/CONTEXT.md) — 模块边界、Ports & Adapters 分层与核心不变量
- [Windows 便携版说明](docs/WINDOWS_PORTABLE.md) — 便携 ZIP 目录结构与升级方式
- [Tesseract 安装指南](docs/TESSERACT_SETUP.md) — Linux 及 macOS 可选构建的 Tesseract 配置
- [发布指南](docs/RELEASING.md) — 构建脚本、GitHub Actions 发布流程与验收清单
- [安全策略](SECURITY.md) — 漏洞反馈方式与本地数据存储说明

---

## 参与贡献与致谢

欢迎提交 Issue 或 Pull Request！参与代码贡献前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

SnapLingo 基于并受益于以下优秀开源项目：[Tauri](https://tauri.app/)、[React](https://react.dev/)、[PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)、[ocr-rs](https://github.com/zibo-chen/ocr-rs)、[MNN](https://github.com/alibaba/MNN) 与 [Tesseract](https://github.com/tesseract-ocr/tesseract)。

## 许可证

本项目基于 [MIT License](LICENSE) 开源。随包分发的第三方组件及字体保留其各自许可声明，见 [Noto Sans](src-tauri/assets/fonts/LICENSE-NotoSans.txt) 与安装包内附带的第三方许可清单。
