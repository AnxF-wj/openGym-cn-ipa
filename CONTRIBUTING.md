# 为 openGym 做贡献

感谢你的关注！openGym 故意保持精简和低依赖，目标是保持这种方式——易于阅读，易于自托管。

## 项目结构

```
frontend/  React + Vite 应用（src/views、src/components、src/store、src/lib）。构建为静态文件。
           android/ + ios/ 是独立移动应用的 Capacitor 外壳（docs/MOBILE.md）。
api/       后端 — server.js（Node，无框架），一个依赖（@simplewebauthn/server）。
web/       多阶段 Dockerfile（构建前端 → nginx）+ nginx.conf（提供应用服务，代理 /api）。
media/     运动图片/gif（gitignore，运行时获取）。
docs/      自托管指南。
```

## 开发环境运行

```bash
cp .env.example .env
docker compose up -d --build      # api + web + media 在 :8080
# 前端热重载：
cd frontend && npm install && npm run dev
# 训练逻辑（进阶规则、1RM、训练回读）：
cd frontend && npm test
```

## 指导原则

- **保持低依赖。** 前端使用 React + Router + Zustand，没有其他依赖；新依赖（前端或后端）很难被接受。`api/` 有两个（`@simplewebauthn/server` 用于通行密钥，`web-push` 用于通知）——保持接近这个水平。
- **匹配代码风格。** 小组件，清晰的命名，只在"为什么"不明显的地方添加注释。状态保存在 Zustand store（`src/store`）中；纯辅助函数放在 `src/lib`。
- **不要提交**运动媒体文件（`media/`）或 `data/`——它们已被 gitignore。
- **测试你修改的流程**——在提交 PR 之前，在浏览器中点击受影响的界面（以及训练流程）。
- **训练逻辑需要单元测试。** 任何决定你下次举什么重量的逻辑，或回读已记录训练的逻辑，都应该放在 `src/lib` 中的纯辅助函数中，旁边有测试（`npm test`）。这些规则很容易出微妙的错误，几乎不可能通过点击来验证——进阶引擎曾经出现过两个只有测试才能发现的 bug。

## 好的入门问题

- 额外的入门计划（上肢/下肢、全身、5×5……）
- 更多运动说明的语言（数据集提供了多种语言）
- 基于百分比/训练最大重量的编程（5/3/1 风格），基于 `src/lib/progression.js` 中的进阶引擎——策略接口已经存在
- 训练和图表界面的无障碍优化

## 去哪里问什么

| 你有 | 去哪里 |
| --- | --- |
| 一个问题，或自托管不正常 | [讨论 → 问答](https://github.com/DuarteSantos8/openGym/discussions/categories/q-a) |
| 一个还不确定的想法 | [讨论 → 想法](https://github.com/DuarteSantos8/openGym/discussions/categories/ideas) |
| 一个可复现的 bug | [Issues](https://github.com/DuarteSantos8/openGym/issues) |
| 一个已经完成的修改 | Pull request |

在问答中回答一个问题比同样的答案埋在一个已关闭的 issue 中更有价值——下一个搜索"通行密钥登录在我的反向代理后面失败"的人实际上能找到它。

## 报告 bug

提交 issue 时请包含：你做了什么，你期望什么，发生了什么，以及你的浏览器/操作系统。如果是关于登录/通行密钥的，请包含你的 `RP_ID`/`ORIGIN`（不是 `data/` 的内容）——大多数登录问题都是源不匹配。

通过贡献，你同意你的工作在项目的 [GNU AGPL v3.0](LICENSE) 许可下发布。
