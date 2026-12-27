<div align="center">

# GoJxust Admin

**「江理一起来学」高密度运营与可观测管理后台**

[![React](https://img.shields.io/badge/React-19.2-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Security](https://img.shields.io/badge/Auth-HttpOnly_Cookie_%2B_Memory-0F766E?style=flat-square)](#security)
[![License](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](./LICENSE)

[核心特性](#highlights) · [安全与会话架构](#security) · [功能模块](#modules) · [界面预览](#screenshots) · [快速开始](#quickstart) · [配置与部署](#deployment)

📦 **三端开源生态**：[**jxust-yqlx-server（服务端）**](https://github.com/TogetherForStudy/jxust-yqlx-server) · [**jxust-yqlx-admin（管理后台）**](https://github.com/TogetherForStudy/jxust-yqlx-admin) · [**jxust-yqlx-weapp（微信小程序）**](https://github.com/TogetherForStudy/jxust-yqlx-weapp)

</div>

---

## 📖 项目简介

**GoJxust Admin**（`jxust-yqlx-admin`）是「江理一起来学」校园服务平台的 Web 运营管理前端。项目面向平台管理员与运营团队，提供覆盖用户治理、六级 RBAC 权限编排、内测特性灰度、校园资讯发布、教务与题库数据维护、就餐池运营、AI Agent 调试以及**零隐私遥测全景分析**的一站式工作台。

工程基于 **React 19 + TypeScript 5.9 + Vite 7 + Tailwind CSS v4** 构建，坚持**高信息密度排版**、**零 `localStorage` 凭据驻留**与**桌面/移动端自适应操作体验**。

---

<a id="highlights"></a>

## ✨ 核心特性

- **🛡️ 零 `localStorage` 凭据驻留与跨标签页协同**
  彻底摒弃 `localStorage` 明文存储 Token（启动自动擦除旧版遗留键）：短期 `Access Token` 仅驻留 Zustand 内存，长期 `Refresh Token` 由后端通过 `HttpOnly` Cookie 托管；利用浏览器 **Web Locks API**（`navigator.locks`）串行协调多标签页一次性续签轮换，配合 `BroadcastChannel` 与 `sessionVersion` 会话代数锁，杜绝账号切换或并发 401 时的请求重放串扰。
- **🧼 默认纵深前端安全防护**
  Axios 请求拦截器强制校验同源 `API_BASE_URL` 与规范相对路径，阻断凭据外泄；浏览器认证端点自动注入 `X-Requested-With: XMLHttpRequest` 配合服务端 Origin 白名单防御 CSRF；所有投稿与通知 Markdown 渲染输出均经 **DOMPurify** 严格净化，阻断富文本 XSS 攻击。
- **📡 零隐私遥测与高密度数据仪表盘**
  首页仪表盘聚合系统实时在线人数、业务排行与**零隐私遥测分析面板**（支持今天 / 近 7 / 14 / 30 天切换），直观洞察深浅色主题分布、首页卡片置顶/隐藏偏好、课表多级缓存命中率、期末刷题完卷率与正确率、五大检索模块零结果率、图片异常归因、错误弹窗排行及 MCP 工具调用健康度。
- **✍️ 所见即所得 Markdown 创作与本地图床**
  通知编辑器内置 `marked` 实时分栏预览，支持剪贴板粘贴或拖拽图片直传服务端本地图床并自动回填 Markdown 语法，配合独立「图片管理」模块实现全生命周期媒体维护。
- **🍱 精细化校园业务运营**
  「今天吃什么」支持按校区、上架状态、**夜宵供应状态**多维筛选，提供上架与夜宵供应独立开关，并在管理列表及好差评 Top 30 排行榜中联动展示 `mealTips` **同学建议**（支持加载失败独立重试）；用户管理支持一键检索课表绑定超限账号并重置额度。
- **📱 响应式清爽布局**
  基于 Radix UI 与自定义语义组件构建统一侧边栏工作台（隐藏侧栏冗余滚动条），宽表与密集指标针对移动端触控与横向滚动深度适配。

---

<a id="security"></a>

## 🔐 安全与会话架构

```mermaid
flowchart LR
    subgraph Browser["管理员浏览器 (多标签页)"]
        UI["业务页面 & DOMPurify 安全渲染"]
        Store["Zustand 内存态 (token / user / sessionVersion)"]
        Query["TanStack React Query 缓存"]
        Client["Axios 拦截器 (同源校验 · 代数校验 · 401 自动重放)"]
        Coordinator["Session 协调器 (navigator.locks + BroadcastChannel)"]
        Cookie[("HttpOnly Refresh Cookie")]
    end

    subgraph Server["GoJxust API Server"]
        BrowserAuth["/api/v0/admin/auth/browser/* (Origin + XHR 校验)"]
        AdminAPI["/api/v0/admin/* (Redis Opaque Session + RBAC)"]
    end

    UI --> Query --> Client
    Client --> Store
    Client -- "Bearer Access Token" --> AdminAPI
    Client -- "首次加载 / 401 触发静默续签" --> Coordinator
    Coordinator -- "withCredentials + X-Requested-With" --> BrowserAuth
    Cookie -. "浏览器自动携带 / 轮换更新" .-> BrowserAuth
    Coordinator -- "更新内存凭据 / 广播登出" --> Store
```

---

<a id="modules"></a>

## 🧩 功能模块

后台导航按五大业务域划分，共包含 **18** 个核心功能模块：

| 业务域 | 模块路由 | 功能职责说明 |
| :--- | :--- | :--- |
| **📊 总览** | `/` 仪表盘 | 系统与题库在线人数、通知/投稿统计、番茄钟排行、热门资料与热搜词、用户工具分布、「今天吃什么」近 30 天日活与好差评 Top 30（含同学建议）、**零隐私遥测全景面板** |
| **👥 用户与权限** | `/users` 用户管理 | 用户检索、详情画像（含积分与番茄钟统计）、多端活跃会话查看与强制下线、账号封禁/解封、管理员登录凭据配置、**课表绑定超限记录查询与重置** |
| | `/rbac` 权限管理 | 六级角色与权限点维护、角色权限矩阵开关配置、用户多角色分配 |
| | `/points` 积分管理 | 管理员手动发放/调整用户积分与原因备注 |
| **📝 内容管理** | `/notifications` 通知管理 | 通知分类维护、双栏 Markdown 实时预览编辑、粘贴/拖拽图片上传、审核发布、管理员直发、置顶与一键转日程 |
| | `/agent` Agent | 对接后端 Eino + MCP 工具链的流式对话调试台，支持多会话管理与记录导出 |
| | `/features` 内测管理 | `features` 功能门控开关创建与编辑、授权角色绑定、用户白名单单个/批量授权与撤销 |
| | `/contributions` 投稿管理 | 学生投稿审阅（HTML 安全净化展示）、通过/驳回审核与积分激励统计 |
| | `/reviews` 教师评价 | 选课教师评价审核（通过 / 驳回 / 删除）与多校区评价内容治理 |
| | `/materials` 资料管理 | 资料元数据检索、描述编辑与违规/过期资料清理 |
| | `/heroes` 英雄榜 | 开源与资料贡献者榜单新增、编辑、隐藏与检索 |
| | `/meals` 今天吃什么 | 分校区菜品新增、关键词检索、**上架状态与夜宵供应独立开关及筛选**、好差评票数统计与**同学建议联动展示** |
| | `/images` 图片管理 | 本地存储图片列表分页预览、上传、重命名更新与删除 |
| | `/questions` 刷题管理 | 期末刷题项目（科目/分类/状态）与题目（单选/多选/判断/主观及子题）全量 CRUD（变更自动触发服务端题库缓存版本递增） |
| | `/organizations` 组织管理 | 校园社团与学生组织信息的新增、编辑与删除 |
| **🎓 教务数据** | `/course-tables` 课表管理 | 班级标准课表检索、排课 JSON 查看编辑、新增与用户绑课次数重置 |
| | `/failrates` 挂科率管理 | 历年课程挂科率数据检索、录入、修正与删除 |
| **⚙️ 系统设置** | `/config` 系统配置 | 动态键值配置（学期、页面跳转链接 `pageLinks`、动态图片、美食建议 `mealTips`、遥测采样率 `telemetry` 等）在线热更新 |

---

<a id="screenshots"></a>

## 🖼️ 界面预览

<details open>
<summary><b>📊 仪表盘总览</b></summary>

![仪表盘截图](docs/screenshots/dashboard.png)

</details>

<details>
<summary><b>👥 用户管理与 RBAC 权限矩阵</b></summary>

| 用户管理 | 权限管理 |
| :---: | :---: |
| ![用户管理截图](docs/screenshots/users.png) | ![权限管理截图](docs/screenshots/rbac.png) |

</details>

<details>
<summary><b>📝 内容运营 · 🎓 教务数据 · ⚙️ 系统配置</b></summary>

| 内容管理 | 教务数据 | 系统配置 |
| :---: | :---: | :---: |
| ![内容管理截图](docs/screenshots/content.png) | ![教务数据截图](docs/screenshots/academic.png) | ![系统配置截图](docs/screenshots/config.png) |

</details>

---

## 🛠️ 技术栈

| 类别 | 技术选型 | 版本 / 用途 |
| :--- | :--- | :--- |
| **核心框架** | React + TypeScript + Vite | React `19.2` · TypeScript `~5.9` · Vite `7.3` |
| **路由与状态** | React Router + Zustand | React Router `7.13` 嵌套布局路由 · Zustand `5.0` 纯内存认证状态管理 |
| **服务端状态** | TanStack React Query + Axios | React Query `5.90` 缓存失效与乐观更新 · Axios `1.13` 统一解包与 401 续签拦截 |
| **表单与校验** | React Hook Form + Zod | `react-hook-form` `7.71` + `@hookform/resolvers` + `zod` `4.3` 强类型表单校验 |
| **UI 与样式** | Tailwind CSS + Radix UI + Lucide | Tailwind CSS `v4.2`（`@tailwindcss/vite`）· Radix UI 无障碍原语 · Sonner 通知 |
| **内容与安全** | Marked + DOMPurify | `marked` `18.0` Markdown 解析 · `dompurify` `3.5` HTML 净化防 XSS |
| **质量与测试** | ESLint 9 + Node Test Runner | `typescript-eslint` 静态检查 · `node --test` 原生零依赖单元测试 |

---

## 📂 目录结构

```text
backJxust/
├── docs/screenshots/               # README 界面预览截图资源
├── public/                         # 静态公共文件
├── src/
│   ├── api/                        # 后端接口封装层
│   │   ├── client.ts               # Axios 实例（同源防护、会话代数校验、401 排队重试与响应解包）
│   │   ├── session.ts              # 浏览器 HttpOnly Cookie 会话协调（Web Locks + BroadcastChannel）
│   │   └── *.ts                    # 按业务域拆分的 API 模块（users / rbac / meals / stats / chat 等）
│   ├── components/
│   │   ├── layout/app-layout.tsx   # 后台侧边栏主框架与顶栏导航
│   │   ├── markdown-editor.tsx     # 支持粘贴/拖拽传图与 DOMPurify 预览的 Markdown 编辑器
│   │   ├── meal-tip.tsx            # 美食同学建议展示与失败重试组件
│   │   └── ui/                     # 基于 Radix UI 与 Tailwind v4 的基础组件库
│   ├── hooks/                      # 业务 Hooks（use-auth 内存会话、use-meal-tips、use-mobile）
│   ├── lib/                        # 工具库（sanitize-html 富文本净化、样式合并 utils 等）
│   ├── pages/                      # 18 个业务域页面模块及仪表盘子面板（meal / telemetry stats）
│   ├── styles/                     # 补充样式定义
│   ├── types/api.ts                # 服务端响应信封与全业务领域 TypeScript 接口定义
│   ├── App.tsx                     # 根组件（QueryClient 装配与启动静默会话恢复）
│   ├── index.css                   # Tailwind CSS v4 主题变量与自定义滚动条工具类
│   ├── main.tsx                    # React 挂载入口
│   └── router.tsx                  # 路由表配置
├── tests/                          # Node 原生单元测试（会话续签竞态与遥测指标计算）
├── .env.example                    # 环境变量配置模板
├── deploy.sh                       # 类型检查 + 生产构建 + rsync 远端发布与 OpenResty 重载脚本
└── package.json
```

---

<a id="quickstart"></a>

## 🚀 快速开始

### 环境要求

- **Node.js** `18.18+`（运行 `pnpm test` 建议使用 Node.js `20+`）
- **pnpm** `8.0+`

### 安装与启动

```bash
# 1. 克隆仓库
git clone https://github.com/TogetherForStudy/jxust-yqlx-admin.git
cd jxust-yqlx-admin

# 2. 安装依赖
pnpm install

# 3. 初始化本地与生产环境配置
cp .env.example .env.dev
cp .env.example .env.prod

# 4. 启动本地开发服务器（读取 .env.dev）
pnpm dev
```

> **本地联调提示**：由于后台登录使用浏览器 `HttpOnly` Cookie，本地联调 `goJxust` 时请确保后端 `ADMIN_ORIGINS` 包含前端开发地址（如 `http://localhost:5173`）；`src/api/session.ts` 在开发模式下会自动对齐 `localhost` 与 `127.0.0.1` 回环主机名以满足 `SameSite` 策略。

---

<a id="deployment"></a>

## ⚙️ 配置与部署

### 环境变量机制

项目通过 `VITE_API_BASE_URL` 指定后端地址（传入站点根域名如 `https://wx.ntrun.com` 时会自动补全为 `/api/v0`，也可直接传入带版本前缀的完整路径）。

环境文件均已加入 `.gitignore` 不入库，仅提交 `.env.example` 作为模板：

| 配置文件 | 加载指令 | 用途说明 |
| :--- | :--- | :--- |
| `.env.dev` | `pnpm dev`（`vite --mode dev`） | 本地开发联调，通常指向本机 `http://localhost:8080` |
| `.env.prod` | `pnpm build` / `./deploy.sh`（`vite build --mode prod`） | 生产环境构建 |
| *未指定 mode* | 直接执行 `vite build` | 两个文件均不加载，自动安全回落至内置生产地址 `https://wx.ntrun.com`，防止误将开发地址带上线 |

### 常用脚本与自动化发布

```bash
pnpm dev        # 启动 Vite 本地开发服务器
pnpm test       # 运行 Node 原生单元测试（会话状态机与遥测指标计算）
pnpm lint       # 运行 ESLint 静态代码检查
pnpm build      # 执行 tsc -b 类型检查并构建生产产物至 dist/
pnpm preview    # 本地预览生产构建结果
```

生产环境可使用内置的 [`deploy.sh`](./deploy.sh) 一键完成类型检查、生产打包、`rsync` 增量同步及远端 OpenResty 平滑重载（依赖本机 `~/.ssh/config`）：

```bash
# 使用默认目标发布，或通过环境变量覆盖远端主机与站点目录
REMOTE=your-server-host REMOTE_DIR=/opt/openresty/nginx/html/wx ./deploy.sh
```

---

## 🛠️ 扩展开发约定

- **路径别名**：`@/` 统一映射至 `src/`。
- **新增业务模块**：在 `src/api/` 封装接口（统一通过 `unwrap()` 解包 `{ StatusCode, StatusMessage, Result }` 信封）→ 在 `src/pages/<module>/` 实现视图 → 在 `src/router.tsx` 注册路由 → 在 `src/components/layout/app-layout.tsx` 的 `navGroups` 登记侧边栏入口。
- **安全红线**：任何渲染用户提交内容或 Markdown HTML 的位置必须调用 `sanitizeHtml()`（`src/lib/sanitize-html.ts`）；切勿将认证凭据写入 `localStorage` 或 `sessionStorage`。
- **换行符规范**：仓库通过 `.gitattributes` 强制统一使用 **LF** 行尾符。

---

## 📄 开源许可

本项目基于 [MIT License](./LICENSE) 开源发布。
