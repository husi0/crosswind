#!/bin/bash
# Opens a Crosswind .dmg on a Mac the way a person would, and fails if the app doesn't come up.
# Usage: tools/check-mac-dmg.sh path/to/Crosswind.dmg [folder for screenshots]
set -u
DMG="$1"
SHOTS="${2:-shots}"
APP=/Applications/Crosswind.app
MNT=/tmp/crosswind-dmg
fail=0
mkdir -p "$SHOTS" "$MNT"
sw_vers
uname -m

# a file saved by a browser carries this mark, and macOS checks marked apps before opening them
xattr -w com.apple.quarantine "0081;$(printf %x "$(date +%s)");Safari;$(uuidgen)" "$DMG"

echo "== the disk image mounts"
hdiutil attach "$DMG" -nobrowse -readonly -mountpoint "$MNT" || exit 1
ls -la "$MNT"
rm -rf "$APP"
ditto "$MNT/Crosswind.app" "$APP" || exit 1
hdiutil detach "$MNT"
xattr -w com.apple.quarantine "0081;$(printf %x "$(date +%s)");Safari;$(uuidgen)" "$APP"

echo "== the signature is intact (if not, macOS calls the app damaged)"
codesign --verify --deep --strict --verbose=2 "$APP" || fail=1
lipo -archs "$APP/Contents/MacOS/Crosswind"
echo "Gatekeeper says:"
spctl --assess --type execute --verbose=4 "$APP"

echo "== first double-click, as downloaded"
open "$APP" &
sleep 15
screencapture -x "$SHOTS/1-first-open.png"
pkill -x Crosswind
killall CoreServicesUIAgent 2>/dev/null

echo "== opening after the person allows it"
xattr -dr com.apple.quarantine "$APP"
open "$APP" --args --remote-debugging-port=9333
page=""
for _ in $(seq 30); do
  sleep 2
  page=$(curl -s http://127.0.0.1:9333/json/list) && [[ "$page" == *index.html* ]] && break
done
sleep 12
screencapture -x "$SHOTS/2-opened.png"
echo "$page"
if pgrep -x Crosswind >/dev/null && [[ "$page" == *index.html* ]]; then
  echo "Crosswind opened."
else
  echo "Crosswind did NOT open."
  fail=1
fi
pkill -x Crosswind
exit $fail
