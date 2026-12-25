<div align="center">

# Nebula

**Design your quiet.**

An offline-first ambient soundscape mixer, Pomodoro & sleep studio, and OLED Always-On Display for Android — built with React Native and Expo. No ads, no subscriptions, no accounts, and no tracking.

[![Version](https://img.shields.io/github/v/release/Brianali-codes/Nebula?label=release&color=F5A665)](https://github.com/Brianali-codes/Nebula/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Android%20(arm64--v8a)-34d399)](https://github.com/Brianali-codes/Nebula/releases/latest)
[![Expo](https://img.shields.io/badge/Expo-SDK%2058-0D0D0F?logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-38bdf8?logo=react)](https://reactnative.dev)
[![Ko-fi](https://img.shields.io/badge/Support-Ko--fi-F472B6?logo=kofi&logoColor=white)](https://ko-fi.com/brianalicodes)

[Download Latest APK](https://github.com/Brianali-codes/Nebula/releases/latest) · [Changelog](./CHANGELOG.md) · [Report a Bug](https://github.com/Brianali-codes/Nebula/issues)

</div>

---

## Features

### Sound Studio & Mixer
- **64 Gapless Audio Layers** — 30 Ambient, Nature & Noise tracks plus 34 ASMR triggers (including stereo-panned ear-to-ear layers), with 5-second previews on locked Supporter tracks.
- **Tactile Mixing** — Tap any Bento card to toggle, drag left or right to scrub volume with haptic detents, long-press to Solo, or switch to Vertical Pillar faders.
- **Organic Breathe Mode** — Gently swells and recedes active layers on slow, independent waves so loops feel alive instead of static.
- **Custom Offline Uploads** — Import your own `.m4a`, `.mp3`, `.wav`, `.ogg`, or `.aac` loops directly into the mixer with custom categories and card accents.
- **Library Controls** — Instant search, category & ASMR sub-category filters, pinned Favorites, mix Shuffle, and 6-second Undo Clear.
- **Lazy-Loading Audio Engine** — Creates native players only when a layer's volume rises above `0` and releases them when muted, keeping playback smooth across all 64 tracks.

### Scenes & Local Backup
- **Curated & Custom Scenes** — Built-in mood presets across Focus, Nature, Lo-Fi, Sleep, and ASMR, plus unlimited custom saved mixes and a selectable startup scene.
- **Offline Backup & Restore** — Export and import your saved soundscapes as JSON using the native share sheet and document picker.

### Focus & Sleep Studio
- **Interactive Rotary Dial** — 41-tick studio dial with major/minor index marks; drag to set Pomodoro or Sleep durations with live end-time readouts.
- **Pomodoro Cycles** — Work/break cadence presets, 4-dot cycle tracker, and automatic break audio behavior (*Duck 25%*, *Pause*, or *Keep Full*).
- **Sleep Timer** — Quick duration presets, ±5m nudges, and smooth `5s`, `10s`, or `30s` audio fade-outs.

### Zen Mode & OLED Always-On Display
- **30 Bedside Clock Faces** — 15 free default styles and 15 Supporter Pro styles (including *Retro Flip* split-flap tiles, *Matrix Grid*, *Eclipse Halo*, *Horizon Wave*, *Astral Orbit*, *Bauhaus Dial*, and *Polar Rings*) with a Default/Pro filter switcher.
- **Display Controls** — 4 clock fonts, hardware brightness dimming, 12h/24h, seconds, and date toggles, Portrait & Landscape desk clock modes, 60-second OLED burn-in pixel shift, and optional auto-launch while plugged in (while Nebula is open).

### Insights & Personalization
- **Local Analytics** — Daily streaks, 2×2 overview stats, top sound layer tracking, interactive 7-day Listening & Sleep Quality bar charts with tappable day breakdowns, and 1-tap sleep check-ins.
- **15 Dark Themes** — 4 free palettes plus 11 Supporter palettes unlockable via a Ko-fi Supporter Code.
- **5-Step Onboarding** — Intro preview, compact feature overview, palette & scene setup, bedside clock styling, and playback/legal setup.

### Offline Playback & Updates
- **Background Audio & Lock Screen** — Android foreground playback with lock-screen media controls, active scene titles, optional *Mix with other apps* mode, and scheduled Pomodoro/Sleep timer notifications.
- **Rate-Limit-Free Update Checker** — On launch (after hydration and onboarding), Nebula checks a static `latest.json` file hosted in this repo over GitHub's CDN with a 5-second timeout, displays dynamic release changelogs, remembers skipped versions, and fails silently when offline.

---

## Install (Android)

1. Download the latest `arm64-v8a` `.apk` from [Releases](https://github.com/Brianali-codes/Nebula/releases/latest).
2. Open the downloaded file on your Android device (allow **Install unknown apps** for your browser or file manager if prompted).
3. Tap **Install**, launch Nebula, and optionally grant notification permission on Android 13+ for lock-screen controls and timer alerts.

> **Note:** Prebuilt releases target `arm64-v8a`, which covers most modern Android phones.

---

## Privacy & Permissions

Nebula stores your theme preferences, custom mixes, imported audio references, listening insights, and timer settings strictly on-device via local storage.

- **No accounts, no ads, no analytics, no crash telemetry.**
- **Permissions used:**
  - `POST_NOTIFICATIONS` *(optional, Android 13+)* — Lock-screen playback controls and timer alerts.
  - `FOREGROUND_SERVICE` / `FOREGROUND_SERVICE_MEDIA_PLAYBACK` / `WAKE_LOCK` — Reliable background audio with the screen off.
  - `MODIFY_AUDIO_SETTINGS` / `VIBRATE` — Audio focus handling and tactile fader haptics.
- **Explicitly blocked:** `RECORD_AUDIO` (no microphone access), location, or contacts are never requested.

---

## Tech Stack

- **Core:** React Native `0.88`, Expo SDK `58`, React `19.3`, TypeScript `~6.0`
- **Audio & Media:** `expo-audio` (native) & Web Audio API (web), `expo-asset`, `expo-document-picker`, `expo-file-system`, `expo-sharing`
- **Device & System:** `expo-notifications`, `expo-brightness`, `expo-battery`, `expo-haptics`, `expo-keep-awake`, `expo-splash-screen`
- **Navigation & UI:** `@react-navigation/bottom-tabs`, `react-native-svg`, `lucide-react-native`, `@expo-google-fonts/montserrat`
- **Storage:** `@react-native-async-storage/async-storage`
- **Package Manager & Builds:** `pnpm`, EAS Build (`arm64-v8a`, R8 minification & resource shrinking)

---

## Project Structure

```text
Nebula/
├── .github/workflows/
│   └── update-latest-json.yml    # Updates latest.json (& CHANGELOG.md) on release
├── android/                      # Tracked native project (arm64-v8a, R8 config)
├── assets/sounds/                # Bundled gapless .m4a audio layers
├── src/
│   ├── audio/
│   │   └── mixerEngine.ts        # Lazy-loading native & Web Audio engine
│   ├── components/
│   │   ├── AnimatedSplash.tsx    # Launch splash transition
│   │   ├── AodClockFace.tsx      # 30 OLED AOD clock faces
│   │   ├── AodSpecimens.tsx      # Mini preview specimens for AOD picker
│   │   ├── AppText.tsx           # Typography wrapper (Montserrat)
│   │   ├── BottomDockTabs.tsx    # Custom floating tab bar & Zen Mode host
│   │   ├── NebulaLogo.tsx        # Brand mark
│   │   ├── TactileFader.tsx      # Drag faders & equalizer bars
│   │   └── UpdatePromptModal.tsx # In-app update sheet & changelog viewer
│   ├── constants/
│   │   └── mixerData.tsx         # Themes, presets, AOD styles & track icons
│   ├── context/
│   │   └── MixerContext.tsx      # Global mixer, timer, insights & prefs state
│   ├── hooks/
│   │   └── useAutoChargeAod.ts   # Charge-triggered Zen Mode launcher
│   ├── screens/
│   │   ├── FocusScreen.tsx       # Rotary Pomodoro & Sleep timer studio
│   │   ├── InsightsScreen.tsx    # Streaks, 7-day charts & sleep check-ins
│   │   ├── MixerScreen.tsx       # Bento/Pillar mixer, search & custom uploads
│   │   ├── OnboardingScreen.tsx  # 5-step guided setup
│   │   ├── ScenesScreen.tsx      # Built-in & custom scenes library
│   │   └── SettingsScreen.tsx    # Themes, playback, backups, AOD & Supporter
│   └── utils/
│       ├── haptics.ts            # Global haptic feedback wrapper
│       ├── notifications.ts      # Pomodoro & silent sleep timer channels
│       └── updateChecker.ts      # Static latest.json fetcher & semver compare
├── App.tsx                       # Root navigator, fonts & splash bootstrap
├── app.json                      # Expo config (com.nebula.soundscape)
├── eas.json                      # EAS Build profiles (development/preview/production)
├── CHANGELOG.md                  # Release history
└── latest.json                   # Static CDN update manifest read by the app
```

---

## Local Development

### Prerequisites
- Node.js (LTS)
- `pnpm`
- EAS CLI (`npm install -g eas-cli`) for cloud native builds

### Setup & Run

```bash
git clone [https://github.com/Brianali-codes/Nebula.git](https://github.com/Brianali-codes/Nebula.git)
cd Nebula
pnpm install
```

```bash
# Type-check
pnpm exec tsc --noEmit

# Start Metro for your dev-client APK
pnpm expo start --dev-client

# Start Web preview
pnpm expo start --web
```

### Building the Android Release APK (`arm64-v8a`)

Because `android/` is tracked directly in this repo so EAS uses the local `arm64-v8a` and R8 shrinking configuration (`android/gradle.properties` and `android/app/build.gradle`), make sure `/android` stays commented out in `.gitignore` before running:

```bash
eas build --platform android --profile preview
```

---

## Automated Release Manifest (`latest.json`)

When a GitHub Release is published or edited, `.github/workflows/update-latest-json.yml` automatically:

1. Reads the release tag, publication date, release notes, and attached `.apk` download URL.
2. Updates `latest.json` on `master` (serving `https://raw.githubusercontent.com/Brianali-codes/Nebula/master/latest.json` with no API rate limit).
3. Sets `forceUpdate: true` if `[force]` appears anywhere in the release notes.

> **Release tip:** Attach the `.apk` before clicking **Publish release** and use plain bullet points in the release notes so they render cleanly inside Nebula's update modal.

---

## Support the Developer

Every core feature in Nebula stays free and offline. If you find it helpful, you can leave a voluntary tip on [Ko-fi](https://ko-fi.com/brianalicodes) to receive a Supporter Code that unlocks:

- **11 exclusive dark themes**
- **34-track ASMR sound pack**
- **15 Supporter Pro OLED AOD clock faces**

---

## License & Audio Credits

- Sound effects are sourced from royalty-free / CC0 libraries (including [Freesound](https://freesound.org)).
- **License:** *Add your preferred license here (e.g. MIT or All Rights Reserved) and include a `LICENSE` file in the repository root.*
