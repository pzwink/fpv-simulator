#!/bin/bash
# Builds "Neo FPV Practice Field.app" from the simulator in the parent folder.
# Usage: bash build.sh            (run again after changing the simulator)
set -euo pipefail
cd "$(dirname "$0")"
HERE="$PWD"
SRC="$(cd .. && pwd)"
NAME="Neo FPV Practice Field"
APP="$HERE/dist.noindex/$NAME.app"
ELECTRON="$HERE/node_modules/electron/dist/Electron.app"
VERSION="$(node -p "require('./package.json').version")"

if [ ! -d "$ELECTRON" ]; then
  echo "Electron is missing. Run: npm install && node node_modules/electron/install.js" >&2
  exit 1
fi

echo "1/5 copy Electron"
rm -rf "$APP"
mkdir -p "$HERE/dist.noindex" # .noindex: keeps this copy out of Spotlight
cp -R "$ELECTRON" "$APP"

echo "2/5 copy the simulator"
RES="$APP/Contents/Resources"
rm -f "$RES/default_app.asar"
mkdir -p "$RES/app/web"
cp "$HERE/main.js" "$HERE/package.json" "$RES/app/"
cp "$SRC/index.html" "$SRC/flight.css" "$RES/app/web/"
cp -R "$SRC/js" "$SRC/vendor" "$SRC/assets" "$RES/app/web/"

echo "3/5 icon"
ICONSET="$(mktemp -d)/icon.iconset"
mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$HERE/assets/icon.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$HERE/assets/icon.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$RES/electron.icns"

echo "4/5 app name and version"
PLIST="$APP/Contents/Info.plist"
set_key() { /usr/libexec/PlistBuddy -c "Set :$1 $2" "$PLIST" 2>/dev/null || /usr/libexec/PlistBuddy -c "Add :$1 string $2" "$PLIST"; }
set_key CFBundleName "$NAME"
set_key CFBundleDisplayName "$NAME"
set_key CFBundleIdentifier "local.neofpv.simulator"
set_key CFBundleShortVersionString "$VERSION"
set_key CFBundleVersion "$VERSION"
set_key LSApplicationCategoryType "public.app-category.simulation-games"
# Chromium also scans Bluetooth serial ports when listing ports. Without
# these keys macOS kills the app the moment Connect remote is pressed.
set_key NSBluetoothAlwaysUsageDescription "Used to list the serial ports a remote can connect to (the remote uses USB, not Bluetooth)."
set_key NSLocalNetworkUsageDescription "Used in two-player mode to connect directly to the other computer on the same Wi-Fi."
set_key NSBluetoothPeripheralUsageDescription "Used to list the serial ports a remote can connect to (the remote uses USB, not Bluetooth)."

echo "5/5 sign (ad hoc, for this Mac)"
codesign --force --deep --sign - "$APP" >/dev/null 2>&1
codesign --verify --deep "$APP"

echo "done: $APP"
