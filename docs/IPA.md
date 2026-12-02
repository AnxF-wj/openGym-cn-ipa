# 从 GitHub Actions 出 ipa，再装到 iPhone

这个仓库把 openGym 的 Capacitor iOS 工程接上了 GitHub 的 macOS 云机器：不用 Mac、不用苹果开发者账号（免费 Apple ID 就够安装），推送代码后自动产出 **未签名的 `openGym.ipa`**。

整条链路两步：**云上编译 → 手机上自签安装**。第二段必须在 Windows/macOS 本机做，因为签名要用你自己的 Apple ID 私钥。

---

## 一、云上编译（约 10 分钟，一次配好）

推送到 `main` 后自动触发，也可以手动：**Actions → Build iOS IPA → Run workflow**。

它做了什么（`.github/workflows/ios-ipa.yml` → `scripts/build-ipa.sh`）：

1. `npm ci` 装依赖，跑 `vitest`（`nutrition` 的算术和两个页面的挂载测试都在里面）
2. `npm run build:mobile`：`VITE_MOBILE=1` 打包网页，并 `cap sync` 把产物拷进 `ios/App/App/public`，同时 `pod install`
3. `xcodebuild -workspace App.xcworkspace -scheme App -configuration Release -sdk iphoneos`，带 `CODE_SIGNING_ALLOWED=NO`
4. 打包成 `Payload/App.app` → `openGym-unsigned.ipa`，上传为构建产物（保留 30 天）

产物在本次运行的页面底部 **Artifacts → openGym-ipa**，下载解开就是 `openGym-unsigned.ipa`。

> 为什么必须不签名：`.ipa` 的签名绑定你的 Apple ID 和设备列表，只能在你的机器上、用你的账号完成。任何"别人签好的 ipa"都装不到你手机上。

## 二、装到 iPhone（Windows，约 10 分钟）

### 1. 装 USB 驱动
二选一：微软商店的 **Apple Devices**（体积小），或苹果官网的 **iTunes**（别装商店版）。装完连上手机点「信任」。

### 2. 装 Sideloadly
https://sideloadly.io 下载 Windows 版。

### 3. 签名安装
1. 手机连电脑，打开 Sideloadly
2. `openGym-unsigned.ipa` 拖到 IPA 栏
3. Apple account 填你的 Apple ID
4. 点 Start，输密码（开了双重认证的，去 appleid.apple.com → 安全 → App 专用密码，生成一个填进去）
5. 走完进度条，桌面出现 openGym

### 4. 信任证书
iPhone：**设置 → 通用 → VPN 与设备管理 → 开发者 App → 你的 Apple ID → 信任**。然后就能打开。

> **7 天到期**：免费 Apple ID 签的名有效 7 天，到期图标点开闪退。手机连电脑，对同一个 ipa 再点一次 Start 续期，**数据不会丢**（状态存在 App 沙盒里）。
> 想永久有效只有两条路：Apple 开发者计划（$99/年），或自建服务器用 PWA。

## 三、这一版改了什么

- **新增「营养」页签**（`src/views/Nutrition.jsx` + `src/lib/nutrition.js`）
  - 用 Mifflin-St Jeor 从身高/年龄/性别/活动量 + 你的称重记录算基础代谢和每日预算
  - **训练消耗取自已完成的训练**（`end - start` 的真实时长 × 5 MET），不用手填
  - 蛋白质目标按 1.4 g/kg，饮食记录内置 90 种中式食物（`src/lib/foods.js`）
  - 缺口、周趋势（最小二乘斜率）、预计达成日、按数据生成的具体建议
  - 摄入预算有下限：不低于基础代谢 85%，且男 1500 / 女 1200
- **动图显示重做**（`src/components/Media.jsx`）
  - 先用静帧铺底，GIF 解码完再淡入——不再有加载时那块白屏
  - IntersectionObserver 控制：划出屏幕的动图自动退回静帧，一组超级组不再同时解码两个 GIF
  - 加载中转圈、失败可点重试、`prefers-reduced-motion` 默认静帧
  - 容器改 `aspect-ratio` + `object-fit: contain`，深色主题下不再是一块刺眼的白板
- **默认中文**（`DEF.lang = 'zh'`），并补齐 60+ 条营养页的中文串
- 「练习库」从页签移到首页右上角（五个页签才放得下中间的凸起按钮）

## 四、许可

上游是 **AGPL-3.0**（见 `LICENSE`）。这个 fork 的修改同样以 AGPL-3.0 发布：分发自建版本时要一并提供源码。自用安装不受影响。
