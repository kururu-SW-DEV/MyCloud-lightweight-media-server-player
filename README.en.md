<div align="center">

# MyCloud Media Player

**Zero-Disk, Lossless Web Media Player engineered for ultra-low-spec NAS devices**

WD My Cloud Gen 1 (ARMv7 650MHz · 226MB RAM · 5400RPM HDD)에서 별도의 미디어 서버나 패키지 설치 없이<br/>
PC · iPhone · Android 브라우저만으로 MKV/MP4 스트리밍과 고급 ASS 자막을 네이티브 수준으로 재생합니다.

<br/>

![Target](https://img.shields.io/badge/Target-WD%20My%20Cloud%20Gen%201-0f172a?style=flat-square&logo=linux&logoColor=38bdf8)
![Backend](https://img.shields.io/badge/Backend-PHP%205.6%2B%20%2F%20Python-0f172a?style=flat-square&logo=php&logoColor=7dd3fc)
![Frontend](https://img.shields.io/badge/Frontend-Vanilla%20JS%20(6%20Modules)-0f172a?style=flat-square&logo=javascript&logoColor=38bdf8)
![Streaming](https://img.shields.io/badge/Streaming-Pure%20PHP%20HLS%20v7%20(fMP4)-0f172a?style=flat-square)
![Subtitles](https://img.shields.io/badge/Subtitles-libass%20WASM%20(JASSUB)-0f172a?style=flat-square)
![Zero Disk](https://img.shields.io/badge/HDD%20Cache-0%20Bytes%20(Zero--Disk)-0f172a?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-0f172a?style=flat-square)

[Quick Start](#quick-start) · [Architecture](#architecture) · [Features](#key-features) · [Compatibility](#browser-compatibility) · [Shortcuts](#keyboard-shortcuts) · [Docs](#documentation)

<br/>

[한국어](README.md) · **English**

</div>

---

## Why This Exists

Plex, Jellyfin, and Emby cannot run reliably on a 650MHz single/dual-core ARMv7 NAS with 226MB RAM. **MyCloud Media Player** runs directly on the stock Apache + PHP + Python stack with **zero external packages** and **zero disk transcoding cache**.

| Metric | Specification / Measured Result |
| :--- | :--- |
| **Target Hardware** | WD My Cloud Gen 1 (ARMv7 650MHz, 226MB RAM, 5400RPM HDD, Debian 7) |
| **External Dependencies** | None on NAS (uses stock Apache 2, PHP 5.6, Python 2/3) |
| **HDD Cache Writes** | **0 bytes** (Zero-Disk streaming & in-RAM subtitle staging) |
| **MKV Subtitle Probe & Seek** | **< 10 ms** via Matroska `Cues` Direct Seek (`stream_sub.py`) |
| **iOS / Firefox MKV Playback** | Pure-PHP Zero-Copy **HLS v7 fMP4 (CMAF)** remuxer (`fmp4_muxer.php`) |
| **Frontend Payload** | ~45 KB gzipped (`style.css` + 6 modular vanilla JS files, no bundler) |
| **Directory Re-entry** | `ETag` + `304 Not Modified` + 80-item progressive `IntersectionObserver` grid |

---

## Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser (PC / iPhone / Android / PWA)"]
        UI["Cinema Glass UI<br/>6 Vanilla JS Modules"]
        JASSUB["JASSUB (libass WASM)<br/>On-Demand Font Loader"]
        HLS["Native HLS / hls.light.min.js"]
    end

    subgraph NAS ["WD My Cloud Gen 1 (Apache 2 + PHP 5.6)"]
        API["api.php<br/>ETag 304 · Progress Sync · Font Index"]
        FMP4["fmp4_muxer.php<br/>Zero-Copy HLS v7 fMP4 Remuxer"]
        SUB["stream_sub.py<br/>Matroska Cues Direct Seek"]
        MEDIA["/media (Apache Static)<br/>HTTP 206 Range Streaming"]
    end

    UI -->|"Directory / Progress / Fonts"| API
    UI -->|"Direct MP4 / MKV"| MEDIA
    HLS -->|"HLS v7 Master / init.mp4 / .m4s"| FMP4
    API -->|"Subtitles & Multi-Audio Probe"| SUB
    JASSUB -->|"Requested .ttf/.otf only"| MEDIA
```

---

## Key Features

### Playback & Streaming
- **Pure-PHP Zero-Copy HLS v7 (fMP4 / CMAF)**: Remuxes H.264/HEVC + AAC/MP3 MKV streams on the fly with zero video re-encoding, passing Apple CoreMedia strict validation on iPhone Safari and MSE playback on Firefox.
- **Multi-Audio Track Switching**: Probes embedded MKV audio tracks and switches tracks live without leaving the player.
- **Minimal Cinema Transport Bar**: Clean header (`Title`, `Minimize`, `Fullscreen`, `Close`) paired with a symmetrical single-row transport bar (`Speed`, `Prev | Play/Pause | Next`, `Settings`).
- **Up-Next Autoplay Pill**: 5-second floating glass pill with a draining progress hairline (one click to play immediately or cancel).
- **Sleep Timer & Aspect Fill**: Cycle `15m / 30m / 60m / End of Episode` sleep modes and toggle `Contain / Cover` aspect fill (`Z`).

### Subtitles & Fonts
- **libass WebAssembly (`JASSUB 1.7.17`)**: Renders `.ass` / `.ssa` scripts with original positioning, styling, karaoke, and collision avoidance on both Desktop and iOS web fullscreen.
- **On-Demand NAS Font Loading**: Indexes `.ttf` / `.otf` / `.woff2` fonts from user-selected NAS folders and downloads only the exact fonts referenced by the active subtitle script.
- **Universal Subtitle Support**: Supports embedded MKV subtitles and external `.srt`, `.smi`, `.ass`, `.ssa`, `.vtt` with automatic UTF-8 / UTF-16 / EUC-KR(CP949) detection.
- **Custom Subtitle Styling**: Real-time sync offset (`±0.5s`), scale (`A-` / `A+`), background toggle, and text/background color presets + custom color pickers synced across windowed and fullscreen modes.

### Cross-Device UX & Mobile Polish
- **NAS Cross-Device Watch Progress Sync**: Atomic `flock`-protected `watch_progress.json` (300-entry LRU) synchronizes playback position, completion badges, and deletions across PC, iPhone, and Android.
- **Frameless Continue Watching Chips**: Sleek horizontal glass chip strip on the home screen with one-tap resume and dismiss.
- **Native-Like Navigation**: `History API` (`popstate`) integration lets mobile swipe-back close modals, exit fullscreen, close the player, and step up directories naturally.
- **PWA & Touch Gestures**: Installable Progressive Web App (`sw.js` bypasses `/media/`, `Range`, and `api.php`), mobile pull-to-refresh, and left/right double-tap `±10s` seek.

---

## Browser Compatibility

| Feature | Desktop Chrome / Edge | Desktop Firefox | iPhone / iPad Safari | Android Chrome |
| :--- | :---: | :---: | :---: | :---: |
| Direct MP4 / WebM Streaming | Native | Native | Native | Native |
| MKV Playback | Native + HLS | Auto HLS v7 | Auto HLS v7 | Native + HLS |
| ASS Rendering (`libass WASM`) | Full + Fullscreen | Full + Fullscreen | Full + Web FS | Full + Fullscreen |
| External `.srt` / `.smi` / `.vtt` | Full | Full | Full | Full |
| Cross-Device Progress Sync | Full | Full | Full | Full |
| Mobile Swipe-Back & Double-Tap | — | — | Full | Full |

---

## Quick Start

### Option 1: Windows One-Click Installer (Recommended)
1. Clone or download this repository.
2. Double-click **`install_mycloud.bat`** in Windows Explorer.
3. Enter your **My Cloud IP**, **SSH password**, and whether to enable external Basic Auth.

`install_mycloud.bat` automatically locates Python 3, installs `paramiko` if missing, uploads the entire `webplayer/` directory, configures `/etc/apache2/conf.d/webplayer.conf`, validates PHP/Python/Apache syntax, restarts Apache, and verifies `http://<NAS_IP>/player/`.

### Option 2: CLI Installer (macOS / Linux / Windows)
```bash
git clone https://github.com/kururu-SW-DEV/MyCloud-lightweight-media-server-player.git
cd MyCloud-lightweight-media-server-player
pip install -r requirements.txt

# Interactive setup
python install_mycloud.py

# Open LAN install (no Basic Auth)
python install_mycloud.py --host 192.168.0.7 --user root --password <SSH_PASSWORD> --no-auth

# Update webplayer files only (keep existing Apache config & watch history)
python install_mycloud.py --host 192.168.0.7 --user root --password <SSH_PASSWORD> --files-only
```

> **Note on OpenSSH 6.0p1 (WD My Cloud Gen 1)**: `requirements.txt` pins `paramiko==3.5.1` because `paramiko >= 4/5` dropped legacy `ssh-rsa` host key support used by Debian 7.

---

## Keyboard Shortcuts

| Shortcut | Action | Shortcut | Action |
| :--- | :--- | :--- | :--- |
| <kbd>Space</kbd> | Play / Pause | <kbd>F</kbd> | Toggle Fullscreen |
| <kbd>←</kbd> / <kbd>→</kbd> | Seek `-5s` / `+5s` | <kbd>Z</kbd> | Aspect Ratio (`Contain` / `Cover`) |
| <kbd>Shift</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | Seek `-30s` / `+30s` | <kbd>M</kbd> | Minimize Floating Player |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Volume `±10%` | <kbd>Shift</kbd> + <kbd>P</kbd> / <kbd>N</kbd> | Previous / Next Video |
| <kbd>&lt;</kbd> / <kbd>&gt;</kbd> | Playback Speed (`0.75x`–`2.0x`) | <kbd>B</kbd> | Toggle Subtitle Background |
| <kbd>[</kbd> / <kbd>]</kbd> | Subtitle Sync `-0.5s` / `+0.5s` | <kbd>+</kbd> / <kbd>-</kbd> | Subtitle Size Up / Down |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Focus Unified Search | <kbd>Esc</kbd> | Close Settings / Exit FS / Close Player |

---

## Project Structure

<details>
<summary><strong>Click to expand full repository tree</strong></summary>

```text
├── webplayer/                     # Deployed to /shares/webplayer on NAS
│   ├── index.html                 # Main UI (cinema transport bar & 3-tab settings modal)
│   ├── style.css                  # Cinema dark glass design system & responsive layouts
│   ├── js/                        # 6 modular vanilla JS files (zero build step)
│   │   ├── core.js                # State, modal drag/resize, playlist, Up-Next, FS, chunked grid
│   │   ├── player.js              # Player lifecycle, HLS v7 remuxing, subtitle loader
│   │   ├── subtitles.js           # SRT / ASS / SAMI parsers & charset decoder
│   │   ├── controls.js            # Subtitle style/colors, hotkeys, search, history, speed, volume
│   │   ├── ass-settings.js        # JASSUB libass WASM renderer & 3-tab settings controller
│   │   └── enhancements.js        # Motion UI, NAS progress sync, sleep timer, aspect fill, PWA
│   ├── api.php                    # Directory ETag 304, HLS playlists, font index, progress sync
│   ├── fmp4_muxer.php             # Pure-PHP Zero-Copy fMP4 (CMAF) HLS v7 muxer
│   ├── stream_sub.py              # Matroska Cues Direct Seek subtitle & audio prober
│   ├── hls.light.min.js           # Lightweight MSE HLS client (Firefox fallback)
│   ├── jassub/                    # libass WASM worker, binaries & built-in Korean fallback font
│   ├── icons/                     # PWA icons (192px, 512px, apple-touch-icon)
│   ├── manifest.webmanifest       # PWA manifest
│   └── sw.js                      # Range-safe pass-through Service Worker
├── install_mycloud.bat            # Windows double-click one-click installer
├── install_mycloud.py             # Cross-platform SSH/SFTP installer & Apache configurator
├── ssh_client.py                  # Reusable SSH client helper
├── requirements.txt               # Python dependency lock (paramiko==3.5.1)
├── DEVELOPMENT_LOG.md             # Detailed Phase 1–31 engineering & audit log
└── PROJECT_DEVELOPMENT_HISTORY.md # Architectural evolution summary
```

</details>

<details>
<summary><strong>Security & External Access Model</strong></summary>

- **LAN Bypass + External Basic Auth**: The generated `/etc/apache2/conf.d/webplayer.conf` allows passwordless access from your local `/24` subnet while enforcing HTTP Basic Auth (`.htpasswd-webplayer`) on both `/player` and `/media` for external/port-forwarded traffic.
- **NAS Dashboard Lockout**: `/var/www/htdocs` (WD My Cloud's built-in admin panel) is restricted to LAN (`403 Forbidden` externally) so forwarding the player port never exposes NAS admin controls.
- **Backend Hardening**: Strict `realpath()` base-directory containment, symlink rejection, path-traversal blocking (`..`, double-encoded sequences), and extension allowlists on all PHP endpoints.

</details>

---

## Documentation

- **[DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md)** — Complete Phase 1–31 engineering notes, bug fixes, and E2E verification history.
- **[PROJECT_DEVELOPMENT_HISTORY.md](PROJECT_DEVELOPMENT_HISTORY.md)** — High-level architectural evolution and lessons learned on 32-bit ARM PHP 5.6 & Apple CoreMedia HLS v7.

---

<div align="center">
<sub>MIT License · Built for WD My Cloud Gen 1</sub>
</div>
