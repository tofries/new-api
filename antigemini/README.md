# AntiGemini Frontend Overlay for New-API

参考 `apps/launcher`（Magpie Fork）的**零修改上游文件**隔离方案：`antigemini/` 作为顶层独立目录存在，**不修改 `web/` 或 Go 后端的任何一行上游源码**，保证随时同步 `QuantumNous/new-api` 上游更新时零合并冲突。

## 架构设计

```text
antigemini/
├── rsbuild.config.ts      # 复用 ../web/ 依赖与构建栈，通过 Rspack afterResolve 钩子精准覆写极少数模块
├── index.html             # 反基米标题、SVG Favicon、默认明亮孟菲斯纸色主题初始化
├── public/                # 品牌图标与字体子集（登录页字体由 scripts/subset-auth-font.mjs 生成，改标题后要重跑）
└── src/
    ├── main.tsx           # 自定义入口：加载孟菲斯控制台主题 CSS + 挂载 /download 与 /invite 路由 + 启动 New-API
    ├── styles/
    │   └── memphis-newapi.css  # 覆盖 New-API 全局 CSS 变量与 shadcn data-slot 原语（含深色 Neo-Memphis）
    ├── overrides/
    │   ├── home/index.tsx          # 替换 @/features/home（互动孟菲斯首页，直连 New-API 原生 Auth/Checkin/Wallet）
    │   ├── auth/                   # 替换 /sign-in 与 /sign-up：登录注册合一（微信优先，邮箱其次）
    │   ├── auth-layout.tsx         # 替换 @/features/auth/auth-layout（登录、2FA、找回密码、启动器授权共用的舞台 + 卡片）
    │   ├── use-top-nav-links.ts    # 替换顶栏导航 Hook（普通用户保留主页/模型广场/下载启动器，管理员保留全量）
    │   ├── use-sidebar-data.ts     # 替换左侧导航 Hook（普通用户单栏 5 项：概览/API密钥/使用明细/钱包与充值/邀请，管理员原样）
    │   ├── overview/index.tsx      # 替换概览页（普通用户首屏融合个人名片 + 每日签到 + 用量概览，管理员保留原样）
    │   ├── wallet/affiliate-rewards-card.tsx  # 普通用户在 /wallet 隐藏重复推荐块（统一收口到 /invite），管理员原样
    │   ├── invite/index.tsx        # 挂载到 /_authenticated/invite（独立邀请返利页）
    │   └── download/index.tsx      # 挂载到 /download（系统识别下载页 + 安装动画 + 8 支宣传片）
    └── memphis/           # 孟菲斯互动组件（颜文字小猫、积木塔、纸屑、三步剧场、下载箱）
```

## 本地开发与构建

```bash
# 首次安装依赖（保持上游 web/ 零锁文件变动）
cd web && pnpm --config.manage-package-manager-versions=false --config.package-manager-strict=false install --no-lockfile
cd ../antigemini && pnpm install --no-lockfile

# 本地开发（默认代理到 https://test.antigemini.com 并绑定 10.0.0.2:5173）
cd antigemini && pnpm dev

# 生产构建（输出到 antigemini/dist/，可直接同步到 Caddy /srv/web-test/dist 或 /srv/web-prod/dist）
cd antigemini && pnpm build
```

## 同步上游 `QuantumNous/new-api`

由于上游文件零改动，升级上游版本只需：

```bash
git fetch upstream --tags
git merge upstream/v1.0.0-rc.53   # 或 git merge upstream/main
```

若上游新增或重命名了 6 个覆写锚点（`home/index.tsx`、`auth-layout.tsx`、`use-top-nav-links.ts`、`use-sidebar-data.ts`、`overview-dashboard.tsx`、`affiliate-rewards-card.tsx`）之一，只需在 `antigemini/rsbuild.config.ts` 的 `MODULE_OVERRIDES` 中更新对应路径即可。
