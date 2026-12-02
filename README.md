<div align="center">

<img src="assets/banner.png" alt="openGym" width="720">

<br>

**一个你真正拥有的自托管健身与体重追踪器。**

规划你的每周计划，进行引导式训练，追踪每一组和你的体重变化——
在手机上使用，跨设备同步，通过你自己的通行密钥登录。
无需在别人的服务器上注册账号，无需订阅，无需广告。只需 `docker compose up`。

<br>

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-a3e635?style=flat-square)](LICENSE)
![Self-hosted](https://img.shields.io/badge/self--hosted-%F0%9F%8F%A0-60a5fa?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-installable-a78bfa?style=flat-square)
![React](https://img.shields.io/badge/React-19-38bdf8?style=flat-square&logo=react&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![No tracking](https://img.shields.io/badge/telemetry-none-f472b6?style=flat-square)
<br>
![GitHub last commit](https://img.shields.io/github/last-commit/moodyawhvh/openGym-cn?style=flat-square)
[![GitHub stars](https://img.shields.io/github/stars/moodyawhvh/openGym-cn?style=flat-square)](https://github.com/moodyawhvh/openGym-cn/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/moodyawhvh/openGym-cn?style=flat-square)](https://github.com/moodyawhvh/openGym-cn/issues)

</div>

<div align="center">

### 📱 部署咨询微信：uaycar

</div>

---

> **🙏 致谢与引用**
> 
> 本项目基于 [arvids-unavailable/openGym](https://github.com/arvids-unavailable/openGym) 进行中文本地化翻译。
> 原项目由 [Duarte Santos](https://github.com/DuarteSantos8) 开发，在 [GNU AGPL v3.0](LICENSE) 许可下发布。
> 
> 特别感谢原作者的优秀工作！

<br>

<div align="center">
<table>
<tr>
<td align="center"><img src="assets/screenshots/home.png" alt="首页" width="230"><br><sub><b>首页</b> — 今日训练与体重</sub></td>
<td align="center"><img src="assets/screenshots/workout.png" alt="训练" width="230"><br><sub><b>引导式训练</b> — 动画演示与组数</sub></td>
<td align="center"><img src="assets/screenshots/stats.png" alt="统计" width="230"><br><sub><b>统计</b> — 热力图、图表与个人纪录</sub></td>
</tr>
</table>
</div>

<div align="center">

### [🌐 opengym.duarte-santos.ch](https://opengym.duarte-santos.ch) · [▶ 试用在线演示](https://duartesantos8.github.io/openGym/)

无需注册，无需安装——完全在浏览器中使用示例数据运行。<br>
<sub>演示没有后端服务器，因此通行密钥登录、跨设备同步和管理后台仅在自托管实例中可用。</sub>

</div>

## 为什么选择 openGym

大多数健身应用将你的数据锁定在他们服务器上的登录账户后面，不断催促你升级，或者当创业公司倒闭时就消失了。openGym 正好相反：**它运行在你自己的设备上，你的数据保存在你控制的文件夹中，你可以自由 fork。** 它仍然拥有现代化的体验——可安装为桌面应用、通行密钥登录、离线支持、手机和笔记本电脑之间的同步。

## 功能特性

- ⚖️ **体重追踪** — 交互式图表，带有你设定的目标线，增减根据是否朝目标靠近来着色
- 🏋️ **每周计划** — 每个工作日一个训练日，基于 **1,324 个动作**的库（可搜索，带有动画演示）
- 🗓️ **随时调整** — 生病了、错过了一天，或者这周去健身房的天数少了？将训练移到另一天，不影响你的每周计划
- ▶️ **引导式训练** — 知道今天是星期几并开始今天的训练；先询问你的体重，预填你上次的重量，休息计时器，个人纪录检测，每个动作的重量追踪
- ☀️ **训练时屏幕保持常亮** — 不用在每组之间解锁手机找回位置。训练运行期间一直亮屏，完成后立即关闭，也可在设置中手动关闭
- 🔗 **超级组** — 创建超级组，连续完成两个动作，只在完成后休息
- ⏱️ **计时动作** — 平板支撑、悬挂、靠墙静蹲和负重搬运按时间记录，而非次数，带有独立的工作计时器（与休息计时器分开），记录你实际坚持的时间。也可以携带重量
- 📈 **按规则进阶** — 每个训练日选择一个规则，也可为每个动作单独设置：线性进阶、**Greyskull LP**（AMRAP 顶组，双倍跳跃，10% 回落）、双重进阶（通过次数范围）或增加时间。训练开始时重量已经正确，每个目标都说明*为什么*是这个数字。未完成次数永远不会增加负荷，停滞会触发减载，自重动作用次数进阶
- 💪 **预估 1RM** — 每个动作的预估最大重量，来自你最佳的有效组（标明是哪一组），有自己的进度曲线和计算器。超过 12 次不估算
- 🎯 **每组强度，用你的标度** — 可选的第三列，评价一组有多吃力，用 **RIR**（剩余次数）或 **RPE**（同样的判断，10 分制）。默认关闭；每组保留记录时的标度，其他功能不读取这个值——你的进阶计划和预估 1RM 不受影响
- 💪 **自重动作，按自重记录** — 俯卧撑、引体向上、双杠臂屈伸和其他 300 多个动作知道它们不携带负荷，所以没有重量列，也没有工作重量提示：一个步进器，记录次数。加上负重腰带后读取为附加重量，进阶回到跟随重量。不加的话，次数递增——超过你设定的上限后，加一组而不是加次数，直到诚实的建议是加重量或换更难的变式
- ↔️ **每侧次数** — 用于弓步蹲、单臂划船等动作。你记录总数，应用显示分配（"每侧 8 次"），目标以偶数递增，永远不会出现一侧无法完成的数字
- 🏃 **有氧** — 记录时间 + 速度，而不仅仅是重量 × 次数
- 📤 **分享计划** — 将你的训练日和周计划作为小文件发送给别人（不含训练记录和体重数据），或打印为整洁的 PDF。导入时合并，不会覆盖他们的计划
- 🔧 **按器械筛选** — 将动作库缩小到你实际拥有的器械；选项会根据你已选择的内容自动适配，屏幕上的每个组合都有对应结果
- ✨ **自定义动作** — 只需名称和身体部位即可；它们在任何地方都像内置动作一样使用，可选描述代替动画
- 🟩 **活动热力图** — GitHub 风格的年度视图，按训练时间着色
- 💪 **肌肉图** — 前后身体图，按每个肌肉的训练量着色，可选一周、一个月或全部时间。它会指出你在该时期*未训练*的肌肉，在你创建训练日时预览训练部位，训练完成后显示你刚练了什么。男性或女性图形，任你选择
- 🔔 **推送通知** — 即使应用关闭也能收到休息计时器提醒，以及在你有训练计划但未记录的日子的可选提醒。每个档案单独选择加入；密钥在首次运行时生成，无需配置
- 🔑 **通行密钥，而非密码** — Face ID / Touch ID / 指纹登录；每个档案保存自己的数据，跨设备同步
- 🛠️ **管理后台**（可选）— 给运行实例的人使用：谁正在训练、每个用户的历史记录、禁用账户、仅邀请注册。默认关闭，新实例无需管理员即可开放使用
- 🎨 **精心设计，而非拼凑** — 浅色/深色主题和 8 种强调色保存到你的档案，使用手绘图标集而非 emoji，因此在每部手机上看起来都一样
- 🌍 **12 种语言** — 完整 UI 翻译（英、德、西、法、意、葡、波兰、土耳其、俄、中、韩、印地）；其中 10 种语言的动作说明已本地化，按需加载保持应用快速
- 📥 **带入你的历史** — 从 **FitNotes**（Android 和 iOS）、**Strong** 和 **Hevy** 导入，或直接从 **Apple 健康**导出的体重数据。动作名称与库匹配，无法识别的成为你的自定义动作，文件中的内容不会丢失
- 📦 **归你所有** — 一键 JSON 导出/导入，访客模式，**无遥测**
- 📱 **独立 Android 应用** — 整个追踪器作为可侧载的 APK：无需账号，无需服务器，数据在手机上，原生训练提醒（[下载](https://opengym.duarte-santos.ch)）

## 快速开始（自托管）

你需要安装带 Compose 插件的 [Docker](https://docs.docker.com/get-docker/)。

```bash
git clone https://github.com/DuarteSantos8/openGym
cd openGym
cp .env.example .env
docker compose pull   # 拉取预构建镜像（amd64 + arm64）——跳过此步则从源码构建
docker compose up -d
```

打开 **http://localhost:8080**，点击**创建档案**，即可开始使用。首次启动会下载运动媒体文件（约 140 MB）。想自己构建镜像而不是从 `ghcr.io` 拉取？跳过 `pull` 步骤，运行 `docker compose up -d --build`——无论哪种方式都不需要在本地安装 Node。

> 想通过互联网从手机访问并使用通行密钥？你需要一个 HTTPS 域名——只需在 `.env` 中修改两行。详见 **[docs/SELF_HOSTING.md](docs/SELF_HOSTING.md)**。

## 移动应用（完全不需要服务器）

同一代码库还构建**独立移动应用**（Capacitor）：无需账号，无需同步，无需后端——所有数据保存在手机上，带有原生训练日提醒和分享备份。自托管可以获得多设备同步和朋友/家人的档案；移动应用则是即装即用的版本。

- **Android：** [**下载 APK**](https://opengym.duarte-santos.ch) 并侧载安装——openGym 故意不在 Play 商店上架。或者自己构建：**[docs/MOBILE.md](docs/MOBILE.md)**。
- **iPhone：** Apple 不允许在 App Store 之外安装应用，因此没有 iOS 下载。自托管并从 Safari 添加到主屏幕（它是完整的 PWA），或从 Xcode 将原生应用构建到你自己的设备上——详见 **[docs/MOBILE.md](docs/MOBILE.md)**。

## 工作原理

```
┌─────────────┐        ┌──────────────────────────────┐
│  你的手机    │──HTTPS─▶│  web  (nginx)                │
│  / 笔记本   │        │   ├─ 提供构建好的应用         │
└─────────────┘        │   └─ 代理 /api ──────────────┐│
                       └──────────────────────────────┘│
                                                        ▼
                                        ┌──────────────────────────┐
                                        │  api  (Node + WebAuthn)  │
                                        │   └─ ./data (JSON 文件)  │
                                        └──────────────────────────┘
```

- **frontend/** — React + Vite（React Router + Zustand），在 **Docker 内部**构建为静态文件
- **api/** — 无框架的 Node，一个依赖（`@simplewebauthn/server`），将所有数据存储为 `./data` 下的纯 JSON 文件
- **web/** — 多阶段镜像，构建前端并用 nginx 提供服务，将 `/api` 代理到后端，使所有内容在**同一个源**上（通行密钥要求如此）

## 你的数据

保存在你主机的 `./data` 中：`db.json`（档案 + 公钥通行密钥）、`state-<user>.json`（每个用户的计划、训练、体重、设置）和 `secret`（会话 cookie 密钥）。
**备份 `./data` 就是备份一切。** 通行密钥私钥永远不会接触服务器——它们保存在你手机的安全硬件/密码管理器中。

## 配置

全部通过 `.env` 配置（参见 `.env.example`）：

| 变量            | 说明                                          | 默认值                  |
|-----------------|-----------------------------------------------|-------------------------|
| `RP_ID`         | 通行密钥绑定的主机名                          | `localhost`             |
| `ORIGIN`        | 应用提供的完整 URL                            | `http://localhost:8080` |
| `WEB_PORT`      | Web UI 的主机端口                             | `8080`                  |
| `RP_NAME`       | 通行密钥提示中显示的名称                      | `openGym`               |
| `ADMIN_UIDS`    | 获得管理后台的用户 ID（逗号分隔）             | *（无）*                |
| `INVITE_ONLY`   | 创建档案需要邀请码                            | *（关闭）*              |

推送通知密钥在首次运行时生成并保存到 `./data/vapid.json`——无需配置。

## 路线图

粗略的、社区驱动的——欢迎提出想法和 PR：

- [x] 独立移动应用 — Android APK 可侧载（[下载](https://opengym.duarte-santos.ch)）；iOS 作为自托管 PWA（不计划上架商店）
- [x] 自动进阶计划（线性、Greyskull LP、双重进阶），包含停滞和减载
- [x] 每个动作的预估 1RM
- [ ] 基于百分比/训练最大重量的编程（5/3/1 风格），基于进阶引擎
- [ ] 更多入门计划（上肢/下肢、全身、5×5）
- [x] 从 FitNotes / Strong / Hevy 导入（包括它们记录的 RPE），以及从 Apple 健康导入体重
- [x] 每组强度 — RIR 或 RPE，用你习惯的标度
- [ ] 身体测量（腰围、臂围……）与体重并列
- [ ] 每个动作的备注和杠铃片计算器
- [ ] 德语和葡萄牙语的动作说明（UI 已翻译；上游数据集尚未提供这些语言）

## 技术栈

React 19 + Vite（React Router、Zustand）· Node（无框架）· nginx · Docker Compose ·
WebAuthn · 运动数据来自 [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset)。
没有数据库服务器，没有云依赖——前端在 Docker 内部构建，因此自托管只需一条命令 `docker compose up`。

训练逻辑——进阶规则、1RM 估算、已记录训练的回读方式——位于 `frontend/src/lib/` 下的纯函数中，旁边有测试：在 `frontend/` 中运行 `npm test`。Vitest 是开发依赖；应用本身除了 React、Router 和 Zustand 之外不打包任何运行时依赖。

## 社区

- **[问答](https://github.com/DuarteSantos8/openGym/discussions/categories/q-a)** — 自托管帮助、通行密钥/登录问题、"如何做……"。大多数登录问题都是 `RP_ID`/`ORIGIN` 不匹配。
- **[想法](https://github.com/DuarteSantos8/openGym/discussions/categories/ideas)** — 值得在写代码之前讨论的功能。
- **[展示与分享](https://github.com/DuarteSantos8/openGym/discussions/categories/show-and-tell)** — 你的设置、你的计划模板、你在其上构建的任何东西。
- **[问题](https://github.com/DuarteSantos8/openGym/issues)** — Bug 和已经达成共识的工作。

## 贡献

欢迎提交 Issue 和 PR——参见 [CONTRIBUTING.md](CONTRIBUTING.md)。好的入门问题：更多入门计划、运动数据语言、从其他追踪器导入。**一个 ⭐ 能帮助更多人发现它。**

openGym 是免费的并且永远免费：AGPL，无订阅，无付费层级，不为赞助商保留任何功能。如果它为你替代了付费追踪器，你想支持一下，页面顶部的赞助按钮在那里——一个 star、一个 bug 报告或一个 PR 同样有价值。

## 许可证

[GNU AGPL v3.0](LICENSE) — 免费且开源。你可以自托管、使用、修改和分享它；如果你将修改版本作为网络服务运行，你必须在相同许可下提供该版本的源代码。没有人能将 openGym 变成封闭的专有产品。

运动图片/GIF 从上游数据集获取，保留其自己的条款——参见 [NOTICE.md](NOTICE.md)。
