# 第三方声明

openGym — 版权所有 (C) 2026 Duarte Santos。
openGym 自身的代码在 **GNU AGPL v3.0** 许可下发布（参见 [LICENSE](LICENSE)）。

## 应用商店例外

作为 AGPL v3.0 第 7 条下的额外许可，版权所有者允许通过应用商店平台（如 Apple App Store 和 Google Play）分发 openGym 移动应用，这些平台的服务条款原本与 AGPL 不兼容，前提是相应的源代码在 AGPL 下仍然可在项目仓库中获取。此许可仅适用于分发渠道，不以其他方式限制许可。

## 身体图几何数据

身体图绘制所用的肌肉轮廓（`frontend/src/lib/body-paths.js`）源自 Melih Colpan 的 [**MuscleMap**](https://github.com/melihcolpan/MuscleMap)，在 **MIT 许可**下使用，许可文本如下。MuscleMap 将其路径数据作为 Swift 源代码而非 `.svg` 文件提供；路径已转换为 JSON 模块，其子组形状已删除，其他方面未做修改。

```
MIT License

Copyright (c) 2026 Melih Colpan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 运动数据与媒体

运动名称、说明（英文在 `frontend/src/lib/exercises-data.js`，其他语言在 `frontend/src/instr/`，通过 `scripts/build-instructions.mjs` 重新生成）、图片和动画（构建时获取到 `media/`）来自 [**hasaneyldrm/exercises-dataset**](https://github.com/hasaneyldrm/exercises-dataset)，**不受** openGym 的 AGPL 许可覆盖——它们仍受该数据集自身条款的约束。媒体文件不在此仓库中分发；它们在首次运行时从上游源下载。如果你分发包含媒体的 openGym，请先查看上游许可。
