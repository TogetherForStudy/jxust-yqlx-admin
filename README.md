# GoJxust Admin

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-0F766E?style=flat-square)](./LICENSE)

「江理一起来学」管理后台，使用 React 19、TypeScript、Vite 7 和 Tailwind CSS 4。运营人员可以管理账号权限、发布通知、审核内容、维护课表和题库，并查看使用统计。

[服务端](https://github.com/TogetherForStudy/jxust-yqlx-server) · [管理后台](https://github.com/TogetherForStudy/jxust-yqlx-admin) · [微信小程序](https://github.com/TogetherForStudy/jxust-yqlx-weapp)

## 启动

Vite 7 要求 Node.js `^20.19.0 || >=22.12.0`。使用 Node.js 22.12 以上的 22.x 或 24.x 和 pnpm 安装依赖。

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env.dev
cp -n .env.example .env.prod
```

在 `.env.dev` 设置 `VITE_API_BASE_URL=http://localhost:8080`。在后端 `ADMIN_ORIGINS` 中加入实际的页面来源，例如 `http://localhost:5173`。执行 `pnpm dev` 后，打开 Vite 输出的地址。

[会话模块](src/api/session.ts)会为站点根地址补上 `/api/v0`。登录、续签和退出使用浏览器 Cookie，其他管理请求使用内存中的 Bearer 凭据。凭据已过期或将在 30 秒内到期时，并发请求会等待同一次续签完成。开发模式下回环地址会与页面主机对齐。接口字段以服务端 [OpenAPI](https://github.com/TogetherForStudy/jxust-yqlx-server/blob/main/docs/openapi/openapi.json) 为准。

## 功能入口

| 工作区 | 页面 |
| --- | --- |
| 账号与权限 | 用户、会话、角色、功能白名单 |
| 内容运营 | 通知编辑、评价审核、资料、图片、投稿、英雄榜、积分 |
| 教务与校园 | 课表、题库、挂科率、组织、餐品及夜宵供应 |
| 管理与分析 | 仪表盘、日志管理、遥测、系统配置、学习助手 |

拥有后台统计管理权限（`statistic.manage`）的账号可从「仪表盘」下方进入「日志管理」。按北京时间选择日期，点击某一天查看分时趋势，也可筛选接口、检索异常样本。服务器汇总后返回查询结果，下载时可选择含 3 张或 10 张 CSV 的 ZIP 报表。

「数据概览」默认展示小程序流量。QPS 图右上角可切换至全站（含管理后台与 MCP），同步切换请求量、耗时、错误率和明细表。平均 QPS 按所选范围有记录的分钟折算，峰值取时段内最高的单秒请求数。旧归档缺少来源时仅提供全站统计。点击曲线图例可隐藏或恢复对应曲线。

「MCP」单列协议请求趋势、连接耗时和错误率。「异常样本」可筛选后台登录限流和 MCP 耗时样本。

同时具备用户管理权限（`user.manage`）的账号可在「操作轨迹」输入用户 ID，按时间倒序查看已归档请求、题库与题目 ID、耗时和状态码。轨迹最长保留 30 天，容量用满后优先清理旧日期。数据概览显示归档占用、崩溃后恢复的片段和已知缺失情况。

新增页面在 [路由表](src/router.tsx) 注册。接口放在 [src/api](src/api/)，使用统一的 `unwrap` 处理业务响应。组织管理支持按类型、校区、归属筛选和局部更新，见 [organizations.ts](src/api/organizations.ts)。渲染用户提交的 Markdown 或 HTML 时使用 [sanitizeHtml](src/lib/sanitize-html.ts)。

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

## 检查与发布

| 命令 | 作用 |
| --- | --- |
| `pnpm test` | 验证会话续签、跨账号保护、日志趋势及遥测统计 |
| `pnpm lint` | ESLint 检查 |
| `pnpm build` | 运行 `tsc -b` 并读取 `.env.prod` 构建到 `dist/` |
| `pnpm preview` | 本地预览构建产物 |

[deploy.sh](deploy.sh) 执行类型检查和生产构建，再用 `rsync --delete` 同步站点目录并重载 OpenResty。发布前核对 `.env.prod` 及目标站点目录。可通过 `REMOTE` 和 `REMOTE_DIR` 指定 SSH 主机与远端目录。

## 许可

项目自有且有权按本协议授权的内容采用 [MIT + NO CLAUDE 1.0](./LICENSE)（`LicenseRef-MITNC-1.0`）。这是带使用主体限制的源码可用许可。第三方内容与原有 MIT 版本按各自授权使用。
