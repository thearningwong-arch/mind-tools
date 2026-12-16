# Mind Lite · 中文思维导图

一款支持 Windows、macOS 和浏览器的离线思维导图编辑器。无需注册，没有会员功能，应用不限制文件数量。编辑、排版、存储和导出都在当前设备完成，无需后台服务或在线字体。

## 下载 Mind Lite

| 平台 | 选择版本 | 使用方法 |
| --- | --- | --- |
| 网页版 | [单文件 HTML](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.0/Mind-Lite.html) | 下载后用 Chrome 或 Edge 打开，无需安装 |
| 网页版 · 自行部署 | [网站部署包 ZIP](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.0/Mind-Lite-Web.zip) | 解压并将全部文件部署到 HTTPS 静态服务器 |
| Windows 电脑版 · 1.1.1 | [Windows x64 安装包 EXE](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.1/Mind-Lite-Windows-x64-Setup.exe) | Windows 10 / 11，选择安装位置时可浏览或输入目录，如 `D:\Apps\Mind Lite` |
| Mac 电脑版 · Apple 芯片 | [M 系列 ZIP](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.0/Mind-Lite-Mac-Apple-Silicon.zip) | macOS 13 及以上，解压后将应用拖入「应用程序」 |
| Mac 电脑版 · Intel | [Intel ZIP](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.0/Mind-Lite-Mac-Intel.zip) | macOS 13 及以上，解压后将应用拖入「应用程序」 |

Mac 用户可在苹果菜单的「关于本机」中查看芯片或处理器。Windows 版没有发行者签名，Mac 版只有临时签名，未经 Apple 公证。系统可能限制安装。

[全部版本](https://github.com/thearningwong-arch/mind-tools/releases) · [Windows 1.1.1 校验值](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.1/SHA256SUMS.txt) · [网页和 Mac 1.1.0 校验值](https://github.com/thearningwong-arch/mind-tools/releases/download/v1.1.0/SHA256SUMS.txt) · [使用与迁移说明](使用说明.md)

## 开始使用

**桌面版**　请参阅[安装、旧版迁移和图片操作](使用说明.md)。此项目由 `thearningwong-arch/design-tools` 的 `mind-lite/`（提交 `df00d3e2a7030fe76de8a7e6bdd72be8262afa14`）迁入，保留版本 1 的 JSON 结构和原有网页版。

**单文件版**　下载新版 `Mind-Lite.html` 或执行 `npm run portable` 构建，用近期版本的 Chrome 或 Edge 打开。程序、样式、图标和 PDF 中文字体都包含在文件里。部分受管理的浏览器禁止本地 HTML 或限制其存储权限，遇到这种情况请用下面的网页版。

**网页版**　在源码目录安装依赖并运行。推荐 Node.js 22.13+ 或 24 和 npm，交付时测试使用 Node.js 24。初次安装依赖需要联网，打包产物无需连接外网。

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

浏览器打开 `http://127.0.0.1:4173/`。首次访问时等待后台缓存完成，约 12 MB。在支持 Service Worker 的浏览器中，此后同一地址可离线刷新。也可以把整个 `dist/` 部署到 HTTPS 静态站点。开发服务器不启用离线缓存。

**第一次画图**　首次打开会显示「产品发布计划」。点击左上角文件名，选择「新建」。双击中心主题改名，按 Enter 确认。按 Tab 写下第一条分支，确认后按 Enter 继续添加同级主题。

## 操作

[按画图顺序查看完整操作说明](使用说明.md#从新建到导出)。顶部工具栏可添加联系、外框、概要、笔记和超链接。按住 Ctrl、⌘ 或 Shift 单击多个主题，可以一起添加外框或概要。双击线或框可写说明。双击空白处新建自由主题。

- 选中主题后点击左侧图片加号、拖入图片或粘贴截图。右侧样式面板可以替换、移除和调整显示大小。图片和文字一起参与布局及导出。图片优先于火箭插画显示，移除图片可恢复原插画。

- 按住画布空白处拖动平移，使用滚轮或触控板缩放。右下角提供缩小、重置比例、放大、适应画布和专注模式。
- 选择主题后在右侧「样式」调整字体、字号、粗斜体、文字和背景色、圆角、图标、连线形状、颜色及粗细。点击空白处回到「画布」，可收起或重新展开面板。
- 拖动非中心主题可以调整位置，子树会随之移动。把主题中心拖到另一个主题上，看见虚线高亮后松开即可改变父级。拖到中心主题的另一侧可以改变一级分支方向。布局会保留父子层级和最小间隔。
- 鼠标指向主题可新增子主题或折叠分支，点击折叠计数可展开。左侧工具栏支持全部折叠、全部展开、自动整理。切换思维导图、逻辑图、组织结构图、时间轴或矩阵会清除手动偏移，可撤销。
- 在大图中，超过 300 个可见主题且缩放低于 28% 时显示简化总览。点击总览放大局部，或用查找跳到目标主题。导出使用完整数据。
- 中文输入时建议先双击或按 F2。输入法选词期间 Enter 保留给输入法。文本框中的复制、撤销等使用浏览器原生行为。

| 快捷键 | 功能 |
| --- | --- |
| Tab / Enter | 新建子主题 / 同级主题。中心主题按 Enter 新建分支 |
| Shift + Enter / Ctrl + Enter | 在前方添加同级主题 / 插入父主题 |
| 空格 / F2 / 双击 | 编辑选中主题，直接打字可覆盖原文 |
| Alt + ↑ / ↓ | 调整同级顺序 |
| Ctrl + Delete / Ctrl + D | 仅删除当前主题，子主题提升一级 / 创建副本 |
| Ctrl + Shift + R / B / N | 建立联系 / 添加外框 / 编辑笔记 |
| Ctrl + ] / Ctrl + K | 创建概要 / 编辑超链接 |
| Ctrl + N | 新建导图 |
| Enter / Shift + Enter / Esc | 编辑时确认 / 换行 / 取消 |
| 方向键 | 选择相邻主题 |
| Ctrl + / | 折叠或展开当前分支 |
| Ctrl + C / X / V | 复制、剪切、粘贴。相同页面内可跨文件粘贴整个分支，也可粘贴普通文本 |
| Delete / Backspace | 删除选中分支，中心主题受保护 |
| Ctrl + Z / Ctrl + Shift + Z / Ctrl + Y | 撤销 / 重做 / 重做 |
| Ctrl + O / Ctrl + F / Ctrl + S | 文件管理 / 查找替换 / 保存并导出 JSON 备份 |
| V / H | 选择 / 抓手 |
| 1 / 0 | 适应画布 / 重置至 100% |
| F / ? | 专注模式 / 查看快捷键 |

macOS 用 ⌘ 代替 Ctrl，⌥ 代替 Alt，⌘+⌫ 仅删除当前主题。V、H、1、0、F、? 等单键请先按 Esc 取消选择再用。左下角问号可切换概要快捷键。浏览器占用快捷键时请用界面按钮，右键菜单也提供常用主题操作。

## 文件与隐私

点击顶部文件名可搜索、新建、打开、重命名、复制、删除和导入导图。导入 Mind Lite 版本 1 的 JSON 会创建独立文件，保留现有导图。文件删除需确认，无法通过撤销恢复。应用不读取 XMind 专有格式。

每次确认编辑后自动写入 IndexedDB。顶部显示保存状态。未提交的输入在当前标签页有临时草稿。撤销栈保留最近 80 次操作，刷新或切换文件会重置。请避免在多个标签页同时编辑同一文件。

**建议定期导出 JSON。** HTML 程序文件不包含个人导图。数据与浏览器配置、站点来源及存储配额有关。更换浏览器、主机名、端口或移动本地 HTML 可能访问不到原数据。隐私模式、清理网站数据或系统回收空间可能导致数据丢失。「保存失败」时请立即导出 JSON。

## 导出与打印

右上角「导出」提供五种格式。PDF、SVG、PNG 包含全部未折叠的可见主题，无需先缩小画布。网格、控件、选中框不会导出。需要整棵树时，先展开全部分支。

| 格式 | 使用建议 |
| --- | --- |
| PDF | 矢量连线、节点和图标，可选择及搜索的中文文字。支持 A4、A3、A2、Letter 和自定义纸张，横向或纵向，毫米边距，等比居中适应单页。自定义边长 10–5000 mm，边距小于短边一半。大型导图建议用更大的纸张 |
| SVG | 可缩放的路径和文字，实际字形依赖查看设备的字体 |
| PNG | 1–4 倍，默认 3 倍。超过 8,000 万像素或单边 32,767 像素时会提示降低倍率，具体上限还取决于设备 |
| Markdown | 导出大纲、笔记、链接、内嵌图片、外框、联系和概要，含折叠内容 |
| JSON | 保留全部主题、图片、笔记、超链接、标注、折叠状态、手动偏移和样式，用于备份或继续编辑 |

PDF 统一嵌入随应用分发的中文字体子集，保留字号、粗斜体、颜色和折行。宋体、等宽字体的字形可能与编辑器不同。字体范围以 Noto Sans SC 为准，部分罕见字与彩色表情可能缺字。

## 开发、构建和测试

在本目录执行。开发模式使用 Vite，默认端口为 3000。

```sh
npm ci
npm run dev
```

生产构建和测试在另一个终端执行。浏览器测试需要两个构建结果。

```sh
npm run build
npm run portable
npm test
npx playwright install chromium
npm run test:browser
```

- `npm run build` 做 TypeScript 类型检查并生成 `dist/`。PDF 引擎按需加载，Vite 可能提示主程序和 PDF 分块大于 500 kB。
- `npm run portable` 生成 `portable/Mind-Lite.html`，包含字体和许可声明。单文件测试在断网的 Chromium 上只提供此 HTML 响应，不依赖文件系统网页权限。
- 如已有系统 Chromium，可用 `CHROMIUM_PATH` 指向浏览器程序，Linux 默认检测 `/usr/bin/chromium`。测试会临时使用 4173 端口。
- 可选深度检查需安装 Poppler 的 `pdftotext`、`pdfimages`，以及 Python 包 PyMuPDF。执行 `CHECK_PDF=1 npm run test:browser`，或在 PowerShell 先执行 `$env:CHECK_PDF = '1'`。该检查还会验证 3,000 个主题的文本完整性、示例图的 94 个汉字实际渲染及页边距。
- 单元测试覆盖五种布局的节点重叠、导出边界、折叠、异常 JSON、SVG 转义及一万节点深链。浏览器测试覆盖输入法组合事件、快捷键、拖拽、撤销重做、刷新恢复、文件管理、断网使用、关联标注、查找替换及五种格式。真实系统输入法与打印机仍建议在目标设备上复核。

## 代码结构与桌面构建

| 目录 | 用途 |
| --- | --- |
| `src/core` | TypeScript 文档模型、树布局、原创图形、Zustand 编辑状态及 IndexedDB 存储 |
| `src/components` | React Flow 画布、总览、属性面板和对话框 |
| `src/export` | 共用矢量图形数据、PDF 和 SVG / PNG 导出、文件下载 |
| `src/style.css` | Tailwind CSS、浅深色主题和窄屏适配 |
| `tests`、`scripts` | Vitest、Playwright、PDF 核验与打包辅助脚本 |
| `desktop/` | Electron 入口和应用元数据。构建目录 `desktop/web/` 自动生成 |
| `scripts/desktop/` | 打包、原生图标、Windows 安装器、macOS 文件哈希核对和桌面测试 |

桌面版只加载内置资源，使用固定的 `mindlite://app` 来源和 IndexedDB 保存导图。窗口隔离、渲染进程沙箱默认开启。导出使用系统保存对话框，关闭时等待写入完成。

使用 Node.js 22.13+ 或 24，在仓库根目录运行 `npm ci`。桌面版第一次启动或打包需要下载对应平台的 Electron。用 `npm run desktop` 开发运行，或用 `npm run build:desktop` 构建后在有图形环境的机器上执行 `npm run test:desktop`。桌面测试使用独立临时资料目录。可用 `TEST_ELECTRON` 指定本机 Electron 的绝对路径，测试已打包程序时另设 `TEST_PACKAGED=1`。

按所需平台执行以下命令，产物在 `release/`。Windows 安装器需要 NSIS 3.11 或更新版本，`makensis` 应在 PATH 中，也可设置 `MAKENSIS`。Mac 打包需要 zip、unzip 和 macOS 自带的 codesign。在 Linux 交叉构建 Mac 包时需要 Python 3 和 apple-codesign 0.29 的 `rcodesign`（可设 `RCODESIGN`）。

```sh
npm run package -- win32-x64
npm run package -- darwin-arm64 darwin-x64
```

也可用 `ELECTRON_ZIP_DIR` 指向预下载的 Electron 官方 ZIP 目录，脚本会先与已锁定版本的 SHA-256 比对。请串行打包，或将多个目标按顺序传给同一条命令。macOS 交叉构建会跳过 Electron Framework 上的 ASAR 摘要强制检查，保留 Info.plist 中的摘要。脚本校验临时签名的代码页和资源哈希，无法替代发行证书签名、Apple 公证或目标平台安装测试。正式分发前请在对应系统签名和验证。

## 字体和第三方许可

- 内嵌字体由 [Google Fonts 的 Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 生成，采用 SIL OFL 1.1。许可见 `public/OFL.txt`。已包含字体，无需在日常构建中重新生成。使用 FontTools 时可执行 `python scripts/font.py <可变字体文件路径>` 生成固定字重、按四字节对齐的 TTF，以兼容 PDF 字体子集。
- 使用 React、React Flow、Tailwind CSS、Lucide、pdf-lib 等开源项目。运行时依赖许可见 `public/THIRD_PARTY_NOTICES.txt`，可用 `node scripts/notices.mjs` 更新。
