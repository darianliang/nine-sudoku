#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
xcrun --find swiftc >/dev/null
plutil -lint macos/Info.plist
out="$HOME/Downloads/Nine-builds"
mkdir -p "$out"
work=$(mktemp -d "$out/build.XXXXXX")
app="$work/Sudoku.app"
resources="$app/Contents/Resources"
mkdir -p "$resources/src" "$app/Contents/MacOS"
cp macos/Info.plist "$app/Contents/"
cp macos/Sudoku.icns index.html "$resources/"
cp src/{board.js,engine.js,style.css} "$resources/src/"
arch=$(uname -m)
xcrun swiftc -swift-version 5 -O -target "$arch-apple-macosx13.0" macos/main.swift -o "$app/Contents/MacOS/Sudoku"
codesign --force --sign - "$app"
codesign --verify --strict --verbose "$app"
archive="$work/Sudoku-1.3.0-$arch.zip"
ditto -c -k --keepParent "$app" "$archive"
echo "Local build: $archive"
open -R "$archive"
open "$app"
