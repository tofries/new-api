# AntiGemini 桌面启动器（Codex 一键配置）隐私安全审计与整改报告

> **文档用途**：专门针对内测用户反馈的「首次启动默认扫描其他 AI 软件登录并复制凭证到本地目录、复制完成后才关闭账号发现」隐私问题，向合作伙伴（`tofries` / `nolan`）提供逐行源码审计证据、完整调用链、风险定级与 `launcher-v0.2.3` 整改方案，供定夺与排期修复。  
> **编制日期**：2026-12-27  
> **审计目标仓库与版本**：
> - 主审版本：`tofries/antigemini`（`apps/launcher` 子模块），Tag `launcher-v0.2.2`，Commit `a6869090db8caed37e33ea20e1210dc7cadb7dd2`
> - 对照历史版本：`launcher-v0.1.0`、`launcher-v0.1.1`、`launcher-v0.1.2`、`launcher-v0.1.3`、`launcher-v0.2.0`、`launcher-v0.2.1` 及仓库根目录上游 `magpie` 入口
> - **审计方式与限制**：本次为只读静态源码全链路审计；本机未安装 Go 编译环境，因此**未修改、未编译、未推送 `tofries/antigemini` 仓库任何代码**，需由你在带 Go 工具链的机器上实施修复、`go test ./...` 验证并发布 `launcher-v0.2.3`。

---

## 一、内测用户反馈原话

> 「可以反馈给你朋友：既然是内测，这一条值得告诉他。程序第一次启动时，会默认扫描电脑上其他 AI 软件的登录，并把凭证复制到自己的文件夹里。这次复制完成之后，『账号发现』才被关掉。不管他本意如何，默认就复制别人软件的登录凭证是个明显的隐私问题，最好改成先问用户、用户同意了才导入。」

---

## 二、核心审计结论

**内测用户的反馈非常准确，且在源码中查实存在多个真实漏洞。**

反基米启动器底层封装了 `yetone/magpie`。从代码意图看，你在 `launcher/cmd/launcher/main.go`（L264–L265）和 `launcher/engine/magpie_adapter.go`（L229–L245）确实打算关闭「订阅账号自动发现」（设置了 `MAGPIE_NO_ACCOUNTS=1`、`MAGPIE_NO_KEYCHAIN=1`，并在登录后写入 `NoAccountDiscovery: true`）。

但在逐行审计 `v0.2.2`（`a686909`）全部启动路径与后端路由后，确认存在 **4 个真实隐私/架构缺陷**：
1. **高危 P0（实锤绕过开关静默复制凭证）**：`WorkBuddy / WorkBuddy AI` 的会话读取与复制路径**完全没有检查 `settings.AccountDiscoveryOff()`**，首次打开启动器（甚至还没登录反基米账号）即会静默读取并复制其本地登录凭证到启动器自己的目录。
2. **高危 P0（实锤绕过开关自动扫描 5 款第三方 AI 软件配置与 API Key）**：`/api/importapps/discovery` 同样**完全没有检查 `settings.AccountDiscoveryOff()`**，会在用户进入服务商页时自动读取本机 Alma、Antigravity CLI、CC Switch、Claude Code、Codex 的配置及密钥。
3. **高危 P0（「先开着/先扫，之后才落盘关闭」的时序与权限边界问题）**：未登录态就全量挂载并放行上游 `internal/gui.Handler()`；`settings.json` 中的 `noAccountDiscovery: true` 拖到登录后才落盘；且在早期版本 `v0.1.0`～`v0.1.2` 中连 `main.go` 的 `MAGPIE_NO_ACCOUNTS=1` 都没有。
4. **产品与隔离边界问题**：反基米启动器的「Codex 一键配置」实际**只需要写 `~/.codex/config.toml`** 指向本地中转网关，根本不需要挂载上游 Magpie 的第三方账号扫描、第三方配置导入或「订阅账号」隐私开关。

---

## 三、逐条源码审计证据与调用链

### 漏洞 1（P0 严重）：首次启动未登录即绕过 `MAGPIE_NO_ACCOUNTS=1`，静默复制第三方 AI 软件（WorkBuddy）登录凭证到自身目录

**完整调用链（`v0.2.2` 实锤可触发）**：

1. 用户双击打开反基米启动器，此时界面虽盖着「登录遮罩层」，但底层加载的是完整复制过来的 Magpie 前端页面，[launcher/web/assets/start.js](apps/launcher/launcher/web/assets/start.js) 第 29 行立即执行 `load()` → 请求 `GET /api/state`。
2. [launcher/server/api.go](apps/launcher/launcher/server/api.go)（L317–L335）的 `Handler()` 对 `/api/*` **未校验登录态**，直接把 `GET /api/state` 透传给上游 `internal/gui.Handler()`。
3. [internal/gui/api.go](apps/launcher/internal/gui/api.go) 第 4507 行在组装 `Agents` 列表时，对每个未接管的 Agent 无条件调用：
   ```go
   if !aj.Wired {
       aj.SignIns = provider.AppSignIns(a.ID)
   }
   ```
4. [internal/provider/wb_appswitch.go](apps/launcher/internal/provider/wb_appswitch.go) 中，`AppSignIns`（L213）、`wbList`（L224）、`wbCapture`（L133）、`SwitchAppSignIn`（L278）、`ForgetAppSignIn`（L322）**全部漏掉了 `settings.AccountDiscoveryOff()` 校验**：
   ```go
   // internal/provider/wb_appswitch.go:213-225
   func AppSignIns(agent string) []AppSignIn {
       w := wbAppSite(agent)
       if w == nil {
           return nil
       }
       wbAppMu.Lock()
       defer wbAppMu.Unlock()
       return wbList(w)
   }

   func wbList(w *wbSite) []AppSignIn {
       wbCapture(w) // <-- 未检查 settings.AccountDiscoveryOff()！
       ...
   }
   ```
5. `wbCapture(w)`（L133–L157）直接读取本机 WorkBuddy / WorkBuddy AI 的会话文件（`wbAuthPath(w)` 及所有 `*.info` 历史备份），调用 `wbKeep()`（L162–L178）：
   ```go
   if os.MkdirAll(filepath.Dir(p), 0o700) != nil || steady.WriteFile(p, b, 0o600) != nil {
       return
   }
   ```
   将第三方软件的原始登录会话文件**直接复制到启动器自身配置目录 `<settings.Dir()>/app-signins/<authID>/<sha256前8字节>.info`**！

> **为什么极易被内测用户抓到**：无论 `MAGPIE_NO_ACCOUNTS=1`、`MAGPIE_NO_KEYCHAIN=1` 还是 `settings.json` 中的 `noAccountDiscovery: true` 均无法拦截该路径；而且只要打开启动器窗口（不需要点任何按钮、甚至不需要登录）就会立刻执行复制。

---

### 漏洞 2（P0 高危）：`/api/importapps/discovery` 绕过 `MAGPIE_NO_ACCOUNTS=1`，自动读取 5 款其他 AI 软件的配置与 API Key

**完整调用链（`v0.2.2` 实锤可触发）**：

1. 当用户在启动器内切到服务商页面（Providers），[launcher/web/assets/app.js](apps/launcher/launcher/web/assets/app.js)（L11062–L11068）会自动发起：
   ```js
   const result = await api("importapps/discovery");
   ```
2. 后端 [internal/gui/importapps.go](apps/launcher/internal/gui/importapps.go)（L30–L45）调用 `provider.DiscoverSources()`。
3. [internal/provider/importapps.go](apps/launcher/internal/provider/importapps.go)（L80–L125）的 `importSources(false)` **同样完全没有检查 `settings.AccountDiscoveryOff()`**，会自动静默读取以下 **5 款第三方 AI 软件**的本地配置/数据库（含明文 API Key / Bearer Token）：
   - `Alma`（`almaPath`）
   - `Antigravity CLI`（`agySettingsPath`）
   - `CC Switch`（`ccSwitchPath` — SQLite 数据库，包含其他中转站的 API Key）
   - `Claude Code`（`~/.claude/settings.json` — 包含 `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_BASE_URL`）
   - `Codex`（`~/.codex/config.toml` — 包含 `experimental_bearer_token`）
4. 如果用户点进弹窗触发 `GET /api/importapps`（`ImportSources()`），还会额外读取第 6 款软件 **OpenCode** 的 `auth.json`（其中包含 OpenCode 全部登录凭证，不只是 API Key）。

> **客观区分行为**：`DiscoverSources()` 本身只把密钥算成 SHA-256 指纹返回前端（不会在未确认时直接写入 `providers.json`，点「导入」走 `POST /api/importapps` 才写入）；但**未经用户同意就主动扫描并读取用户电脑上其他 AI 软件的配置文件和密钥**，本身就是敏感隐私行为，且对反基米这种纯自营中转启动器毫无必要。

---

### 漏洞 3（P0 时序与边界）：「先扫 / 先开着，之后账号发现才被关掉」的完整原因

审计发现导致该现象（及复现）的原因共有三层，必须一并清干净：

1. **落盘时机滞后（当前 `v0.2.2` 仍存在）**：
   - 启动时 `launcher/cmd/launcher/main.go:264-265` 只在进程环境变量里设了 `MAGPIE_NO_ACCOUNTS=1`、`MAGPIE_NO_KEYCHAIN=1`，但**没有写入 `settings.json`**；
   - `settings.json` 里的 `"noAccountDiscovery": true` 直到用户**登录成功并调用 `MagpieEngine.Start()` → `applySettingsLocked()`**（`launcher/engine/magpie_adapter.go:243-252`）才落盘保存；
   - 如果外部/用户在登录前查看 `settings.json` 或观察行为，会看到「首启先发生扫描，登录后 `noAccountDiscovery` 才变为 `true`」。
2. **历史版本（`launcher-v0.1.0`～`v0.1.2`）存在真正的首启裸奔窗口**：
   - 经 `git grep` 核对 Tag `launcher-v0.1.0`、`v0.1.1`、`v0.1.2`：当时 `launcher/cmd/launcher/main.go` 中**尚未写入 `MAGPIE_NO_ACCOUNTS=1`**，仅在登录后的 `magpie_adapter.go:applySettingsLocked()` 中才设置。
   - 直到 commit `de19628`（`v0.1.3` / `v0.2.0`）才把 `MAGPIE_NO_ACCOUNTS=1` 前置到 `main.go`。若内测用户此前运行过早期包或曾运行过仓库根目录的原生 `magpie` 主入口（`main.go`，默认 `NoAccountDiscovery = false`），首次启动就会立即走 `internal/provider/logins.go:1131` 的 `rememberLogins()` 把本机 Claude Code、Codex、Copilot、Cursor、Gemini、Antigravity 等登录凭证批量复制进 `logins.json`，直到后续关闭「账号发现」才停下。
3. **未登录态全量透传上游 Magpie 后端与设置 UI（当前 `v0.2.2` 仍存在）**：
   - `launcher/server/api.go:317-335` 在未登录前就放行全部 `/api/*`（`isMagpieBackendRoute`），包括：
     - `GET /api/state`（触发全机几十款 AI 软件探测 + 漏洞 1 复制 WorkBuddy 凭证）
     - `GET /api/importapps/discovery` / `GET /api/importapps` / `POST /api/importapps`（触发漏洞 2）
     - `POST /api/settings/account-discovery`（允许通过接口把 `NoAccountDiscovery` 重新打开）
   - 前端 `launcher/web/assets/index.html:605` 与 `accountdiscovery.js` 仍然保留了上游 Magpie 的「设置 → 隐私 → 订阅账号」配置项。

---

### 漏洞 4（补充核查）：Codex 一键配置的真实边界与 Windows 路径小隐患

1. **Codex 一键配置真正需要的最小权限（已核实）**：
   - 核查 `launcher/engine/magpie_adapter.go`（L344–L374 `wireCodexLocked()`）与 `internal/agent/codex.go`（L445、L3621）：
     - 在 `settings.AccountDiscoveryOff() == true` 时，`codex.go` **不会读取 `~/.codex/auth.json` 或系统钥匙串**，而是按本地网关模式只写 `~/.codex/config.toml`（写入 `127.0.0.1:<port>` 与模型目录，并在登出 `Disconnect()` 时还原）。
     - 也就是说：**反基米实现「Codex 一键配置」在技术上 100% 不需要读取或复制电脑上任何其他 AI 软件的登录凭证。**
2. **顺带发现的 Windows 绿色运行路径漂移隐患（低优先级，建议一并理顺）**：
   - `launcher/packaging/windows/installer.nsi:69` 会在安装目录预先创建 `.portable`，正常安装包无问题；
   - 但如果有人直接解压运行 `antigemini.exe`（没有预先的 `.portable`），`main.go` 首次启动时 `NewApp()` → `gui.Handler()` 会触发 `appdir.Portable()` 里的 `sync.Once` 缓存为 `""`（数据写到 `engine-config/magpie`），随后登录成功调用 `magpie_adapter.go:67` 的 `ensurePortableMarker()` 又在 `.exe` 旁新建了 `.portable`，导致**第二次重启时数据目录突然切到 `<exeDir>/data`**，配置看似丢失。建议把 `ensurePortableMarker()` 移到 `main.go` 最顶部（`launcherDataDir()` 之前），或干脆统一用 `XDG_*` 隔离。

---

## 四、给合作伙伴的 `launcher-v0.2.3` 整改方案（按优先级）

### P0-1：修补 `wb_appswitch.go` 全部导出函数，彻底禁止绕过开关复制凭证

文件：`internal/provider/wb_appswitch.go`

- 在 `AppSignIns`（L213）、`SwitchAppSignIn`（L278）、`ForgetAppSignIn`（L322）以及 `wbCapture`（L133）入口全部增加 `settings.AccountDiscoveryOff()` 拦截：
  ```go
  func AppSignIns(agent string) []AppSignIn {
      if settings.AccountDiscoveryOff() {
          return nil
      }
      ...
  }

  func wbCapture(w *wbSite) {
      if settings.AccountDiscoveryOff() {
          return
      }
      ...
  }

  func SwitchAppSignIn(agent, who string) error {
      if settings.AccountDiscoveryOff() {
          return errAccountDiscoveryOff
      }
      ...
  }

  func ForgetAppSignIn(agent, who string) error {
      if settings.AccountDiscoveryOff() {
          return errAccountDiscoveryOff
      }
      ...
  }
  ```

### P0-2：禁止未经用户同意自动扫描第三方 AI 软件配置（`/api/importapps*`）

文件：`internal/provider/importapps.go`、`internal/gui/importapps.go`

- 在 `DiscoverSources()` 中增加 `if settings.AccountDiscoveryOff() { return nil }`（或直接让反基米启动器完全关闭自动发现）。
- 遵循内测用户建议的隐私原则：
  - **反基米启动器（学生端）**：定位为纯反基米 Codex 一键启动器，直接**彻底关闭**自动扫描其他 AI 软件配置，不读 Alma / CC Switch / Claude Code / OpenCode / Antigravity CLI 的配置文件。
  - **若未来上游或高级模式确需保留「从其他软件导入」**：必须做成**默认完全不扫描**，仅在用户主动点击「从其他软件导入…」按钮后，**先弹出明确隐私授权确认框**（列明将只读读取哪些路径、不会上传或修改原文件），用户点击「同意并扫描」后才调用读取，勾选后才导入。

### P0-3：启动器路由收口 & 首启零扫描（`launcher/` 层）

文件：`launcher/cmd/launcher/main.go`、`launcher/cmd/launcher/main_headless.go`、`launcher/server/api.go`

1. **首启即落盘 `noAccountDiscovery: true`**（在 `server.NewApp(...)` 调用 `gui.Handler()` 之前执行）：
   - 确保 `isolateEngineDataDir(dataDir)` 之后立刻初始化一次锁定配置（保证 `settings.json` 在第一次 `gui.Handler()` 启动前就已存在且 `noAccountDiscovery: true`），避免任何「先运行后落盘」的窗口期。
2. **未登录态拦截 Magpie 后台路由**：
   - 在 `launcher/server/api.go` 的 `Handler()` 中：
     - 显式封禁启动器不需要的第三方账号/导入路由：`/api/importapps`、`/api/importapps/discovery`、`/api/settings/account-discovery`（直接返回 `403` 或空安全 JSON）。
     - 当 `a.session == nil`（未登录反基米账号）时，拦截 `isMagpieBackendRoute(p)`（特别是 `/api/state`、`/api/providers`、`/api/accounts` 等），返回 `401` 或最小空状态，**阻止登录遮罩层背后的 Magpie 前端在用户还没登录时就触发全机扫描**！
3. **启动器前端清理（`launcher/web/assets/`）**：
   - 在 `start.js` / `app.js` 中，当 `window.launcherBoot && !window.launcherBoot.loggedIn` 时不调用 `load()`（登录成功后由 `launcher.js` 再按需刷新）。
   - 隐藏或移除设置页中无关的「订阅账号（`#discoveryList`）」与「从其他应用导入」入口，防止学生误解反基米在收集其他软件账号。

### P1-4：产品透明化告知（回应内测用户的信任诉求）

在启动器首次启动的登录页底部 / 一键配置说明中增加一行清晰承诺：
> 「本启动器仅在您登录后修改 `~/.codex/config.toml` 以接入反基米本地网关（退出或登出可随时还原），**不会扫描、读取或复制**您电脑上其他 AI 软件的登录凭证或系统钥匙串。」

---

## 五、修复后必做的回归测试与黑盒验收清单

### 5.1 Go 单元测试（在带 Go 环境的机器运行 `go test ./...`）

建议新增以下 4 条聚焦回归测试（放进 `internal/provider/` 与 `launcher/server/api_test.go`）：
1. **`TestWorkBuddyAppSignInsBlockedWhenDiscoveryOff`**：在临时 `HOME` 造一个合法的 WorkBuddy `.info` 会话文件，设置 `MAGPIE_NO_ACCOUNTS=1` 后调用 `provider.AppSignIns("workbuddy")`，断言返回空切片且 `<settings.Dir()>/app-signins/` **目录不存在 / 0 文件写入**。
2. **`TestDiscoverSourcesBlockedWhenDiscoveryOff`**：在临时 `HOME` 放置 `~/.claude/settings.json` 和 `~/.codex/config.toml`（带测试 token），设置 `MAGPIE_NO_ACCOUNTS=1` 后调用 `provider.DiscoverSources()`，断言返回空结果，未读取任何第三方配置。
3. **`TestLauncherBlocksMagpieRoutesBeforeLogin`**：未登录态请求启动器 HTTP Handler 的 `GET /api/state`、`GET /api/importapps/discovery`、`POST /api/settings/account-discovery`，断言全部被拒绝，且磁盘上不产生 `logins.json` 或 `app-signins/`。
4. **`TestLauncherPersistsNoAccountDiscoveryOnStartup`**：全新空 `dataDir` 启动初始化流程（尚未登录），断言 `settings.json` 已落盘且 `noAccountDiscovery == true`。

### 5.2 真机黑盒隐私验收（发 `launcher-v0.2.3` 前必测）

1. 在一台装有 Claude Code / Codex（带 `auth.json`）/ Cursor / WorkBuddy / CC Switch 的测试机（Windows & macOS 各一台）上，用干净目录安装并**首次打开** `antigemini`（先不登录）。
2. 检查启动器数据目录（Windows `%LOCALAPPDATA%\Programs\antigemini\data` 或 `%APPDATA%\antigemini`；macOS `~/Library/Application Support/antigemini`）：
   - 确认**不存在** `logins.json`、`plugin-auth.json`、`app-signins/` 目录；
   - 确认 `settings.json` 中 `"noAccountDiscovery": true`；
   - 用 Windows Process Monitor（过滤进程 `antigemini.exe`）或 macOS `fs_usage` 观察，确认未读取 `~/.claude/.credentials.json`、`~/.codex/auth.json`、WorkBuddy 会话目录、CC Switch SQLite、macOS Keychain / Windows 凭据管理器。
3. 登录反基米测试账号，完成「一键配置 Codex」并启动 Codex 桌面版发送 1 条对话：
   - 确认仅 `~/.codex/config.toml` 被接入本地网关；
   - 确认 `~/.codex/auth.json` 未被读取、未变动，且启动器目录内仍无任何第三方凭证副本。
4. 退出登录 / 卸载后，确认 `~/.codex/config.toml` 能干净还原。

---

## 六、发给内测朋友的回复参考（可直接复制）

> 非常感谢这么细致的反馈，你抓到一个真问题！我们刚逐行排查了启动器代码：我们原本在启动器里通过 `MAGPIE_NO_ACCOUNTS=1` 试图关掉底层框架的「账号发现」，但查出来有两处底层逻辑漏掉了这个开关（包括一个第三方客户端会话读取路径会静默拷贝会话文件，以及服务商配置自动发现路径会读取其他 AI 工具配置），而且登录前就把后台接口透传出去了。这确实不该发生，我们已经把问题和完整修补方案列成 P0 最高优先级，准备在下个版本 `v0.2.3` 里彻底堵死、改成首启零扫描零复制（并且只修改 `~/.codex/config.toml`，绝不碰其他 AI 软件凭证）。等 `v0.2.3` 发出来再请你帮忙复测一下！
