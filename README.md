# openGym 中文版 · 带热量缺口 · 云端编译 ipa

把 [DuarteSantos8/openGym](https://github.com/DuarteSantos8/openGym) 编译成**未签名 ipa**，并在这份代码上做了三件上游没有的事：整站中文默认、一个算热量缺口的新页面、动图改成静帧铺底淡入。

推代码 → GitHub 的 macOS 机器自动编译 → 在 Actions 页面下载 `openGym-ipa`，解开就是 `App-unsigned.ipa`。

**现成的包**：[v1.4.5-cn.2](https://github.com/AnxF-wj/openGym-cn-ipa/releases/download/v1.4.5-cn.2/openGym-unsigned.ipa)（199 MB，iOS 15.5+ / arm64，未签名）

```bash
sha256  e70e40ac5e9b03722bcd1e6c4ee75e494c4c3f6279eac3c6d5be035f69c7e751
```

## 为什么不是 GitHub 的 Fork

上游有 2.3 万个文件（其中 1.3 万个是动图素材，228 MB），完整 fork 一份既慢又难看清楚改了什么。所以这里**不是 fork**，而是一套构建配方：

- 编译时按固定提交（`e4a68a9`）下载上游源码（含全部动图素材）
- 把 `overlay/` 里的 15 个文件盖上去
- 再编译

好处是补丁一目了然——打开 `overlay/` 就是全部的改动，不用在几万个文件里找。想改上游版本，改 `.github/workflows/build-ipa.yml` 里的 `UPSTREAM_SHA`，重跑即可；overlay 覆盖的是整份文件，上游改动大了会编译报错，这时候对着报错补一下就行，不会悄悄编出个四不像。

## 改了什么

**1. 中文默认**（`overlay/frontend/src/lib/default-lang.js`）
上游已有 23 种语言、中文包 6195 条，但新装的手机会按系统语言走，英文系统就开成英文。这里把中文放成最后兜底：实例配置和设备语言仍然优先，都不匹配时直接中文。设置里随时能换。

**2. 热量缺口页**（`views/Fuel.jsx` + `lib/fuel.js` + `lib/fuel-foods.js`）

- 基础代谢用 Mifflin-St Jeor，要身高/年龄/性别，**体重直接取你已有的称重记录**，不用再填一遍
- 消耗 = 基础代谢 × 活动系数 + **当天真实训练消耗**（`lib/active-energy.js` 按训练的起止时间和当天体重算，练完就进预算）
- 缺口 = 总消耗 − 今天吃的。预算有下限（基础代谢 85%，男 1500 / 女 1200 千卡），不会给出饿肚子的目标
- 内置 90 种中式食物（含外卖、奶茶），按 100g 记，蛋白质同步追踪（目标 1.4g/kg）
- 首页多一张「热量」卡，点进去是完整页面：缺口大数字、预算环形、消耗构成、三餐分组、减重进度、按当天数字生成的具体建议

**3. 动图**（`components/Media.jsx` + `index.css` + `scripts/catalogue/interpolate-clips.mjs`）

两个问题，一个在播放器这边，一个在文件里：

- 原来 `<img src="动图">` 直接顶在白底上，1–3MB 的 GIF 解码完成前就是一块白。现在静帧先铺底，动图解码后淡入，切动作时不闪白。
- 上游的动图是 **12 帧、总长 1.2 秒**的动作，但时间表被 GIF 转码写坏了：9 帧各 100ms，另外 3 帧各 **1000ms**，于是 1.2 秒的动作被拉成 3 秒，中间一顿一顿。裁切时间表治不了——这些文件带 B 帧合成偏移（`ctts` 最大 1.4 秒），只改时长会让一半帧解不出来（实测 12 帧只出 6 帧）。所以改成**重编码**：丢掉原始时间戳、把帧铺在匀速网格上、插值到 **48fps**。

代价是负的：上游的编码很松，四倍帧数在 CRF 18 下反而更小（实测 40 个样本 0.96 倍，全量 172MB → **151MB**，整包 207MB → **199MB**）。6554 个文件在 4 个进程上跑 12 分钟；另外 37 个是**单帧静态图**，没有动画可插，原样保留，所以最后是 6517 个 48fps + 37 个静态。

## 自己重新编译

在仓库里点 **Actions → Build iOS IPA → Run workflow**，或者 push 到 `main`。

编译流程：`npm ci` → 跑 overlay 的测试 → `npm run build:mobile`（vite 打包 + cap sync + pod install）→ 生成 App scheme → `xcodebuild archive`（不签名）→ 打包 `Payload/App.app` 成 ipa。

约 20–30 分钟，产物 230 MB 左右——**6500 张静帧 + 6500 段动图全部打进包里**。上游会把动图从 ipa 里删掉（他们的商店版运行时下载动图包），这个 fork 没有那个下载服务，删了就没有动图，所以留着。代价是包大、下载慢，换来的是飞行模式也有动图。

> 动图素材的授权只覆盖 openGym 本身（见上游 `catalogue/media/NOTICE.md`），不是 AGPL 的一部分。这里的做法是编译时从上游仓库取，不在本仓库里再存一份。

## 装到 iPhone（Windows，约 10 分钟）

要求 **iOS 15.5 及以上**（iPhone 6s 及以后都够），arm64，iPhone / iPad 都能装。

1. 装 USB 驱动：微软商店搜 **Apple Devices**（或官网 iTunes，别装商店版），装完连手机点「信任」
2. 装 [Sideloadly](https://sideloadly.io)
3. 把 `App-unsigned.ipa` 拖进去，填 Apple ID，点 **Start**
4. 手机上「设置 → 通用 → VPN 与设备管理」信任描述文件

免费 Apple ID 签 7 天，到期连电脑再点一次 Start 续期，**数据不丢**（数据在 App 内，不在签名里）。

## 许可

上游是 **AGPL-3.0**（全文见本仓库 `LICENSE`），动图素材另有授权（只许用在 openGym 里，不属 AGPL）。这个仓库的补丁同样按 AGPL-3.0 发布，源码公开可见；把编译出的 ipa 给别人时，对方有权拿到这份源码。
