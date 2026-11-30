# 构建、发布与验收指南

适用仓库：`gamilian/snaplingo`。本文档涵盖本地构建脚本、零付费 GitHub Actions 发布流程、macOS 固定自签名证书配置、免费 Windows 签名接入说明以及实机验收与排障速查。

---

## 1. 本地开发与构建脚本

### 环境前置要求

- **Node.js 22.12+** 与 **npm**（`.nvmrc` 指定 Node.js 22）
- **Rust 稳定版**（版本声明见 [src-tauri/Cargo.toml](../src-tauri/Cargo.toml)）
- **macOS**：Xcode Command Line Tools（`xcode-select --install`）。DMG 打包由 `script/fix-macos-release-signing.mjs` 直接调用系统自带 `/usr/bin/hdiutil`（`ULMO` 压缩）生成，无需额外安装第三方 DMG 工具。
- **Windows**：Rust MSVC 工具链、Visual Studio C++ Build Tools（打包脚本会从中复制 Visual C++ 运行库 DLL）、WebView2 Runtime。
- **Linux**：参考 [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) 及 [CONTRIBUTING.md](../CONTRIBUTING.md) 安装系统依赖。

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run tauri:dev` | 启动桌面开发模式（前后端热重载 + 自动准备 OCR 资源） |
| `npm run verify` | 执行 TypeScript、死代码检查、前端测试与生产构建 |
| `npm run ocr:prepare` | 按 `script/ocr-assets.json` 校验并准备内置 `PP-OCRv6 small` MNN CPU 模型与字典 |
| `npm run licenses:generate` | 从锁定的 Rust/npm 依赖及随包字体/OCR 许可生成 `src/domain/thirdPartyNotices.json`（`npm run build` 会校验其是否过期） |
| `npm run tauri:build` | 统一桌面发布入口：检查各清单版本一致、构建前端与 release bundle、生成 Windows 便携 ZIP 并校验当前平台所有产物 |
| `npm run tauri:build:beta` | 清理旧 `dist/` 与 `target/release/` 产物后执行完整发布构建 |
| `npm run release:verify` | 仅对已有 release bundle 执行完整性与签名校验，不重新编译 |

- 避免绕过统一入口直接运行 `npm run tauri build`；统一入口负责版本一致性检查、macOS 外部动态库打包/重签/DMG 重建及 Windows 便携包生成。
- macOS 构建会设置 `CI=true` 跳过 Tauri 的 Finder AppleScript 布局步骤，避免请求“控制 Finder”自动化权限；最终仍由 `script/fix-macos-release-signing.mjs` 生成带 `Applications` 符号链接并完成签名的 DMG。
- 如需为独立 Apple 公证流程构建（需拥有 Developer ID 证书与 `notarytool` 钥匙串凭据）：

```bash
# 预先通过 xcrun notarytool store-credentials 创建 profile
SNAPLINGO_NOTARIZE=1 \
SNAPLINGO_NOTARY_PROFILE=SnapLingoNotary \
SNAPLINGO_CODESIGN_IDENTITY="Developer ID Application: Example (TEAMID)" \
npm run tauri:build
```

---

## 2. 发布产物与支持范围

| 平台 | 默认产物 | Release 文件名 | 构建位置 | 默认签名 |
| --- | --- | --- | --- | --- |
| macOS 12+ / Apple Silicon | DMG | `snaplingo-vX.Y.Z-macos-aarch64.dmg` | Actions `macos-15`，原生 arm64 | 固定自签名证书 |
| macOS 12+ / Intel | DMG | `snaplingo-vX.Y.Z-macos-x86_64.dmg` | Actions `macos-15-intel`，原生 x64 | 与 arm64 同一张证书 |
| Windows 10 / 11 x64 | NSIS EXE、备选 MSI、便携 ZIP | `snaplingo-vX.Y.Z-windows-x86_64-setup.exe`、`snaplingo-vX.Y.Z-windows-x86_64.msi`、`snaplingo-vX.Y.Z-windows-x86_64-portable.zip` | Actions `windows-2022` | 未签名，可后续接入 SignPath Foundation |

- Windows 便携 ZIP 包含可执行文件、PP-OCRv6 small MNN 模型、配套字典、Visual C++ 运行库及许可声明；MNN CPU 静态链接在程序内，解压后直接运行 EXE。WebView2 仍是系统依赖，ZIP 不打包该运行时，用户数据与安装版共用。详细用法见 [Windows 便携版说明](WINDOWS_PORTABLE.md)。离线 WebView2 安装包单独构建，不重复发布便携 ZIP。
- macOS 构建最低版本为 12.0，前端以 Safari 15 / Chromium 105 为目标，OCR 文本提取避免使用目标引擎不支持的正则回溯语法。Vision 自动识别语言在 macOS 13+ 启用，macOS 12 使用指定的识别语言。不得只改 `Info.plist` 来降低最低版本，必须重新编译并通过所有内嵌二进制的 deployment target 校验。
- macOS 官方包默认使用 Vision 系统 OCR 与随包内置的离线 PaddleOCR small（MNN CPU），不依赖 Homebrew 或 Tesseract。Linux 默认启用 Tesseract 与 PaddleOCR small。开发者如在 macOS 上显式需要 Tesseract，可安装 Tesseract 与语言包后运行 `npm run tauri:build -- --features tesseract-ocr`（该自定义包非自包含官方包，脚本仍校验所有动态库路径、架构与最低系统版本）。
- 最低系统版本属于构建约束，不代替真机验收；公开发布前需在 macOS 12–15+ 与 Windows 10 / 11 x64 真机完成安装、授权与交互验收。

---

## 3. GitHub 配置与费用边界

1. 使用个人 GitHub 账号管理公开仓库；开启双重验证（2FA）并保管恢复码。
2. 仓库 **Settings → Actions → General** 允许运行所需 Actions。默认 `GITHUB_TOKEN` 保持只读；Release job 单独声明 `contents: write`，无需长期 PAT。
3. 工作流只使用标准托管 runner，所有入口 job 均限制 `github.event.repository.private == false`，转为私有仓库时自动跳过而不消耗付费额度。
4. 不启用 larger runner 或付费签名服务；在账号 Billing 页面检查 Actions 预算设置并启用到额阻断。
5. 普通 CI 不上传大文件；手动/测试分支产物只保留 3 天，tag 发布时将最终安装包保存在 GitHub Release。

---

## 4. macOS 固定自签名证书

同一张证书和私钥必须用于两个 macOS 架构及所有版本。证书名称相同不代表身份相同；不要在每次 Actions 运行时重新生成证书，也不要切回 ad-hoc。

仓库 **Settings → Secrets and variables → Actions** 需要以下配置：

| 类型 | 名称 | 内容 |
| --- | --- | --- |
| Secret | `MACOS_CERTIFICATE_P12` | 包含证书与私钥的加密 P12 文件，Base64 编码 |
| Secret | `MACOS_CERTIFICATE_PASSWORD` | 该 P12 的导出密码 |
| Variable | `MACOS_CERTIFICATE_SHA1` | 同一证书的 40 位 SHA-1 指纹，无冒号 |

本机身份保存在 `~/.snaplingo/codesign/`（导出为 `SnapLingoLocalCodeSigning.p12`，密码在 `keychain-password.txt`）；本地构建可通过 `SNAPLINGO_CODESIGN_IDENTITY` 指定同一身份。配置 GitHub Secrets 时应通过标准输入写入，避免密钥进入命令行参数或日志。

`script/import-macos-certificate.mjs` 会先核对证书指纹，再导入临时钥匙串、配置 `codesign` 访问并加入搜索列表；缺少配置、密码错误或指纹不匹配会直接终止构建而不回退为 ad-hoc。导入时不修改系统信任；app 的 designated requirement 绑定固定证书身份而非每次构建变化的 `cdhash`。工作流结束时清理临时钥匙串。

安装用户无需导入任何根证书。使用相同证书和 `com.snaplingo.app` bundle ID 更新版本可保持一致的代码签名身份；首次从网络下载仍需用户在 **系统设置 → 隐私与安全性 → 仍要打开** 中放行。

---

## 5. GitHub Actions 工作流使用方式

### CI：每次 push / PR（`.github/workflows/ci.yml`）

在原生 `macos-15`、`macos-15-intel`、`ubuntu-24.04` 与 `windows-2022` runner 上执行：
- TypeScript、死代码检查（`npm run check`）、前端测试（`npm test`）、`ocr:prepare`、Rust 格式/测试/check 与 `bundled_small_smoke` 真实模型识别测试；
- 打包验证（macOS CI 使用临时 ad-hoc 签名，安装并启动两次；Windows 分别校验 NSIS、MSI 与便携 ZIP 安装及启动；Linux 校验构建产物与 OCR worker）。

### Desktop packages：手动构建测试包（`.github/workflows/release.yml`）

在 **Actions → Desktop packages → Run workflow** 选择目标分支触发（`codex/release-*` 分支的 push 也会触发）：
- 默认产出两个 macOS DMG、Windows 在线 EXE/MSI 与便携 ZIP；勾选 `windows_offline` 时额外产出离线 WebView2 安装包。
- 全部成功后可在运行页 **Artifacts** 下载对应包（保留 3 天，含 `SHA256SUMS.txt` 与 `*.build.json`）。

### Tag 发布：创建 Release 草稿

1. 同步更新 `package.json`、`package-lock.json`（根版本）、`src-tauri/Cargo.toml`、`Cargo.lock`（根包版本）与 `src-tauri/tauri.conf.json`，提交变更。
2. 从 [RELEASE_NOTES_TEMPLATE.md](RELEASE_NOTES_TEMPLATE.md) 复制创建 `docs/releases/vX.Y.Z.md`，填写面向用户的更新内容、安装说明与已知限制（工作流会拒绝缺失 notes 或含占位符 `TODO`/`TBD` 的发布）。
3. 在发布提交上推送匹配版本的 tag：

   ```sh
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

4. 工作流在构建矩阵开始前统一校验版本与 tag，完成全平台构建、安装冒烟测试与校验值汇总后，创建 GitHub Release **草稿**；完成人工实机验收后点击 Publish release。

发布编译使用 Thin LTO、单个 codegen unit 并剥离调试符号；macOS 最终签名 DMG 使用 `ULMO`（LZMA）压缩。

---

## 6. 免费 Windows 代码签名接入（SignPath Foundation）

当前默认发布未签名 EXE/MSI（无需任何外部账号）。后续如需接入免费开源签名，可向 **SignPath Foundation** 申请免费 OSS 证书与 HSM 托管签名：
- 资格条件：采用 OSI 认可的开源许可证（项目已使用 [MIT License](../LICENSE)）、公开可核验的持续维护与已有发布产物、全员启用 GitHub / SignPath 2FA、在主页与下载页声明 Code signing policy 与真实隐私政策，以及在 GitHub-hosted runner 构建并保留每次正式签名的人工批准。
- 获批后的 CI 流程顺序：GitHub-hosted Actions 构建未签名产物 → 通过 `signpath/github-action-submit-signing-request` 提交签名请求 → 维护者人工批准 → 下载已签产物 → 重新执行安装测试与计算 `SHA256SUMS.txt` → 上传 Release。不要在签名后再复用旧校验值，也不要用外层 NSIS 签名代替内部可执行文件签名。

---

## 7. 验收边界、必测场景与排障速查

### 自动化已覆盖范围

版本一致性、产物可执行与非空、macOS 签名完整性 / 固定证书指纹 / 最低系统版本 / 动态库路径与架构、DMG 挂载校验、Windows NSIS/MSI/便携 ZIP 安装与多次启动存活。未公证自签名包与 ad-hoc 包的 `spctl` 拒绝属于预期行为；文档与脚本不要求用户关闭 Gatekeeper、清除 quarantine 或手动修改 TCC 数据库。

### 公开发布前必测场景

| 场景 | 验收要求 |
| --- | --- |
| 浏览器下载、首次安装 | macOS 通过“隐私与安全性 → 仍要打开”放行；Windows 按设备策略运行 |
| 拒绝所有权限 | 可跳过权限引导，设置、文本翻译与上传图片 OCR 正常工作 |
| 仅授予屏幕录制 | 可正常截图、截图 OCR 与截图翻译；无需先授予辅助功能 |
| 使用划词与元素检测 | 按需提示授予辅助功能；未授权时优雅回退而不闪退 |
| Windows WebView2 缺失 | 在线版联网自动引导安装；离线版在断网测试机正常安装 |
| Windows OCR 语言缺失 | 给出明确提示；安装对应系统 OCR 语言包或切换内置 `PaddleOCR small` 后正常识别 |
| 真实覆盖安装更新 | 同架构、同证书、同 bundle ID 覆盖安装（或应用内检查更新下载校验并打开安装器），保留数据库、服务配置、历史与收藏 |
| 多屏与混合 DPI 缩放 | Windows 混合 DPI、macOS Retina 与外接屏截图及选区坐标准确 |
| 滚动长截图 | 原页面可持续滚动，固定页眉/页脚只保留一次，反向回滚、撤销、高度上限与失败保底输出正常，控制窗不入画 |
| 标注与贴图 | 模糊、聚光灯、区域高亮、圆角、曲线箭头与文字导出一致；改键与冲突检测生效；贴图位置、边框与 UI 缩放正常 |
| 选区拖动与输入就绪 | 遮罩与十字光标出现后按下、拖动、松开应形成选区并进入编辑；`Esc` 可退出 |

### 截图与快捷键排障速查

Release 版日志默认启用，应用日志写入应用数据目录的 `snaplingo.db`，可在 **通用设置 → 日志与维护** 查看与清理。排查选区输入时，可开启 **实验性功能 → 性能监控** 观察 `[capture-input]` 与 `selection_pointer_down` / `selection_pointer_up`。

| 症状 | 优先排查项 |
| --- | --- |
| 按快捷键没反应 | 后端注册的 accelerator 是否与设置匹配（默认截图 `F1`）；日志中是否有全局热键注册失败记录 |
| 快捷键一次触发两次 | 全局快捷键回调是否只处理 `ShortcutState::Pressed` |
| 截图黑屏、白屏或只截到自己 | 是否遵循“先冻结桌面快照，再显示隐藏态的 capture 窗口”，切勿在截屏前隐藏 `main` / `pin-*` 或提前 `show()` overlay |
| overlay 出现但背景持续未加载 | `get_capture_session`、冻结图像传输与前端解码是否成功；选区可先显示，依赖图像的编辑操作等待解码就绪 |
| 选区后无编辑结果 | 确认前端进入 `CaptureWorkspace` 预览/编辑态并走统一 `application/capture/output.rs` 输出管线 |
| 已授权仍反复提示权限 | 检查 bundle ID（`com.snaplingo.app`）与签名是否绑定固定证书而非 `cdhash` / ad-hoc；在“通用设置 → 系统权限 → 授权遇到问题？”中使用针对性 `tccutil reset` 后重新授权 |
| 权限缺失仅提示一次 | macOS 截屏前需每次调用 `CGPreflightScreenCaptureAccess()` / `CGRequestScreenCaptureAccess()` 并向上层返回错误提示，不得使用一次性抑制标记 |
