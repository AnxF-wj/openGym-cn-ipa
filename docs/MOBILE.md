# 构建移动应用（iOS / Android）

openGym 从同一代码库发布两种版本：

| | **自托管**（本仓库默认） | **移动应用**（`VITE_MOBILE=1`） |
|---|---|---|
| 运行方式 | 在任何浏览器中，连接你自己的服务器 | 原生运行在 iPhone / Android 上（Capacitor 外壳） |
| 账号 | 通行密钥登录，每人一个档案 | 无——手机*就是*账号 |
| 数据 | 同步到你的服务器，桌面端可读 | 保存在设备上（应用私有存储中的文件） |
| 提醒 | 来自你服务器的 Web Push | 原生本地通知，不涉及服务器 |
| 运动媒体 | 由你的服务器提供（`img/`、`gif/`） | 从 jsDelivr CDN 加载 |

移动版本永远不会与后端通信：没有登录界面，没有同步，没有遥测。状态在每次更改时从 `localStorage` 镜像到应用私有数据目录中的 `opengym-state.json`（iOS 在压力下允许驱逐 WebView 存储——文件镜像是持久副本，在启动时恢复）。备份通过操作系统分享表发出，而不是浏览器下载。

## 前提条件

- Node 20+
- **Android：** Android Studio（捆绑 SDK）。Gradle 需要 Java 21。
- **iOS：** 带有 Xcode 15+ 和 CocoaPods 的 Mac（`brew install cocoapods`）。免费 Apple ID 足以在你自己的 iPhone 上运行应用（见下文）；付费会员仅用于 App Store 分发，openGym 不做这个。

## 构建与运行

```sh
cd frontend
npm install
npm run build:mobile        # VITE_MOBILE 构建 + `cap sync` 到 android/ 和 ios/

npx cap open android        # 打开 Android Studio → 在模拟器或设备上运行
npx cap open ios            # 打开 Xcode（仅 Mac）→ 设置你的签名团队，然后运行
```

`npm run build:mobile` 将 CDN 媒体基础路径烘焙到包中，并将 web 构建复制到两个原生项目中——每次 web 代码更改后在原生构建之前重新运行它。

> **注意：** `build:mobile` 之后，`frontend/dist` 包含*移动*包。在将 `dist` 部署到服务器之前，再次运行普通的 `npm run build`。

## 应用图标和启动画面

`frontend/resources/icon.svg` 是 1024×1024 的源文件（应用的哑铃图标在应用背景上）。在有工具的机器上从中生成所有平台资源：

```sh
cd frontend
npx @capacitor/assets generate --iconBackgroundColor '#0c0e12' --splashBackgroundColor '#0c0e12'
```

（如果生成器不接受 SVG，先导出到 `resources/icon.png`，1024×1024——任何图像工具都可以做到。）

## 分发——故意不进应用商店

openGym 的移动应用不在 Play 商店或 App Store 上，这是有意为之：没有商店账号，没有商店规则，没有你和开源应用之间的年费。

### Android——侧载 APK

官方签名 APK 在 **[opengym.duarte-santos.ch](https://opengym.duarte-santos.ch)**。Android 第一次会要求你允许从浏览器安装——这是 Play 商店外任何应用的标准流程。

构建和签名你自己的：

```sh
cd frontend && npm run build:mobile
cd android && ./gradlew assembleRelease            # → app/build/outputs/apk/release/app-release-unsigned.apk

# 一次性：创建密钥库。保留它——更新必须用同一个密钥签名，
# 否则 Android 拒绝在旧版本上安装新版本。
keytool -genkeypair -keystore my.keystore -alias opengym -keyalg RSA -validity 10950

# 对齐 + 签名（zipalign/apksigner 随 Android SDK build-tools 附带）
zipalign -f -p 4 app-release-unsigned.apk aligned.apk
apksigner sign --ks my.keystore --ks-key-alias opengym --out openGym.apk aligned.apk
```

### iPhone——实际可行的方案

Apple 不允许在 App Store 之外安装应用，因此没有可以简单安装的 `.ipa` 下载。你的免费选项：

- **自托管 + PWA**（推荐）：在 Safari 中打开你的实例 → 分享 → *添加到主屏幕*。全屏应用，无过期，加上同步和通行密钥。
- **Xcode 免费签名：** 用免费 Apple ID 作为团队在 Xcode 中打开 `ios/`，运行到你自己的 iPhone 上。Apple 在 7 天后使签名过期；从 Xcode 重新运行以续期。
- **AltStore：** 通过 Mac 配套应用自动完成 7 天重新签名。

### 维护者的发布说明

- 每次发布时更新 `android/app/build.gradle` 中的 `versionName`/`versionCode`；与 `frontend/package.json` 保持同步。`versionCode` 必须严格递增，否则更新不会在现有 APK 上安装。
- **许可证：** openGym 是 AGPL-3.0，它本身与应用商店服务条款不太兼容。`NOTICE.md` 携带一个应用商店例外（AGPL §7 下的额外许可），由版权所有者授予——仅在商店分发发生时相关。
- 应用仅在开启训练日提醒时请求通知权限，并且（在 Android 上）声明 `SCHEDULE_EXACT_ALARM` 以便提醒在用户允许的情况下精确到分钟触发。
