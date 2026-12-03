# SnapLingo

[English](README.md) | 简体中文

一款集**截图标注、滚动长截图、离线与云端 OCR、多引擎及自定义 AI 翻译、桌面贴图、统一资料库**于一体的跨平台桌面效率工具，基于 Tauri 2、React 18、TypeScript 与 Rust 构建，原生支持 macOS 12+ 与 Windows 10 / 11，并提供 Linux 开发与 CI 构建支持。

---

## 核心功能

- **截图与标注**：支持区域、窗口及 macOS 界面元素自动检测，提供跟随鼠标的像素放大镜与取色器（RGB/HEX）；内置矩形、椭圆、箭头（支持曲线控制）、直线、画笔、荧光笔、区域高亮、模糊、聚光灯、文字、马赛克、橡皮擦等标注工具，支持复制、保存、收藏与桌面贴图。
- **滚动长截图**：实时捕获滚动视口并拼接长图，自动保留固定页眉页脚、支持反向滚动收回及撤销最近片段，完成后一键复制与保存 PNG。
- **OCR 文字识别**：支持截图 OCR、静默截图 OCR（直接复制到剪贴板）与上传图片 OCR；内置系统原生 OCR（macOS Apple Vision / Windows OCR）、离线 `PaddleOCR small`（PP-OCRv6, MNN CPU），并支持配置百度 OCR、Google Cloud Vision OCR、Azure AI Vision OCR 及 Linux / 可选构建的 Tesseract。
- **多引擎与 AI 翻译**：支持划词、截图和独立窗口翻译，可同时激活多个引擎对比并拖拽排序；内置 Google、有道、Bing 网页翻译、百度、DeepL / DeepLX、腾讯云 TMT、阿里云机器翻译、火山引擎机器翻译、Google Cloud Translation 与小牛翻译。自定义 OpenAI、Anthropic、Gemini 兼容 Provider 支持学术论文与 GitHub 翻译策略、富文本翻译、请求频率、并发数、段落批量及 temperature 设置。服务列表区分公开网页接口与需凭证的免费额度/试用；有道当前演示接口要求登录，可能无法匿名调用。
- **桌面贴图**：支持选区或剪贴板图片置顶贴图，提供缩放、透明度调节、灰度/反色、边框切换、分组管理、缩略图模式及多种导出操作。
- **系统语音与统一资料库**：集成原生系统语音合成（macOS 与 Windows）朗读原文与译文；采用菜单栏/托盘常驻形态，通过设置窗口统一管理快捷键、服务、网络代理、应用内更新与跨来源资料库（历史记录与收藏夹）。

> 完整交互规范与设计细节见[功能与界面规范](docs/FEATURES.md)，首版发布说明见 [v0.0.1 Release Notes](docs/releases/v0.0.1.md)。

---

## 下载与安装

安装包由 GitHub Actions 原生构建并发布至 [GitHub Releases](https://github.com/gamilian/snaplingo/releases)，每次发布均附带 `SHA256SUMS.txt` 校验清单与构建来源描述文件（`*.build.json`）。

| 平台 | 默认产物 | 安装方式 |
| --- | --- | --- |
| macOS 12+ · Apple Silicon | `snaplingo-v0.0.3-macos-aarch64.dmg` | 退出旧进程后，将 `SnapLingo.app` 拖入“应用程序”启动 |
| macOS 12+ · Intel | `snaplingo-v0.0.3-macos-x86_64.dmg` | 退出旧进程后，将 `SnapLingo.app` 拖入“应用程序”启动 |
| Windows 10 / 11 · x64 | `snaplingo-v0.0.3-windows-x86_64-setup.exe` | 运行安装器（另提供 `.msi` 安装器与 `-portable.zip` 便携包） |

### 平台说明与系统权限

- **macOS**：发布包使用固定自签名证书签名，未经 Apple 公证。首次启动如被 Gatekeeper 拦截，请前往 **系统设置 → 隐私与安全性** 点击 **“仍要打开”**。截图需要 **屏幕录制** 权限；划词取词与界面元素检测按需引导授予 **辅助功能** 权限（未授予时仍可正常使用手动翻译与上传图片 OCR）。
- **Windows**：安装包与可执行文件暂未使用公开信任的代码签名。运行依赖 Microsoft Edge WebView2 Runtime：标准安装器会在缺失时自动联网下载引导；便携版不内嵌 WebView2，需系统已安装对应运行时，详见[Windows 便携版说明](docs/WINDOWS_PORTABLE.md)。
- **Linux**：提供本地开发与 Ubuntu 原生 CI 测试/打包验证，暂不发布官方二进制包；X11 / Wayland 桌面交互仍需对应桌面环境实机验证。详细构建、签名与验收流程见[发布指南](docs/RELEASING.md)。

---

## 默认快捷键与配置

### 常用默认快捷键

所有全局快捷键、贴图边框键及截图编辑器单键均可在 **设置 → 概览与快捷键** 中自定义或检测冲突：

| 功能 | 默认快捷键 | 说明 |
| --- | --- | --- |
| 截屏 | `F1` | 进入区域/窗口截图与标注 |
| 截屏并自动复制 | `⌘F1` / `Ctrl+F1` | 选区完成后自动复制到剪贴板 |
| 贴图 / 恢复贴图 | `F3` | 在截图编辑中贴图，或从剪贴板贴图 |
| 隐藏 / 显示所有贴图 | `⇧F3` / `Shift+F3` | 切换所有桌面贴图显隐 |
| 切换到另一贴图组 | `⌘F3` / `Ctrl+F3` | 切换当前显示的贴图分组 |
| 划词翻译 | `⌥D` / `Alt+D` | 获取选中文本并在结果浮窗翻译 |
| 截图翻译 | `⌥S` / `Alt+S` | 框选区域识别文字并翻译 |
| 显示翻译窗口 | `⌥A` / `Alt+A` | 打开或聚焦翻译窗口手动输入 |
| 截图 OCR | `⇧⌥S` / `Shift+Alt+S` | 框选区域并展示 OCR 识别结果 |
| 静默截图 OCR | `⌥C` / `Alt+C` | 框选区域后台识别并直接复制文字 |
| 上传图片 OCR | `⌥O` / `Alt+O` | 选择本地图片文件进行 OCR 识别 |

> 在截图编辑器选定区域后，按 `S` 可进入**滚动长截图**模式，滚动原页面后点击“完成”或按 `Enter` 自动复制并保存 PNG。

### 默认配置

| 配置项 | 默认值 |
| --- | --- |
| 翻译服务 | Google 翻译（支持多服务并发扩展） |
| OCR 引擎 | System OCR（macOS Apple Vision / Windows OCR），随包内置离线 PaddleOCR small（MNN CPU） |
| 默认语言 | 源语言 `自动检测`，目标语言 `中文简体 (zh-CN)` |
| 划词 / 截图翻译窗口位置 | 鼠标位置 |
| 手动翻译窗口位置 | 居中 |
| OCR 窗口位置 | 鼠标位置 |
| 截图放大镜 | 默认开启，12× 倍率 |
| 滚动长截图最大高度 | 50,000 像素（达到上限自动完成输出） |

- Windows 系统 OCR 需在系统语言设置中安装对应语言的 OCR 功能包；切换至随包内置的 `PaddleOCR small`（纯 CPU MNN 推理）可完全离线识别文本，无需安装系统语言包。
- 覆盖升级或使用应用内更新时，会保留 `snaplingo.db` 中已保存的设置、服务配置、凭据、历史记录与收藏夹。

---

## 本地开发与验证

### 环境要求

- **Node.js 22.12+** 与 **npm**（`.nvmrc` 指定 Node.js 22）
- **Rust 稳定版**（版本约束见 [src-tauri/Cargo.toml](src-tauri/Cargo.toml)）
- 平台原生依赖：
  - **macOS**：Xcode Command Line Tools
  - **Windows**：Rust MSVC 工具链、Visual Studio C++ Build Tools 与 WebView2 Runtime
  - **Linux (Ubuntu/Debian)**：GTK 3、WebKitGTK 4.1、Ayatana AppIndicator、Tesseract/Leptonica、PipeWire、Clang 与 `libxdo` 等，完整列表见 [CONTRIBUTING.md](CONTRIBUTING.md)

### 常用命令

```bash
# 安装前端依赖
npm ci

# 启动桌面端开发模式（自动准备内置 OCR 模型资源并开启热重载）
npm run tauri:dev
```

运行测试与静态检查：

```bash
npm run verify
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo check --locked --manifest-path src-tauri/Cargo.toml --all-targets
```

构建与验证桌面安装包：

```bash
npm run tauri:build         # 构建并验证当前平台安装包
npm run tauri:build:beta    # 清理旧前端与 release 产物后重新构建
npm run release:verify      # 仅校验已有构建产物而不重新编译
npm run licenses:generate   # 重新生成随包分发的第三方许可清单
```

> 更多构建、签名、CI 发布与排障流程见[发布指南](docs/RELEASING.md)。

---

## 架构与目录结构

SnapLingo 采用**面向领域的分层与端口/适配器架构**（Frontend：`Views -> Application -> Platform -> Tauri`；Backend：`Commands -> Application <- Infrastructure`，由 `Composition` 统一组装依赖，并通过架构测试强制约束依赖方向）：

```text
src/
  domain/           前端共享领域类型、快捷键与许可清单数据
  application/      窗口工作流、状态转换与窄端口契约
  platform/tauri/   Tauri 命令调用、事件解析与窗口适配
  composition/      各窗口运行时组装入口
  views/            设置、截图工作区、长截图、贴图与结果窗口界面
  components/       跨窗口复用 UI 与图标组件
  stores/           面向视图的 Zustand 状态投影
  styles/           主题变量与全局样式
src-tauri/src/
  domain/           Rust 领域模型与默认配置定义
  application/      截图、OCR、翻译、TTS、热键、设置、资料库与更新流程
  infrastructure/   OS、Tauri 窗口、SQLite、HTTP/LLM、快捷键与原生 OCR 适配
  commands/         IPC 边界参数转换与错误映射
  composition/      运行时依赖装配（主入口为 composition.rs）
script/             开发、OCR 资源准备、签名校验与发布脚本
docs/               产品与界面规范、发布指南及平台配置文档
```

---

## 文档导航

| 文档 | 说明 |
| --- | --- |
| [English README](README.md) | 英文项目主文档 |
| [功能与界面规范](docs/FEATURES.md) | 功能行为、快捷键、界面设计规范、图标体系与默认配置 |
| [架构总览](ARCHITECTURE.md) | 模块分层边界、窗口与运行时装配图、跨平台策略与强制约束 |
| [领域语言](CONTEXT.md) | 核心领域概念、工作流定义与依赖方向词汇表 |
| [贡献指南](CONTRIBUTING.md) | 开发环境配置、编码规范、提交要求与验证清单 |
| [发布指南](docs/RELEASING.md) | 构建脚本、GitHub Actions 发布流程、macOS 自签名与排障验收 |
| [Windows 便携版说明](docs/WINDOWS_PORTABLE.md) | 便携 ZIP 目录结构、WebView2 要求与升级方式 |
| [Tesseract 安装指南](docs/TESSERACT_SETUP.md) | Linux 与可选 macOS 构建下的 Tesseract OCR 安装与排障 |
| [v0.0.1 发布说明](docs/releases/v0.0.1.md) | 首版功能概览、下载方式与校验说明 |

---

## 参与贡献

欢迎通过 Issue 或 Pull Request 参与改进。提交前请阅读[贡献指南](CONTRIBUTING.md)并完成本地测试检查。Commit 信息推荐遵循简短的 Conventional Commits 规范（例如 `feat: add capture tools`、`fix: handle OCR errors`、`docs: update installation guide`）。

## 许可证

本项目基于 [MIT License](LICENSE) 开源。随安装包和便携包分发的第三方组件及字体资源保留其各自许可声明，包括 [Noto Sans](src-tauri/assets/fonts/LICENSE-NotoSans.txt) 与构建生成的第三方许可清单。
