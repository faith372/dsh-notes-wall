# 便签墙 · Notes Wall

一个给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）用的便签墙插件：左侧栏一个图标，点开就是一整面便签，随手记灵感。

![icon](icon.svg)

## 功能

- **左侧栏入口**：面板图标区多一个便签图标，悬停显示「便签墙」，点击切到主面板。
- **速记**：打开即聚焦输入框，`Ctrl + Enter` 贴到墙上（`Enter` 换行）。
- **随机配色**：新便签默认从 6 种颜色里随机抽取，并避开上一条用过的颜色；想固定颜色就点调色板里的色块（骰子按钮回到随机）。
- **手动尺寸**：拖动便签右下角 ↘ 手柄可同时改宽高，松手即保存；**双击手柄**恢复自动尺寸。文字超长时在便签内滚动，不撑高卡片。
- **文字样式**：`Aa` 面板调整条便签的字号（11–28 px），以及加粗 / 斜体 / 下划线 / 删除线。
- **置顶 / 搜索 / 两步删除**：置顶的排在前面；搜索按关键字过滤；删除需点两次确认（4 秒后自动复原）。
- **跟随主题**：配色全部取自 DSH 的主题变量，深浅色都正常；便签底色用 `color-mix` 与当前层级色混合。
- **本机持久化**：便签存在 `$DSH_HOME/notes-wall/notes.json`，重启不丢。

## 安装

v1.1.1 适配 DSH 0.4.x，保留旧版的加载范围，不新增最低版本限制。更新时保留原来的插件名和数据路径，无需导出便签。运行 `npm test` 可用临时目录验证旧数据读取、更新、重载和界面注册。

这是一个 **bundle**（Host 半 + Client 半），通过 DSH 的插件管理器安装：

1. 打开 DSH → 插件（Plugins）→ 安装 → **从本地目录安装**，选择本仓库目录；或
2. 让 Agent 调用插件管理器的 `install_bundle`，`target` 指向本目录的绝对路径。

安装后侧栏会出现便签图标；Host 半在下次页面加载/重载时生效，前端模块刷新页面即可看到。

## 数据与安全

- 便签文档：`$DSH_HOME/notes-wall/notes.json`（Windows 通常是 `%USERPROFILE%\.dsh\notes-wall\notes.json`）。
- 接口只挂在 DSH 本机 Web 服务上（`/plugin/notes-wall`），并且只接受**环回地址 + 同源 JSON 写入**；跨站、非 JSON、非本机请求一律 403。

## 结构

| 文件 | 作用 |
|---|---|
| `package.json` | bundle 清单：`dsh.bundle.patch` + `dsh.client`，以及 locale / icon 导出 |
| `cordis.patch.yml` | 往 profile 里插入一行 `notes-wall` 插件 |
| `index.js` | Host 半：便签存储（原子写入）、`/plugin/notes-wall` 路由、校验与限流 |
| `client.js` | Client 半：侧栏入口、便签墙面板、拖拽调尺寸、文字样式（无构建，纯 `React.createElement`） |
| `locale/*.json` | 插件管理器里的标题与描述（中/英） |
| `icon.svg` | 插件图标 |

## 已知限制

- 文字样式是**整条便签级**的（字号、加粗、斜体、下划线、删除线各作用于整张卡片），暂不支持"只给某几个字加粗"。
- 没有富文本编辑器，编辑时看到的是纯文本。

## License

[MIT](LICENSE)

---

## English

A sticky-note wall for DeepSeek Harness: one sidebar entry, a wall of notes with random colours, drag-to-resize cards, per-note font size and bold / italic / underline / strikethrough, pinning, search and two-step delete. Notes persist in `$DSH_HOME/notes-wall/notes.json`; the HTTP surface is loopback-only and same-origin.

Install it as a bundle through DSH's plugin manager (install from a local directory, or `install_bundle` pointed at this folder).
