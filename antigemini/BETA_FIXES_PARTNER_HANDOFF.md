# AntiGemini（反基米）内测整改、钱包改造、Bug 复测与上线交接说明

> **文档用途**：供合作伙伴（`tofries` / `nolan`）完整审阅本轮全部代码改动、实测验证结果、发现并修复的 Bug、未测项与限制，以及需要你在拥有 OVH / Cloudflare / Sub2API / Go 构建权限的机器上**拍板定夺并执行**的上线清单。  
> **编制日期**：2026-12-26  
> **当前部署现状总览**：
> - ✅ **已自动部署生效**：测试站前端 `https://test.antigemini.com`、测试站成长服务 `antigemini-growth-test`、共享网关 `gateway-caddy`（`infra/gateway/Caddyfile`，已含 `dl.antigemini.com` 回源块、静态强缓存、`/v1/*` 连接池调优）、腾讯云国际 EdgeOne 下载加速域名 `https://dl.antigemini.com`（DNS + 免费边缘 HTTPS 证书均已生效）。
> - ⏸️ **尚未上线正式站（等你定夺后手动执行）**：正式站前端 `web-prod`（`ai.antigemini.com` / `ai2.antigemini.com`）、正式站成长服务 `antigemini-growth-prod`、OVH 上重新生成 Codex 镜像清单（`make codex-mirror-sync`）、正式站 New-API `QuotaForNewUser` / `RetryTimes` 参数同步（`make sync-prod-options APPLY=1`）。
> - 🔒 **明确红线**：本轮改动**未修改正式站任何模型倍率、缓存倍率或定价**；**未修改 `tofries/new-api` 上游 `web/` 目录或 Go 后端**（保持 `make newapi-sync-check` 零冲突）；**未修改 `tofries/antigemini` 启动器 Go 代码**。

---

## 一、全部 Git 提交索引（按时间倒序）

### 1.1 `tofries/new-api`（分支 `antigemini`，自 `4e41699` 起共 5 次代码提交）

| Commit SHA | 主题 | 涉及文件 | 说明 |
| :--- | :--- | :--- | :--- |
| `d476189` | `fix(antigemini): fix mobile footer overlap, download button spacing, and welcome bonus toast dedupe` | `antigemini/src/memphis/memphis.css`<br>`antigemini/src/memphis/membership.ts`<br>`antigemini/src/overrides/home/index.tsx`<br>`antigemini/src/overrides/download/index.tsx` | 修复终检发现的 3 项前端 Bug（移动端页脚猫贴纸遮挡 `ai2` 链接、`/download` 备用按钮缺空格、300 积分到账提示去重与 `user` 引用依赖防重请求） |
| `dad5dec` | `perf(download): route launcher installers through EdgeOne dl.antigemini.com with ai2 fallback` | `antigemini/src/memphis/assets.ts`<br>`antigemini/src/overrides/download/index.tsx`<br>`antigemini/src/overrides/home/index.tsx`<br>`antigemini/src/overrides/home/__tests__/redeem-validation.test.tsx` | 启动器主下载切至 EdgeOne `https://dl.antigemini.com/downloads/latest/*`，保留 `ai2.antigemini.com` 备用下载按钮；本地 `localhost`/`127.0.0.1` 自动回退相对路径 |
| `7c5cae1` | `fix(antigemini): refresh balance immediately on home and overview when 300pt welcome bonus is awarded` | `antigemini/src/memphis/membership.ts`<br>`antigemini/src/overrides/home/index.tsx`<br>`antigemini/src/overrides/overview/index.tsx` | 新用户在首页或控制台触发 300 积分自动补发时，前端立即拉取 `/api/user/self` 并刷新 React Query 概览缓存，无需手工刷新页面 |
| `581107b` | `fix(antigemini): auto-refresh 300pt welcome bonus, direct v0.2.2 downloads, and ai2 backup node switch` | `antigemini/src/memphis/assets.ts`<br>`antigemini/src/memphis/membership.ts`<br>`antigemini/src/overrides/auth-layout.tsx`<br>`antigemini/src/overrides/download/index.tsx`<br>`antigemini/src/overrides/footer.tsx`<br>`antigemini/src/overrides/home/index.tsx`<br>`antigemini/src/overrides/home/__tests__/redeem-validation.test.tsx` | 更新默认兜底安装包元数据至 `v0.2.2`（含 Windows ARM64）；全站新增 `ai.antigemini.com` ↔ `ai2.antigemini.com` 一键切换入口并保留路径与 `?aff=` 参数；新增 `welcomeBonusAwarded` 余额同步与提示 |
| `9708d11` | `feat(wallet): add wzyp product links, 98 tier WeChat payment (cs2ch9), and redeem fixes` | `antigemini/src/overrides/wallet/index.tsx`<br>`antigemini/src/overrides/home/index.tsx`<br>`antigemini/src/memphis/membership.ts`<br>`antigemini/vitest.config.ts`<br>`antigemini/src/overrides/wallet/__tests__/wallet-purchase-flow.test.tsx`<br>`antigemini/src/overrides/home/__tests__/redeem-validation.test.tsx` | 钱包四档（¥6/¥18/¥38/¥68）接入 `wzyp.cn` 专属商品链接；¥98 档改为微信好友支付（微信号 `cs2ch9`）；隐藏冲突的在线支付/Waffo/Creem 入口与旧发卡文案；修复弹窗兑换双击、200 HTML 兜底误判与首页空兑换码无提示问题 |

### 1.2 `tofries/antigemini-platform`（分支 `main`，自 `ee1da92` 起）

| Commit SHA | 主题 | 涉及文件 | 说明 |
| :--- | :--- | :--- | :--- |
| *(紧随 `7299904`)* | `fix(growth): pass welcome bonus env vars in docker-compose and add partner handoff doc` | `services/growth/docker-compose.yml`<br>`BETA_FIXES_PARTNER_HANDOFF.md` | 补齐 `NEW_USER_REGISTER_GIFT_POINTS` 与 `REGISTER_GIFT_REQUIRE_INVITE` 容器环境变量透传；提交本交接文档 |
| `7299904` | `fix(platform): guard welcome bonus against disabled users, harden option script main check, and bump new-api submodule` | `services/growth/src/storage.mjs`<br>`services/growth/test/rules-and-api.test.mjs`<br>`services/new-api/scripts/sync-prod-options.mjs`<br>`services/new-api/source` | 修复终检发现的 2 项后端/脚本 Bug：禁用账号（`status != 1`）不得领取 300 积分；修复 ESM 入口路径匹配；同步子模块至 `d476189` |
| `bb036de` | `perf(downloads): wire EdgeOne dl.antigemini.com for installers and Codex mirror manifest` | `infra/scripts/sync-codex-mirror.sh`<br>`infra/cloudflare/README.md`<br>`services/new-api/source` | `sync-codex-mirror.sh` 默认输出 `https://dl.antigemini.com/downloads/codex/...` 清单地址；更新 Cloudflare/EdgeOne 架构文档；同步子模块至 `dad5dec` |
| `c3b9a03` | `feat(gateway): add dl.antigemini.com origin block for EdgeOne and remove temp verification route` | `infra/gateway/Caddyfile` | 移除临时 EdgeOne 验证路由；新增 `dl.antigemini.com` 独立 HTTPS 回源站点（仅暴露 `/healthz`、`/downloads/*`、`/media/*`，加 `CORS` 与缓存头） |
| `5c766ad` | `chore(gateway): add temporary EdgeOne domain verification file route` | `infra/gateway/Caddyfile` | 临时放行 `/.well-known/teo-verification/gjx36l8dn6.txt` 完成 EdgeOne 站点归属权校验（已在 `c3b9a03` 清理） |
| `2e3b468` | `fix(growth): return welcomeBonusAwarded from checkin status for instant home balance refresh and bump new-api submodule` | `services/growth/src/server.mjs`<br>`services/growth/test/rules-and-api.test.mjs`<br>`services/new-api/source` | `/api/ag/checkin/status` 同步返回 `welcomeBonusAwarded`，支持新用户在首页即时触发余额刷新 |
| `b2c8507` | `revert(pricing): remove automatic model/cache ratio modification logic per operator setting` | `Makefile`<br>`services/growth/src/newapi-client.mjs`<br>`services/growth/src/rules.mjs`<br>`services/growth/src/server.mjs`<br>`services/growth/test/rules-and-api.test.mjs`<br>`services/new-api/scripts/sync-prod-options.mjs` | **彻底移除全部模型/缓存倍率自动修改代码**，确保严守运营设定的倍率（详查见第三节决策项 1） |
| `62a5afc` | `fix(platform): auto-grant 300pt signup bonus, sync 0.1x model cache ratios, tune gateway/mirror caching, and bump new-api submodule` | `Makefile`, `infra/cloudflare/README.md`, `infra/gateway/Caddyfile`, `infra/scripts/sync-codex-mirror.sh`, `services/growth/*`, `services/new-api/scripts/sync-prod-options.mjs`, `services/new-api/source` | 落地 300 积分幂等自动补发（请求触发 + 15s PG 补偿任务）、Caddyfile 静态强缓存 + `/v1/*` 连接池调优、Codex 200 MB 分片与 macOS 镜像同步、New-API 参数同步脚本（其中的倍率部分已由 `b2c8507` 全部回退） |

---

## 二、按业务模块与内测问题逐条详述改动

### 2.1 钱包充值改造（四档 `wzyp.cn` 专属商品 + ¥98 微信好友支付）

1. **五档映射关系**（位于 `antigemini/src/overrides/wallet/index.tsx`）：
   - `¥6` 体验卡 (`card_6`)：`https://wzyp.cn/item/vb52ff`
   - `¥18` 课设卡 (`card_18`)：`https://wzyp.cn/item/plbkxz`
   - `¥38` 熬夜主力卡 (`card_38`)：`https://wzyp.cn/item/djl6nj`
   - `¥68` 囤货卡 (`card_68`)：`https://wzyp.cn/item/ynbk8w`
   - `¥98` 档 (`card_98`)：引导添加微信号 **`cs2ch9`**（支持一键复制微信号），微信好友支付后由运营发兑换码，用户返回弹窗底部输入框核销。
2. **流程简化与防误导**：
   - 点击前四档时，弹窗顶部优先引导打开对应 `wzyp.cn` 商品链接，付款后返回当前弹窗并在下方输入兑换码。
   - 对 4 个 `wzyp.cn` 档与 `¥98` 微信档，隐藏原有的泛化外部领码链接、群内发卡旧说明，以及容易冲突的在线支付 / Waffo / Creem 通道。
   - 弹窗内容区支持独立滚动，常见桌面与小屏高度下兑换码输入框和按钮均保持可见可达。
3. **兑换与校验健壮性修复**：
   - 弹窗核销进行中时禁用输入框与提交按钮，防止双击重复提交。
   - 修复 `redeemGrowthCode()` 在 `/api/ag/recharge/redeem` 返回非 JSON（如网关回退 200 HTML）时误判为报错的问题，能正确回退原生 New-API `/api/user/topup`。
   - 修复首页「有兑换码？」表单（`#mp-code`）空输入或仅空格提交时无任何反馈的问题：现直接展示 `role="alert"` 红色提示 `请输入兑换码` + Toast，并自动聚焦输入框，不发送无效网络请求。

---

### 2.2 内测反馈 7 项问题逐条处理明细

| # | 原内测反馈内容 | 根因定位 | 本轮已落地改动 | 当前线上状态 | 剩余待合作伙伴操作 |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | **新用户注册没有自动送三百积分** | 正式站与测试站 New-API `QuotaForNewUser` 默认为 `0`，此前虽在文案写了「注册即领 300 积分」，但未自动入账。 | **双保险机制**：<br>1. `services/growth` 新增幂等补发（幂等键 `register_welcome:<uid>`，防并发/重放双发；排除管理员 `role >= 10`、禁用账号 `status != 1`、已有余额/已有调用/已付费老号；遇到超时错误不解锁防重复加额，普通失败自动释放可重试）。支持**登录请求即时触发**（`/api/ag/membership`、`/api/ag/checkin/status`、`/api/ag/invite/summary`）+ **PostgreSQL 每 15 秒后台兜底扫表**。<br>2. 前端收到 `welcomeBonusAwarded > 0` 立即拉取 `/api/user/self` 刷新余额并去重弹出欢迎 Toast。<br>3. `services/new-api/scripts/sync-prod-options.mjs` 支持将 New-API 原生 `QuotaForNewUser` 同步为 `1034483`（`300 / 145 × 500000`）。 | **测试站已生效**<br>正式站待部署 | 1. 拍板防刷策略（是否开 Turnstile / 是否开启仅邀请码送分 `REGISTER_GIFT_REQUIRE_INVITE=true`）。<br>2. 部署 `antigemini-growth-prod` + `web-prod`，按需执行 `make sync-prod-options APPLY=1`。 |
| **2** | **额度消耗积分速度快** | 经只读核查正式站 `https://ai.antigemini.com/api/pricing`：会员 `GroupRatio`（`1.00～0.88`）、`145 积分 = $1`、`quota_per_unit = 500000`、`gpt-6.3-astra` `$8/$40`、`gpt-6-luna` `0.05` 均与设计一致。<br>**唯一差异**：`docs/marketing-pricing.md` 第 70 行写 `gpt-6.3-astra` 缓存单价为 `$0.8/1M`（即 `0.1x`），但正式站 11 个 GPT-6/5.6/Codex 模型当前 `cache_ratio` 为空（New-API 默认按 `1.0` 全价计费），且 `gpt-5.6-sol/terra/luna` 配了 `create_cache_ratio = 1.25`。 | **按用户明确要求严守原倍率，本轮最终代码零改动任何模型/缓存倍率**（`b2c8507` 已彻底移除 `62a5afc` 曾引入的倍率同步逻辑，并加单测锁死永不触碰倍率）。 | **正式站倍率 100% 未动**（⚠️ 注：`62a5afc` 期间曾同步过一次**测试站** `CacheRatio`，详情见第三节决策项 1） | **请合作伙伴亲自定夺**：是否维持当前缓存 `1.0x` 全价计费，还是按 `docs/marketing-pricing.md` 自己在 `admin.antigemini.com` 补 `0.1` 缓存倍率。 |
| **3** | **下载启动器慢** | 原链路直经 Cloudflare 免费版回源 OVH 美西源站；前端兜底版本仍旧。 | 1. 接入**腾讯云国际 EdgeOne 免费版**（站点 `antigemini.com` / 加速域名 `dl.antigemini.com`，全球不含大陆，免备案，CNAME 接入，免费边缘 HTTPS 证书已生效）。<br>2. Caddyfile 新增 `dl.antigemini.com` 独立 HTTPS 回源站点（已上线共享网关）。<br>3. 前端主下载切至 `https://dl.antigemini.com/downloads/latest/*`，并在下载页保留「下载慢？换备用线路 (ai2) 下载」按钮。 | `dl.antigemini.com` 已全通生效；<br>`test.antigemini.com` 前端已生效；<br>正式站前端待部署 | 1. `make deploy-prod` 上线正式站前端。<br>2. 实测 22:30 晚高峰 EdgeOne 免费版单线程直连约 `150–273 KB/s`（比单线 CF 稳定，但仍受免备案海外节点晚高峰跨境带宽限制；如需满速 `5–15 MB/s`，见第四节 P2 方案）。 |
| **4 & 7** | **网址/网页有时候打不开** | 依赖单一 `00064000.xyz` SaaS 三网优选 CNAME，国内部分运营商晚高峰或局部 DNS 抽风时整站不可达；此前虽已有 `ai2.antigemini.com` 网关路由，但前端没有显式切换入口，且静态资源未配 `immutable` 强缓存。 | 1. Caddyfile 已上线 `/static/*` 1 年 `immutable` 强缓存与 `/brand/*`、`/fonts/*` 7 天缓存（大幅减少重复回源）。<br>2. 前端全站 4 处新增 `ai.antigemini.com` ↔ `ai2.antigemini.com` 显式备用线路切换入口（首页页脚、下载页、登录/注册页顶部、控制台页脚），且自动保留当前路径与 `?aff=` 邀请码。 | 网关缓存已生效；<br>`ai2.antigemini.com` 节点 HTTP 200 正常；<br>测试站前端已生效；<br>正式站前端待部署 | 1. `make deploy-prod` 上线正式站前端。<br>2. 可选在 Cloudflare `00064000.xyz` Cache Rule 补充 `/static/*` 缓存规则，减少回源波动。 |
| **5** | **启动器里面下载 Codex 速度慢** | `ChatGPT-x64.msix` 单文件约 855 MB，超过 Cloudflare Free 单文件 512 MB 缓存上限，导致每次必回源 OVH 美西；且无 macOS 镜像。 | 1. `dl.antigemini.com`（EdgeOne）已实测支持 `ChatGPT-x64.msix`（855 MB）和 `ChatGPT-arm64.msix`（877 MB）完整缓存命中（`eo-cache-status: HIT`）及 `206 Partial Content` 断点续传。<br>2. `infra/scripts/sync-codex-mirror.sh` 已升级：默认在 `latest.json` 输出 `https://dl.antigemini.com/downloads/codex/...` 绝对地址，同时自动切分 `200 MB` 分片（`.part00`～`.part04`，适配 Cloudflare 512 MB 限制与未来多线程下载）并镜像 macOS arm64 安装包。<br>3. 已核对现有启动器 `launcher/winlaunch/version.go`（`parseCodexMirrorManifest`）：**原生支持绝对 `https://` URL**，无需用户重装启动器即可生效！ | 脚本已入库；OVH 尚未重跑同步 | **只需在有 OVH SSH 权限的机器执行一次 `make codex-mirror-sync`**，现有 `v0.2.2` 启动器即可自动切到 `dl.antigemini.com` 下载 Codex！后续可在 Go 环境发 `v0.2.3` 实现多线程 Range 并发拉满速。 |
| **6** | **晚高峰时间模型无法连接** | 网关反代未显式调优连接池与上游响应超时；New-API `RetryTimes` 若为 `0` 遇到单次上游抖动/429/401 直接报错；核心根因更可能位于 `sub.antigemini.com`（Sub2API 号池晚高峰并发打满、单条加拿大 SOCKS5 代理出口拥堵或掉号）。 | 1. Caddyfile `/v1/*`、`/api/*` 已上线 `transport http` 调优（`dial_timeout 10s`、`response_header_timeout 300s`、`keepalive 90s`、`keepalive_idle_conns 256`、`keepalive_idle_conns_per_host 128`）。<br>2. `sync-prod-options.mjs` 支持把 `RetryTimes` 从 `0` 提至 `2`（仅重试瞬态上游错误，不改倍率）。 | 网关连接池已上线；<br>`RetryTimes=2` 待执行；<br>Sub2API 号池/代理未动 | **必须由合作伙伴在晚高峰排查并扩容**（详见第四节 P1：拉取晚高峰 `new-api-prod` / `sub2api` 日志、扩充热备账号、拆分多条独立住宅代理）。 |

---

## 三、深度 Bug 巡检发现与修复记录（含复测证据）

本轮完成代码静态审查、单测验证及 `https://test.antigemini.com/` 桌面端（`1280×800`）+ 移动端（`390×844`）真机浏览器巡检，**共发现并修复 6 个确认 Bug**，另记录 **2 个上游/外部观测项**：

### 3.1 已修复的 6 个 Bug

| 编号 | 模块与位置 | 问题现象（修复前） | 修复方案与 Commit | 复测验证结果 |
| :-: | :--- | :--- | :--- | :--- |
| **Bug 1** | 移动端首页页脚<br>`antigemini/src/memphis/memphis.css`<br>`antigemini/src/overrides/home/index.tsx` | 在 `390×844` 移动端真机浏览器中，新增的页脚 `ai2` 切换链接换行后与绝对定位的 `.mp-foot-cat`（160px 宽猫贴纸）发生 `160×48 px` 重叠，猫耳遮挡文字「路」且可能拦截点击。 | 为带猫页脚新增 `.mp-foot-has-cat` 与 `.mp-foot-in`：桌面端预留 `padding-right: 250px`；`≤860px` 移动端改为 `padding: 32px 0 120px` + `padding-right: 0`，使文字区与猫贴纸上下分离，同时保留点击摸猫彩蛋。<br>Commit: `d476189` | ✅ **线上测试站真机复测通过**：`test.antigemini.com/` `390×844` 实测 `ai2` 链接底部 `y=723.80px`，`.mp-foot-cat` 顶部 `y=749.69px`，**净垂直间距 `+25.89px`，重叠面积 `0px`**，肉眼截图清晰无遮挡。 |
| **Bug 2** | 下载页备用按钮文案<br>`antigemini/src/overrides/download/index.tsx` | 备用节点下载按钮渲染为 `下载慢？换备用线路 (ai2)下载`（右括号与「下载」之间缺少空格，且 Toast 拼接生硬）。 | 修正为 `下载慢？换备用线路 (ai2) 下载`，Toast 修正为 `已切换备用线路 (ai2)，正在下载 …`，并统一页脚 `.mp-foot-in` 样式。<br>Commit: `d476189` | ✅ **线上测试站复测通过**：`/download` 按钮实测文案为 `"下载慢？换备用线路 (ai2) 下载"`，桌面与 `390×844` 均无溢出。 |
| **Bug 3** | 首页 300 积分提示去重与重复请求<br>`antigemini/src/overrides/home/index.tsx`<br>`antigemini/src/memphis/membership.ts` | 1. 首页 `home/index.tsx` 未复用 `membership.ts` 的 `notifiedWelcomeUsers` 去重集合，首页与控制台互跳或 StrictMode 下可能重复弹出欢迎 Toast。<br>2. `loadUserExtras` 的 `useCallback` 依赖整个 `user` 对象，导致每次 `setUser` 刷新 `quota` 时都会触发额外一次 `/api/ag/checkin/status` 请求。 | 从 `membership.ts` 导出共享去重函数 `notifyWelcomeBonusOnce(userId, awarded)`；`home/index.tsx` 改按原始值 `userId` + `userAffCode` 作为依赖，合并用户资料时读取最新 Store 状态。<br>Commit: `d476189` | ✅ `oxlint` 0 告警、Vitest 12/12 通过、`rsbuild build` 通过。 |
| **Bug 4** | 禁用账号误领 300 积分风险<br>`services/growth/src/storage.mjs`<br>`services/growth/test/rules-and-api.test.mjs` | `claimRegisterWelcomeBonus` 与 15 秒后台 PG 扫表 `syncPendingWelcomeBonuses` 未检查 `public.users.status = 1`（New-API 中 `1=启用, 2=禁用`），被封禁的 0 余额账号可能被补发 300 积分。 | SQL 增加 `AND COALESCE(u.status, 1) = 1`，并在 `PostgresGrowthStore` 与 `FileGrowthStore` 中显式拒绝 `status != 1` 用户；新增禁用用户单测断言。<br>Commit: `7299904` | ✅ `node --test` 4/4 通过，确认 `status: 2` 禁用用户收到 `welcomeBonusAwarded = 0` 且触发 0 次加额同步。 |
| **Bug 5** | 参数同步脚本路径判定脆弱<br>`services/new-api/scripts/sync-prod-options.mjs` | 入口判定使用 `import.meta.url.endsWith(process.argv[1].replace(...))`，当部署路径含空格或中文（URL 编码）时会静默不执行 `main()`。 | 改为标准的 `path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)`。<br>Commit: `7299904` | ✅ `node --test` 4/4 通过（含 `computeOptionUpdates` 导入测试）。 |
| **Bug 6** | Growth 容器环境变量未透传<br>`services/growth/docker-compose.yml` | `server.mjs` 支持通过 `NEW_USER_REGISTER_GIFT_POINTS` 与 `REGISTER_GIFT_REQUIRE_INVITE` 控制赠分额度与邀请码准入开关，但 `docker-compose.yml` 的 `environment:` 段未声明透传，导致在 `.env` 中修改该开关不会传入容器。 | 在 `services/growth/docker-compose.yml` 补充透传两项环境变量（默认 `300` / `false`，完全兼容现有配置）。<br>Commit: 紧随 `7299904` | ✅ 配置核对完成，等待 OVH 重建容器后生效。 |

### 3.2 记录在案的外部/上游观测项（未擅自改动上游代码，请合作伙伴评估）

1. **登录页「注册」跳转未透传 `?aff=`**（上游 `web/` 行为）：
   - 浏览器巡检 `/sign-in?aff=DEMO88` 时确认：我们新增的顶部 `ai2` 切换链接正确保留了 `https://ai2.antigemini.com/sign-in?aff=DEMO88`，但页面内上游登录表单的「注册」文字链接指向 `/sign-up`（未携带 `?aff=DEMO88`）。
   - 正常邀请链接均直接指向注册页（`/register?aff=...` 或 `/sign-up?aff=...`），不会经过登录页，故未修改上游 `web/` 文件以保持零冲突。
2. **`/pricing` 价格卡片分组展示歧义**（前期只读巡检发现，属展示设计建议）：
   - 在 `/pricing` 选「全部分组」时，`gpt-5.6-sol` 卡片展示最低价 `$4.4 / $26.4`（对应 `blackdiamond` 88 折），而卡片下方分组标签首列显示 `gold +6`；切换到 `gold` 分组后价格变为 `$4.9 / $29.4`。建议后续若迭代定价页，可在价格旁标注「最低价（黑钻 88 折）」或按当前选中分组标明倍率，减少学生误解。
3. **`wzyp.cn` 四个商品页本地浏览器直连观测**：
   - `curl HEAD` 四个链接均返回 HTTP `200`，但本地网络下 Chrome 直开 6 元（`vb52ff`）和 18 元（`plbkxz`）曾出现 `ERR_CONNECTION_CLOSED`，且 `GET` 响应为 SPA 壳页。建议运营人员正式放量前在真实手机微信/浏览器中逐一点击 4 个档位确认小店商品上架状态与购买页可正常打开。

---

## 四、完整测试与验证矩阵（严格区分已测与未测）

### 4.1 自动化测试与构建验证（全部通过）

| 测试项 | 执行命令 / 范围 | 结果 |
| :--- | :--- | :--- |
| **Growth 后端与选项脚本单测** | `node --test services/growth/test/rules-and-api.test.mjs` | ✅ **4/4 通过**（V5 双轨加赠数学、会员/发卡/核销/邀请/阶梯签到 HTTP API、新用户 300 积分幂等/失败释放/超时锁定/禁用用户拦截/首页签到触发、`sync-prod-options` 幂等且不改倍率） |
| **前端代码静态检查** | `oxlint`（覆盖 `home/index.tsx`、`download/index.tsx`、`membership.ts`、`assets.ts`、`overview/index.tsx` 等全部修改文件） | ✅ **0 warnings, 0 errors**（95 条规则） |
| **前端单元测试（Vitest）** | `node ./node_modules/vitest/vitest.mjs run -c ../antigemini/vitest.config.ts` | ✅ **2 套件 12/12 通过**（`redeem-validation.test.tsx` 3/3 + `wallet-purchase-flow.test.tsx` 9/9：覆盖 4 个 `wzyp.cn` 精准链接、¥98 `cs2ch9` 微信指引、隐藏旧通道、防双击、空提交校验、`ai2` 与 `dl.antigemini.com` URL 拼接） |
| **前端生产构建（Rsbuild）** | `node node_modules/@rsbuild/core/bin/rsbuild.js build -c ../antigemini/rsbuild.config.ts` | ✅ **退出码 0**（`ready built in 7.69s`） |
| **Codex 镜像同步脚本语法检查** | 提取 `infra/scripts/sync-codex-mirror.sh` 内嵌 Python 执行 `py_compile`，并核对 Unix LF 换行 | ✅ **退出码 0，纯 LF** |

### 4.2 线上只读连通性与实测数据

| 检查目标 | 测试方式 | 实测结果 |
| :--- | :--- | :--- |
| **`https://dl.antigemini.com`（EdgeOne）** | 本地关闭代理（`curl --noproxy "*"`）直连测试 11 个 URL + Range 断点续传 + 22:30 晚高峰 15 秒测速 | ✅ 全部 11 个 URL 返回 `200`（`/healthz`、`latest.json`、macOS arm64/intel `.dmg`、Windows amd64/arm64 `.exe`、`codex/latest.json`、`ChatGPT-x64.msix` 855 MB、`ChatGPT-arm64.msix` 877 MB、媒体文件）；`Range: bytes=0-1048575` 返回 `206 Partial Content`；边缘缓存命中 `eo-cache-status: HIT`；22:30 晚高峰单线程实测速率 `150–273 KB/s`。 |
| **`https://ai2.antigemini.com`** | 只读访问 `/` 与 `/api/status` | ✅ HTTP `200` 可达。 |
| **`https://ai.antigemini.com/api/pricing`** | 只读抓取比对模型倍率与分组倍率 | ✅ 确认正式站倍率与改前完全一致（未被改动）；记录 11 个模型 `cache_ratio` 为空的现状供拍板。 |
| **`https://test.antigemini.com/` 真机浏览器巡检（`d476189` 上线后）** | 桌面 `1280×800` + 移动 `390×844`，只读无登录无提交 | ✅ **全 5 个核心路由全部通过**：<br>- `/`（`390×844`）：`footer.mp-foot.mp-foot-has-cat` 生效，页脚链接与猫贴纸净间距 `+25.89px`（0 重叠）；空提交 `#mp-code` 显示 `role="alert"` `"请输入兑换码"` 且 0 请求发出；0 控制台报错、0 横向溢出。<br>- `/download`（`1280×800` & `390×844`）：按钮文案 `"下载慢？换备用线路 (ai2) 下载"`、页脚 `https://ai2.antigemini.com/download` 均正确；0 控制台报错、0 失败请求、0 横向溢出。<br>- `/sign-in?aff=DEMO88`：`ai2` 链接正确保留 `https://ai2.antigemini.com/sign-in?aff=DEMO88`；0 控制台报错、0 横向溢出（仅有 1 个未登录态正常的 `POST /api/user/auth/refresh -> 401`）。<br>- `/sign-up?aff=DEMO88`：`ai2` 链接正确保留 `https://ai2.antigemini.com/sign-up?aff=DEMO88`；0 控制台报错、0 失败请求、0 横向溢出。<br>- `/pricing`：正常渲染 19 个模型；0 控制台报错、0 失败请求、0 横向溢出。 |

### 4.3 未测试项目与环境限制（请务必知悉，未测试项不宣称通过）

1. **未在线上执行真实写操作测试**：遵循生产安全约束，未在 `test.antigemini.com` 或 `ai.antigemini.com` 上执行真实新用户注册、真实登录、真实付款或真实兑换码核销；新用户 300 积分自动到账与登录后钱包弹窗交互目前通过**本地隔离单元测试 + Mock 验证**，上线正式站前建议合作伙伴在 `test.antigemini.com` 用一个测试账号实测一次完整「新号注册 → 300 积分自动到账 → 钱包打开五档弹窗 → 核销测试卡密」闭环。
2. **未在 OVH 真实执行正式站发布与同步脚本**：本机无 OVH SSH 密钥（`15.204.11.206:29422`），因此 `make deploy-prod`、`antigemini-growth-prod` 重建、`make codex-mirror-sync` 与 `make sync-prod-options` 均尚未在 OVH 执行。
3. **未验证 `antigemini-growth-prod` 与真实生产 PostgreSQL 联调**：`services/growth` 的 4 项单测基于 `FileGrowthStore` + Mock New-API；`PostgresGrowthStore` 的 `syncPendingWelcomeBonuses` SQL（含 `COALESCE(u.status, 1) = 1` 与 `register_welcome:<uid>` 唯一键）已做语法与逻辑逐行审查，但在 `antigemini-growth-prod` 重建后仍建议观察 `docker logs antigemini-growth-prod` 前 30 秒确认 0 SQL 报错。
4. **未改动或编译 Go 启动器（`tofries/antigemini`）**：本机未安装 Go 环境，未触碰启动器代码。
5. **晚高峰上游断连无法从客户端侧验证**：需在晚高峰（20:00–23:30）从 OVH 查看 `new-api-prod` 与 `sub2api` 容器日志定位具体上游错误码。
6. **另附说明（未入 Git 的独立工具）**：本机 E 盘另有一套本地小店自动补货草稿工具（`E:\AntiGemini-wallet\auto-restock\`，仅通过本地 Mock 10/10 测试，尚未接入真实 `wzyp.cn` 商户接口），**未推送至任何 Git 仓库**，不影响本次平台代码。

---

## 五、需要合作伙伴（`tofries` / `nolan`）定夺与执行的操作清单

### 5.1 需你先拍板的 2 个业务决策（P0）

#### 决策 A：正式站模型缓存倍率（对应内测反馈 #2「额度消耗积分速度快」）
- **现状事实**：
  - 正式站 `https://ai.antigemini.com/api/pricing` 当前 11 个 GPT-6 / GPT-5.6 / Codex 主力模型（含 `gpt-6.3-astra`、`gpt-6.2-sol`、`gpt-6.2-terra`、`gpt-6.1-codex`、`gpt-6.1-codex-mini`、`gpt-6.1-codex-max`、`gpt-5.6-sol`、`gpt-5.6-terra`、`gpt-5.6-luna`、`gpt-6-sol`、`gpt-6-luna`）的 `cache_ratio` 字段均为空，New-API 默认按 `1.0`（与新输入同价）计费；且 `gpt-5.6-sol/terra/luna` 配了 `create_cache_ratio = 1.25`。
  - 这导致 Codex 长上下文编程场景（缓存命中率常达 70%–90%）消耗速度比 `docs/marketing-pricing.md` 第 70 行（写明 `gpt-6.3-astra` 缓存 `$0.8/1M` = `0.1x`）快约 **2.5×～4×**。
- **需要你决定**：
  - **选项 1（保持现状）**：如果这是你有意设定的保护性定价，则什么都不用改（本轮代码已确保不会动你的倍率）。
  - **选项 2（对齐文档设为 `0.1`）**：在 `https://admin.antigemini.com` → 系统设置 → 运营/倍率设置中，手动将所需模型的「缓存倍率（`CacheRatio`）」设为 `0.1`。
- **⚠️ 特别提示（测试站历史残留）**：此前提交 `62a5afc` 短暂部署到测试站时（在 `b2c8507` 回退之前），`antigemini-growth-test` 曾给**测试站**写入过一次 `CacheRatio`（正式站从未受影响）。如果你希望测试站也恢复为空，请在 `https://test-admin.antigemini.com` 手动清回原值即可。

#### 决策 B：新用户 300 积分防刷策略（对应内测反馈 #1）
- **现状事实**：
  - `docs/marketing-pricing.md` 第 18 行曾强调「正式站上线前必须开启 Cloudflare Turnstile 人机校验，并实行邀请码准入赠分制（无码注册 0 赠分）」。
  - 当前 `services/growth` 默认配置为 `NEW_USER_REGISTER_GIFT_POINTS=300`、`REGISTER_GIFT_REQUIRE_INVITE=false`（所有新注册且启用且 0 余额 0 调用的普通用户均自动送 300 积分）。
- **需要你决定**：
  - **选项 1（全量新用户自动送 300 积分 + 开 Turnstile）**：保留 `REGISTER_GIFT_REQUIRE_INVITE=false`，同时在 Cloudflare 为 `ai.antigemini.com` 建 Turnstile Widget 并填入 `admin.antigemini.com` 防脚本机刷。
  - **选项 2（仅邀请码注册送 300 积分）**：在 OVH 正式站 growth 环境变量中设置 `REGISTER_GIFT_REQUIRE_INVITE=true`，并且**不要**执行 `sync-prod-options.mjs` 把 `QuotaForNewUser` 改为 `1034483`（让 `QuotaForNewUser` 保持 `0`，完全交由 `antigemini-growth-prod` 按邀请关系发放）。

---

### 5.2 正式站上线步骤（P0 · 在带 OVH SSH 密钥的机器执行）

> 以下所有命令请在拥有 `15.204.11.206` SSH 权限的本地运维机（`antigemini-platform` 仓库根目录）依次执行。

#### Step 1：拉取最新代码与子模块，先做只读审阅
```bash
git pull origin main
git submodule update --init --recursive
make newapi-sync-check   # 确认与上游 QuantumNous/new-api 仍零冲突
make growth-test         # 本地复跑 4/4 单测
```

#### Step 2：在 `test.antigemini.com` 做 2 分钟人工验收（强烈建议）
1. 用一个全新测试号登录 `https://test.antigemini.com/`，确认自动弹出 300 积分到账提示且余额即时更新。
2. 进入 `/wallet`，逐一点击 ¥6 / ¥18 / ¥38 / ¥68 / ¥98 弹窗，核对 `wzyp.cn` 链接与 `cs2ch9` 微信支付提示，并用一张测试卡密核销一次。

#### Step 3：切现有所有启动器的 Codex 下载到 EdgeOne `dl.antigemini.com`（零重装立即生效）
```bash
make codex-mirror-sync
```
- **预期效果**：在 OVH 重新生成 `~/downloads/codex/latest.json`（文件指向 `https://dl.antigemini.com/downloads/codex/ChatGPT-x64.msix`）并切分 `200 MB` `.part00`～`.part04` 分片 + 镜像 macOS arm64 安装包。
- **验证命令**：
  ```bash
  curl -sS https://ai.antigemini.com/downloads/codex/latest.json | head -n 30
  curl -sSI https://dl.antigemini.com/downloads/codex/ChatGPT-x64.msix
  ```
  确认 `latest.json` 中的 `url` 已变为 `https://dl.antigemini.com/downloads/codex/ChatGPT-x64.msix`，且 `dl.antigemini.com` 返回 `200`。

#### Step 4：发布正式站前端（`ai.antigemini.com` & `ai2.antigemini.com`）
```bash
make deploy-prod
```
- **回滚方式**：`deploy-web.sh` 若需回退，只需将 `services/new-api/source` 检出至上一稳定 commit（如 `9708d11`）重新运行 `make deploy-prod` 即可。

#### Step 5：重建并启动正式站 `antigemini-growth-prod` 容器
登录 OVH（`15.204.11.206:29422`）拉取最新 `antigemini-platform`（含 `services/growth` 更新），按你选择的防刷策略检查 `.env`（如需仅邀请码发 300 积分，写 `REGISTER_GIFT_REQUIRE_INVITE=true`；默认全量发 300 积分则无需改）后重建容器：
```bash
# 在 OVH 上进入 antigemini-growth-prod 所在目录后执行：
docker compose up -d --build
docker logs --tail=50 antigemini-growth-prod
curl -sS http://127.0.0.1:8787/api/ag/health   # 或经容器内健康检查确认 ok:true 且 adminSyncEnabled:true
```
- **确认要点**：日志第一行打印 `registerGift=300`（或自定义值）且 `adminSync=true`，等待 20 秒观察无 SQL 报错。

#### Step 6：演练并按需同步正式站 New-API `QuotaForNewUser` & `RetryTimes`
> ⚠️ 若你在「决策 B」选择了「仅邀请码送分（`REGISTER_GIFT_REQUIRE_INVITE=true`）」，则**只**需在 `admin.antigemini.com` 手动把 `RetryTimes` 设为 `2`，**不要**把 `QuotaForNewUser` 改为 `1034483`。  
> 若选择「全量新用户送 300 积分」，先 dry-run 核对输出，再 `--apply`：
```bash
# 1. 先演练（只读，不写库）
NEW_API_BASE_URL=https://ai.antigemini.com \
NEW_API_ADMIN_TOKEN=<你的正式站RootToken> \
NEW_API_ADMIN_USER_ID=1 \
make sync-prod-options

# 2. 确认仅输出 QuotaForNewUser(->1034483) 与 RetryTimes(->2)，零倍率改动后再写入：
NEW_API_BASE_URL=https://ai.antigemini.com \
NEW_API_ADMIN_TOKEN=<你的正式站RootToken> \
NEW_API_ADMIN_USER_ID=1 \
make sync-prod-options APPLY=1
```

#### Step 7：确认 `gateway-caddy` 已是最新配置并做全链路体检
```bash
make gateway-sync   # 如此前 CI 已同步则幂等无害
make health
```

---

### 5.3 晚高峰模型无法连接排查与号池扩容（P1 · 需你实操）

本轮已上线网关 `/v1/*` 连接池/超时优化与 `RetryTimes=2`，但**晚高峰（20:00–23:30）断连的核心瓶颈通常在后端上游号池与出口代理**，请按以下步骤排查并治理：

1. **晚高峰抓现场错误码**（OVH 执行）：
   ```bash
   docker logs --since 1h new-api-prod 2>&1 | grep -Ei "error|timeout|429|401|502|503|upstream|context canceled" | tail -n 100
   docker logs --since 1h sub2api 2>&1 | grep -Ei "error|429|401|502|503|proxy|socks|timeout|revoked" | tail -n 100
   ```
2. **按报错归因治理**：
   - 若多为 `429 / rate_limit / concurrency` 或 `401 token revoked`：登录 `https://sub.antigemini.com`，扩充 `openai` 分组热备账号（建议至少维持 `1×Pro200 + 2×Plus` 以上的活跃可用热备池），并清理掉号/触发风控的账号。
   - 若多为 `socks5 / dial timeout / EOF / TLS handshake timeout`：当前多个账号复用单条加拿大 SOCKS5 代理，晚高峰易拥塞或被风控限流；请拆分为 **2～3 条独立干净住宅 SOCKS5 代理**并在 Sub2API 按账号分组绑定。
   - 若 Sub2API 自身并发排队超时：检查 `~/sub2api/.env` 中的并发/排队超时参数并适当调优后重启。
3. **补齐告警**：在 `monitor.antigemini.com`（Uptime Kuma）确认 `ai.antigemini.com`、`ai2.antigemini.com`、`dl.antigemini.com/healthz`、`sub.antigemini.com` 均已纳入探活告警。

---

### 5.4 后续下载满速与安全加固规划（P2 · 推荐按节奏推进）

1. **Cloudflare `00064000.xyz` Cache Rule 补充**：
   - 在 Cloudflare 控制台为 `00064000.xyz` 的 Cache Rule 补充匹配：
     - `starts_with(http.request.uri.path, "/downloads/codex/")`（让 `200 MB` 分片命中 CF 边缘缓存）
     - `starts_with(http.request.uri.path, "/static/")`（配合 Caddy `immutable` 强缓存）
2. **EdgeOne 控制台可选优化（`dl.antigemini.com`）**：
   - 当前账号在腾讯云国际 EdgeOne（`antigemini.com` / 免费版），建议在「缓存配置 → 节点缓存过期时间」确认遵循源站 `Cache-Control`，在「大文件/分片回源」开启 **Range 回源（分片回源）**，可避免 855 MB MSIX 回源超时并提升断点续传命中率。
   - 如后续发新版启动器（例如 `v0.2.3`）更新了 `/downloads/latest/*`，请同时在 **Cloudflare** 和 **腾讯云 EdgeOne（清除缓存）** 刷新 `/downloads/latest.json` 与对应安装包路径。
3. **启动器 `v0.2.3` 升级建议（在带 Go 环境的开发机发版）**：
   - 消费 `codex/latest.json` 中已准备好的 `parts[]`（200 MB 分片）或对 `dl.antigemini.com` 使用 **4–8 线程并发 Range 下载 + 断点续传**（实测晚高峰单连接 ~200 KB/s，8 线程并发可有效叠加至 ~1.5–2.5 MB/s，且断网不重头下）。
   - 启动器内增加 `ai.antigemini.com` → `ai2.antigemini.com` 自动故障切换（首包超时 5s 自动切备用域）。
   - macOS 端消费 `latest.json` 中已镜像的 `darwin.arm64` 字段，免除 macOS 用户直连 OpenAI 官网慢的问题。
4. **长期极致满速方案（如用户规模扩大后需要 10+ MB/s 满速下载）**：
   - 免备案海外 CDN（CF 免费版 / EdgeOne 国际免费版）在晚高峰国内跨境出口上存在物理带宽天花板；若后续希望启动器与 855 MB Codex 跑出 10–30 MB/s，只需用一个**已完成 ICP 备案的独立下载子域名**接入国内对象存储 + 国内 CDN（如腾讯云 COS + 国内 CDN，流量单价约 ¥0.15–0.21/GB），并将 `DOWNLOAD_CDN_ORIGIN` 与 `sync-codex-mirror.sh` 的 `DOWNLOAD_BASE_URL` 切过去即可，前端与网关架构已完全解耦。
5. **Cloudflare 安全项（见 `infra/cloudflare/README.md`）**：
   - 开启 Turnstile 人机验证（强烈建议与 300 积分赠送同步启用）。
   - 为 `admin.antigemini.com` 与 `sub.antigemini.com` 配置 Cloudflare Access（Zero Trust）二次保护。
