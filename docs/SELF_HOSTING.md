# 自托管 openGym

openGym 是两个小容器（一个 web 服务器和一个 API）加上一个数据文件夹。本指南带你从"刚克隆"到"从手机通过互联网使用它"。

## 1. 本地运行（5 分钟）

要求：带 Compose 插件的 [Docker](https://docs.docker.com/get-docker/)。

```bash
git clone https://github.com/DuarteSantos8/gym-app opengym
cd opengym
cp .env.example .env
docker compose pull   # ghcr.io 的预构建镜像（amd64 + arm64）——或跳过从源码构建
docker compose up -d
```

- 首次启动会下载运动图片/GIF（约 140 MB）到 `app/img` 和 `app/gif`。
- 打开 **http://localhost:8080** 并用通行密钥创建档案。
- 想从源码构建而不是拉取预构建镜像？跳过 `docker compose pull`，改为运行 `docker compose up -d --build`——无论哪种方式都不需要在本地安装 Node。

检查是否健康：

```bash
docker compose ps
curl http://localhost:8080/api/health      # {"ok":true,...}
```

日志：`docker compose logs -f`。停止：`docker compose down`。

## 2. 理解通行密钥要求（重要）

openGym 使用**通行密钥**（WebAuthn）登录。浏览器强制执行两条规则：

1. 通行密钥绑定到精确的**主机名**（`RP_ID`）。
2. 它们只在 **HTTPS** 上工作——一个例外：`http://localhost`。

所以 `http://localhost:8080` 在运行 Docker 的机器上可以工作，但**另一台设备（你的手机）无法使用 `http://<你的局域网IP>:8080`**——那既不是 localhost 也不是 HTTPS，所以通行密钥提示不会出现。要从手机使用 openGym，你需要一个真正的 HTTPS 主机名。

（你仍然可以在局域网上以**访客模式**打开它，数据只保存在那个浏览器中。）

## 3. 通过 HTTPS 在你自己的域名上暴露

将 openGym 放在为你控制的主机名终止 TLS 的东西后面，然后指向 `web` 容器。选择你已经运行的任何一个：

### 选项 A — Cloudflare Tunnel（无需开放端口）

1. 创建一个隧道并将 `gym.example.com` 路由 → `http://<docker-host>:8080`。
2. Cloudflare 自动提供 HTTPS。

### 选项 B — Caddy（自动 Let's Encrypt）

```caddy
gym.example.com {
    reverse_proxy localhost:8080
}
```

### 选项 C — Traefik / nginx / Nginx Proxy Manager

将 `gym.example.com`（HTTPS）路由 → `web:80`（或 `<docker-host>:8080`）。任何反向代理都可以——openGym 只需要浏览器通过 `https://gym.example.com` 访问它。

然后在 `.env` 中设置你的域名并重启：

```bash
# .env
RP_ID=gym.example.com
ORIGIN=https://gym.example.com
WEB_PORT=8080
RP_NAME=openGym
```

```bash
docker compose up -d
```

访问 `https://gym.example.com`，创建你的档案，并添加到主屏幕（iOS：分享 → 添加到主屏幕 · Android：⋮ → 添加到主屏幕）。

> 之后更改 `RP_ID` 会使现有通行密钥失效（它们绑定到旧主机名）。在人们注册之前选择你的域名。

## 4. 多用户

任何能访问 URL 的人都可以创建自己的档案——每个档案获得隔离的数据。这是默认设置：开放注册，没有管理员。

如果你想控制谁能进入，`.env` 中的两个可选设置可以改变这一点：

```bash
ADMIN_UIDS=youruserid      # 逗号分隔；这些用户获得管理后台
INVITE_ONLY=1              # 新档案需要邀请码
```

先注册你自己的通行密钥档案，然后在 `./data/db.json` 的 `users[].id` 中找到你的 id，放入 `ADMIN_UIDS`。你将在设置中获得一个**管理后台**链接：谁正在训练、每个用户的训练历史和体重、禁用账户的能力（登出并在所有地方锁定，直到你重新启用它），以及——在 `INVITE_ONLY=1` 下——生成和撤销邀请码。当你开启仅邀请时，现有账户继续工作。管理员访问由你的通行密钥控制并在服务端强制执行，因此不需要单独登录。

想把整个东西保持在开放互联网之外？VPN 或认证代理（Authelia、Cloudflare Access……）放在前面仍然有效，并且可以与上述组合使用。

## 5. 备份

所有内容都在 `./data` 中：

```bash
tar czf opengym-backup-$(date +%F).tar.gz data/
```

该存档包含所有档案、通行密钥和训练历史。通过解压回项目文件夹来恢复。（单个用户也可以从设置中将自己的数据导出为 JSON。）

## 6. 通知

openGym 可以向你的手机/桌面推送两种提醒，即使应用没有打开：休息计时器结束，以及在你有训练计划但未记录的日子的提醒。在 **设置 → 通知** 中按档案开启（需要已登录的通行密钥档案和 HTTPS——参见第 3 节）。

服务器端无需设置，每个时区也无需配置：VAPID 密钥在首次运行时生成并保存到 `./data/vapid.json`，每个用户的浏览器在开启提醒时自动报告自己的时区——它在当地时间触发，旅行时跟随他们，无论服务器本身在哪个时区运行。

**保持屏幕常亮**（设置 → *训练期间*）有相同的传输要求：Wake Lock API 仅在 HTTPS 或 `http://localhost` 上可用，因此在纯局域网 IP 实例上该开关显示为不支持。服务器端也无需配置，iOS 在手机处于低电量模式时拒绝锁定。

## 7. 更新

运行预构建镜像：

```bash
git pull                    # 获取 compose/配置更改
docker compose pull
docker compose up -d
```

从源码构建：

```bash
git pull
docker compose up -d --build
```

应用外壳有版本号（`?v=N`），因此客户端在下次加载时获取更改。你的 `./data` 和下载的媒体不受影响。

## 故障排除

| 症状 | 修复 |
|---|---|
| 手机上没有通行密钥提示 | 你在 `http://` 或 IP 上，不是 HTTPS。设置域名（第 3 节）。 |
| 登录时"验证失败" | `RP_ID`/`ORIGIN` 与地址栏中的 URL 不匹配。确保精确匹配，重启。 |
| 媒体没有下载 | `docker compose logs media`。重新运行 `docker compose up -d`，或运行 `./scripts/fetch-media.sh`。 |
| 端口 8080 已被使用 | 在 `.env` 中设置 `WEB_PORT=9090`（本地测试时也更新 `ORIGIN`）。 |
| 设置中没有"通知"选项 | 需要已登录的档案和 HTTPS（或 `localhost`）——访客模式和局域网上的纯 HTTP 无法订阅。 |
| 日提醒在错误的时间触发 | 在设置中关闭再开启，让它重新检测你浏览器的时区（每次应用加载时也会自动发生——参见第 6 节）。 |
| 想重置卡住的登录 | 在浏览器中删除 cookie；会话只是签名的 cookie。 |
| `docker compose pull` 失败，提示"denied"/"unauthorized" | 预构建镜像尚未发布，或需要发布，或 GHCR 包仍然是私有的——改为从源码构建（`docker compose up -d --build`）。 |
