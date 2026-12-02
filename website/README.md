# opengym.duarte-santos.ch

项目网站的源码——纯手写 HTML/CSS/JS，无构建步骤，由 nginx 提供服务。

不在此文件夹中（部署时添加）：

- `img/` — 来自 `../assets/screenshots/` 的五张截图加上 `banner.png`
- `icon-180.png` / `icon-512.png` — 从 `../frontend/public/` 复制（与 PWA 使用的图标相同，因此浏览器标签页、主屏幕和应用都匹配）
- `openGym.apk` — 签名的发布构建（参见 `../docs/MOBILE.md`）

`site.js` 在查看时从公共 GitHub API 获取 star/fork 计数。
