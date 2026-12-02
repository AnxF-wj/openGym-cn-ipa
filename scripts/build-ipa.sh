#!/usr/bin/env bash
# Builds an unsigned .ipa from the Capacitor iOS project.
#
#   ./scripts/build-ipa.sh
#
# Requires macOS with Xcode and CocoaPods (both are on GitHub's macos runners, which is what
# .github/workflows/ios-ipa.yml uses). The result is unsigned on purpose: Apple will not let a
# third-party machine sign for your device, so the last step — Sideloadly / AltStore / Xcode
# with your own Apple ID — has to happen on your side. See docs/IPA.md.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)

echo "== 1/4 安装依赖"
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  if [ -f package-lock.json ]; then npm ci; else npm install; fi
fi

echo "== 2/4 构建移动端资源并同步到原生工程（含 pod install）"
npm run build:mobile

echo "== 3/4 编译（不签名）"
cd ios/App
# The workspace is committed but Pods/ is not, so check for Pods rather than the workspace —
# a committed workspace with no Pods directory builds straight into "module not found".
if [ ! -d Pods ] || [ ! -d App.xcworkspace ]; then
  echo "Pods 缺失 —— 补跑 pod install"
  pod install || exit 1
fi
set +e
xcodebuild -workspace App.xcworkspace -scheme App -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' \
  -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" CODE_SIGN_ENTITLEMENTS="" \
  build > build.log 2>&1
RC=$?
set -e
tail -25 build.log
if [ "$RC" -ne 0 ]; then
  echo ""
  echo "编译失败（$RC）。报错摘要："
  grep -n "error:" build.log | head -20 || true
  exit "$RC"
fi

APP=build/Build/Products/Release-iphoneos/App.app
[ -d "$APP" ] || { echo "找不到产物：$APP"; exit 1; }
[ -f "$APP/public/index.html" ] || { echo "网页资源没进包（public/index.html 缺失）"; exit 1; }

echo "== 4/4 打包 ipa"
cd "$ROOT"
rm -rf Payload openGym-unsigned.ipa
mkdir -p Payload
cp -R "frontend/ios/App/$APP" Payload/
zip -qry openGym-unsigned.ipa Payload
rm -rf Payload

echo ""
echo "完成：$ROOT/openGym-unsigned.ipa  ($(du -h openGym-unsigned.ipa | cut -f1)，未签名)"
