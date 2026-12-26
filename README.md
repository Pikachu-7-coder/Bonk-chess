# BONK! Chess 2.5D — Offline Edition

A goofy, cartoon-styled 2.5D chess game for Android. Zero network permissions, no accounts, no ads — everything runs locally on the device.

![Logo](assets/www/logo.png)

## Features

- **2.5D perspective board** with extruded slab sides, layered cartoon backdrops, parabolic piece hops, castling slides, and explosive capture VFX.
- **Two rule modes**
  - ⚡ **Bonk Battle** — fill the Bonk Meter by capturing or giving check, then spend it on comic powers: 🛡️ Shield, 🍌 Banana, 🦘 Hop.
  - ♟️ **Classic Chess** — standard chess rules (check, castling, en passant, pawn promotion).
- **Play vs AI** on an endless level ladder (Level 1 → ∞) with boss rules, stars, and coins, plus **local 2-player PvP** with custom names, optional turn clock, and auto-flip.
- **Daily puzzles**, a **cosmetic coin shop** (costumes, capture VFX, arena themes), and a quick in-game guide.
- **Comedy audio**: unique synthesized move SFX per piece, comic quips, and selectable looping BGM with volume control.
- **Touch & mouse**: tap-to-move or drag-and-drop, undo, hints, board flip, restart, and saved-match continue.
- **100% offline**: `AndroidManifest.xml` requests no `INTERNET` permission; the `WebView` only loads `file:///android_asset/www/index.html`. Progress and purchases are saved in `localStorage`.

## Requirements

**To play:** Android 7.0 (API 24) or newer. Portrait orientation.

**To build from source (Windows):**
- Android SDK with **build-tools 35.0.0** and **platform android-35** (default path in `build_apk.bat`: `C:\Users\ABC\.gemini\antigravity\scratch\android-sdk`)
- **JDK 17+** (`javac`, `keytool` on `PATH`)
- **Python 3** (`python` on `PATH`, used to insert `classes.dex` into the APK)

## Building the APK

```powershell
$env:BONKCHESS_KEYSTORE_PASS = '<your-keystore-password>'
.\build_apk.bat
```

The script compiles resources with `aapt2`, compiles Java with `javac`, converts bytecode with `d8`, then aligns, signs, and verifies `BONK-Chess-2.5D-Offline.apk`.

If `bonkchess-release.jks` does not exist, the script generates one using `BONKCHESS_KEYSTORE_PASS`. **Keep that keystore and password safe** — you need them to sign future updates for the same app ID. The keystore, password, intermediate `build/` output, and `.apk` files are gitignored and never committed.

Update the `SDK` path near the top of `build_apk.bat` if your Android SDK lives elsewhere.

## Project structure

```
AndroidManifest.xml             App metadata (com.bonkchess.comedy25d, v2.1.0)
build_apk.bat                   End-to-end APK build & signing script
src/com/bonkchess/comedy25d/
  MainActivity.java             Fullscreen immersive WebView host
assets/www/
  index.html                    UI overlays, HUD, modals, board stage
  styles.css                    2.5D board, cartoon themes, animations
  game.js                       Main controller, modes, AI ladder, save state
  chess-engine.js               Move generation and rules validation
  ai.js                         AI opponent
  puzzles.js                    Daily puzzle content
  shop.js                       Cosmetic shop & unlocks
  characters.js                 Cartoon piece art
  audio.js                      Synthesized BGM & comedy SFX
  vfx.js                        Canvas particle effects
res/                            Launcher icons, app name, theme
```

## Version

- `versionName` **2.1.0** / `versionCode` **4**
- `minSdkVersion` 24, `targetSdkVersion` 35
