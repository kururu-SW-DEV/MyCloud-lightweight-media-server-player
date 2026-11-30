<div align="center">

# MyCloud Media Player

**초저사양 NAS를 위한 Zero-Disk 무손실 웹 미디어 플레이어**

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

[빠른 설치](#빠른-설치) · [아키텍처](#아키텍처) · [주요 기능](#주요-기능) · [브라우저 호환성](#브라우저-호환성) · [단축키](#단축키) · [개발 문서](#개발-문서)

<br/>

**한국어** · [English](README.en.md)

</div>

---

## 왜 만들었는가

Plex, Jellyfin, Emby 같은 대형 미디어 서버는 650MHz ARMv7 CPU와 226MB RAM 환경의 구형 NAS에서 설치조차 어렵거나 메모리 부족으로 버티지 못합니다. **MyCloud Media Player**는 NAS 기본 내장 Apache + PHP + Python만으로 동작하며, **추가 패키지 설치 0개 · HDD 캐시 쓰기 0바이트**로 쾌적한 개인용 스트리밍 환경을 제공합니다.

| 항목 | 사양 및 실측 결과 |
| :--- | :--- |
| **대상 하드웨어** | WD My Cloud Gen 1 (ARMv7 650MHz, 226MB RAM, 5400RPM HDD, Debian 7) |
| **NAS 추가 의존성** | 없음 (기본 내장 Apache 2, PHP 5.6, Python 2/3만 사용) |
| **HDD 임시 캐시 쓰기** | **0 바이트** (Zero-Disk 스트리밍 및 RAM 임시 자막 처리) |
| **MKV 자막 조회 · 탐색** | **10 ms 미만** (`stream_sub.py` Matroska `Cues` Direct Seek) |
| **iOS · Firefox MKV 재생** | 순수 PHP Zero-Copy **HLS v7 fMP4 (CMAF)** 실시간 리먹서 (`fmp4_muxer.php`) |
| **프론트엔드 전송 용량** | 약 **45 KB** gzipped (`style.css` + 6개 모듈형 Vanilla JS, 번들러 없음) |
| **폴더 재진입 · 대량 목록** | `ETag` + `304 Not Modified` 캐시 및 80개 단위 `IntersectionObserver` 점진 렌더링 |

---

## 아키텍처

```mermaid
flowchart LR
    subgraph Client ["브라우저 (PC / iPhone / Android / PWA)"]
        UI["시네마 글래스 UI<br/>Vanilla JS 6개 모듈"]
        JASSUB["JASSUB (libass WASM)<br/>온디맨드 폰트 로더"]
        HLS["네이티브 HLS / hls.light.min.js"]
    end

    subgraph NAS ["WD My Cloud Gen 1 (Apache 2 + PHP 5.6)"]
        API["api.php<br/>ETag 304 · 이어보기 동기화 · 폰트 인덱스"]
        FMP4["fmp4_muxer.php<br/>Zero-Copy HLS v7 fMP4 리먹서"]
        SUB["stream_sub.py<br/>Matroska Cues Direct Seek"]
        MEDIA["/media (Apache 정적 스트리밍)<br/>HTTP 206 Range 전송"]
    end

    UI -->|"폴더 목록 / 이어보기 / 폰트 목록"| API
    UI -->|"MP4 / MKV 직접 재생"| MEDIA
    HLS -->|"HLS v7 Master / init.mp4 / .m4s"| FMP4
    API -->|"내장 자막 · 다중 오디오 프로브"| SUB
    JASSUB -->|"필요한 .ttf/.otf만 온디맨드 로드"| MEDIA
```

---

## 주요 기능

### 재생 및 스트리밍
- **순수 PHP Zero-Copy HLS v7 (fMP4 / CMAF)**: 비디오 재인코딩 없이 H.264/HEVC + AAC/MP3 MKV를 실시간 리먹싱하여 iPhone Safari(Apple CoreMedia 규격 충족)와 Firefox(MSE)에서 무손실 재생합니다.
- **다중 오디오 트랙 전환**: MKV 내장 오디오 트랙을 자동 감지해 재생 중 원하는 음성 트랙으로 즉시 전환합니다.
- **미니멀 시네마 트랜스포트 바**: 상단 헤더(`제목`, `최소화`, `전체화면`, `닫기`)와 하단 대칭 1줄 트랜스포트 바(`배속`, `이전 | 재생·일시정지 | 다음`, `설정`)로 영상 몰입감을 극대화했습니다.
- **다음 화 5초 자동재생 필**: 영상 종료 시 하단 진행 바가 줄어드는 1줄 슬림 플로팅 글래스 필로 즉시 재생하거나 간편하게 취소할 수 있습니다.
- **취침 타이머 및 화면 비율 전환**: `15분 / 30분 / 60분 / 이번 화 끝` 취침 타이머와 `원본 비율 ↔ 꽉 채우기`(`Z`) 전환을 지원합니다.

### 자막 및 폰트
- **libass WebAssembly (`JASSUB 1.7.17`)**: `.ass` / `.ssa` 자막의 원본 위치·색상·외곽선·특수효과·겹침 방지를 데스크톱과 iOS 웹 전체화면 모두에서 정확히 렌더링합니다.
- **온디맨드 NAS 폰트 로딩**: 사용자가 지정한 NAS 폴더의 `.ttf` / `.otf` / `.woff2` 폰트를 인덱싱하고, 현재 자막 스크립트가 실제로 요구하는 폰트만 필요 시 내려받습니다.
- **범용 자막 포맷 & 인코딩 자동 감지**: MKV 내장 자막 및 외부 `.srt`, `.smi`, `.ass`, `.ssa`, `.vtt` 파일의 UTF-8 / UTF-16 / EUC-KR(CP949) 인코딩을 자동으로 판별합니다.
- **자막 스타일 커스터마이징**: 실시간 싱크 조절(`±0.5s`), 크기 조절(`A-` / `A+`), 배경 ON/OFF, 글자색·배경색 프리셋 및 직접 색상 선택(컬러 피커)을 창모드와 전체화면에 동시 반영합니다.

### 크로스 디바이스 UX 및 모바일 최적화
- **NAS 기기 간 이어보기 실시간 동기화**: `flock` 원자적 쓰기로 보호되는 `watch_progress.json`(최대 300건 LRU)을 통해 PC·아이폰·안드로이드 간 시청 위치, 시청 완료 배지, 삭제 및 전체 초기화를 동기화합니다.
- **프레임리스 이어보기 칩 스트립**: 홈 화면 상단에 가로 스크롤 글래스 칩 형태로 최근 시청 목록을 깔끔하게 표시합니다.
- **네이티브 앱 수준의 뒤로가기 연동**: `History API`(`popstate`) 연동으로 모바일 스와이프 백 시 설정 닫기 → 전체화면 해제 → 플레이어 닫기 → 상위 폴더 이동 순으로 자연스럽게 동작합니다.
- **PWA 및 터치 제스처**: 홈 화면 앱 설치(`sw.js`는 `/media/`, `Range`, `api.php` 완전 우회), 모바일 당겨서 새로고침, 좌/우 더블탭 `±10초` 탐색을 지원합니다.

---

## 브라우저 호환성

| 기능 | PC Chrome / Edge | PC Firefox | iPhone / iPad Safari | Android Chrome |
| :--- | :---: | :---: | :---: | :---: |
| MP4 / WebM 직접 스트리밍 | 네이티브 | 네이티브 | 네이티브 | 네이티브 |
| MKV 재생 | 네이티브 + HLS | 자동 HLS v7 | 자동 HLS v7 | 네이티브 + HLS |
| ASS 고급 렌더링 (`libass WASM`) | 전체화면 포함 지원 | 전체화면 포함 지원 | 웹 전체화면 지원 | 전체화면 포함 지원 |
| 외부 `.srt` / `.smi` / `.vtt` | 지원 | 지원 | 지원 | 지원 |
| 기기 간 이어보기 동기화 | 지원 | 지원 | 지원 | 지원 |
| 모바일 스와이프 백 · 더블탭 탐색 | — | — | 지원 | 지원 |

---

## 빠른 설치

### 방법 1: Windows 원클릭 설치 (추천)
1. 이 저장소를 다운로드하거나 클론합니다.
2. Windows 탐색기에서 **`install_mycloud.bat`**를 **더블클릭**합니다.
3. 안내에 따라 **My Cloud IP**, **SSH 비밀번호**, **외부 접속용 비밀번호(Basic Auth) 사용 여부**만 입력합니다.

`install_mycloud.bat`이 Python 3 탐색, `paramiko` 자동 설치, `webplayer/` 전체 업로드, `/etc/apache2/conf.d/webplayer.conf` 생성, PHP/Python/Apache 문법 검사, Apache 재시작, 접속 확인까지 자동으로 처리합니다.

### 방법 2: CLI 설치 (macOS / Linux / Windows)
```bash
git clone https://github.com/kururu-SW-DEV/MyCloud-lightweight-media-server-player.git
cd MyCloud-lightweight-media-server-player
pip install -r requirements.txt

# 대화형 설치
python install_mycloud.py

# 내부망 전용 설치 (로그인 없이 바로 접속)
python install_mycloud.py --host 192.168.0.7 --user root --password <SSH_비밀번호> --no-auth

# 기존 Apache 설정과 시청 기록을 유지하고 파일만 업데이트
python install_mycloud.py --host 192.168.0.7 --user root --password <SSH_비밀번호> --files-only
```

> **WD My Cloud Gen 1 SSH 호환성 안내**: 구형 OpenSSH 6.0p1(Debian 7) 호환을 위해 `requirements.txt`에 `paramiko==3.5.1`로 고정되어 있습니다. (`paramiko` 5.x 이상은 구형 `ssh-rsa` 호스트 키를 지원하지 않습니다.)

---

## 단축키

| 단축키 | 동작 | 단축키 | 동작 |
| :--- | :--- | :--- | :--- |
| <kbd>Space</kbd> | 재생 / 일시정지 | <kbd>F</kbd> | 전체화면 전환 |
| <kbd>←</kbd> / <kbd>→</kbd> | `-5초` / `+5초` 탐색 | <kbd>Z</kbd> | 화면 비율 (`원본` / `채움`) |
| <kbd>Shift</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | `-30초` / `+30초` 탐색 | <kbd>M</kbd> | 미니 플레이어 최소화 |
| <kbd>↑</kbd> / <kbd>↓</kbd> | 볼륨 `±10%` | <kbd>Shift</kbd> + <kbd>P</kbd> / <kbd>N</kbd> | 이전 / 다음 영상 |
| <kbd>&lt;</kbd> / <kbd>&gt;</kbd> | 재생 배속 (`0.75x`–`2.0x`) | <kbd>B</kbd> | 자막 배경 ON / OFF |
| <kbd>[</kbd> / <kbd>]</kbd> | 자막 싱크 `-0.5s` / `+0.5s` | <kbd>+</kbd> / <kbd>-</kbd> | 자막 크기 확대 / 축소 |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | 통합 검색창 포커스 | <kbd>Esc</kbd> | 설정 닫기 / 전체화면 해제 / 플레이어 닫기 |

---

## 프로젝트 구조 및 보안

<details>
<summary><strong>전체 디렉터리 구조 펼치기</strong></summary>

```text
├── webplayer/                     # NAS의 /shares/webplayer 경로로 배포
│   ├── index.html                 # 메인 UI (시네마 트랜스포트 바 & 3탭 설정 모달)
│   ├── style.css                  # 시네마 다크 글래스 디자인 시스템 & 반응형 스타일
│   ├── js/                        # 빌드 과정 없는 6개 모듈형 Vanilla JS
│   │   ├── core.js                # 상태, 모달 드래그/리사이즈, 재생목록, 다음 화 필, 점진 그리드
│   │   ├── player.js              # 플레이어 라이프사이클, HLS v7 리먹싱, 자막 로더
│   │   ├── subtitles.js           # SRT / ASS / SAMI 파서 및 문자셋 자동 디코더
│   │   ├── controls.js            # 자막 스타일·색상, 단축키, 검색, 뒤로가기 히스토리, 배속·볼륨
│   │   ├── ass-settings.js        # JASSUB(libass WASM) 렌더러 & 3탭 설정 모달 컨트롤러
│   │   └── enhancements.js        # 모션 UI, NAS 이어보기 동기화, 취침 타이머, 화면 비율, PWA
│   ├── api.php                    # 디렉터리 ETag 304, HLS 플레이리스트, 폰트 인덱스, 시청 기록 API
│   ├── fmp4_muxer.php             # 순수 PHP Zero-Copy fMP4(CMAF) HLS v7 리먹서
│   ├── stream_sub.py              # Matroska Cues Direct Seek 자막 · 다중 오디오 프로브
│   ├── hls.light.min.js           # 경량 MSE HLS 클라이언트 (Firefox 폴백)
│   ├── jassub/                    # libass WASM 워커 · 바이너리 및 내장 한글 폴백 폰트
│   ├── icons/                     # PWA 앱 아이콘 (192px, 512px, apple-touch-icon)
│   ├── manifest.webmanifest       # PWA 매니페스트
│   └── sw.js                      # Range/미디어 스트림 우회 패스스루 Service Worker
├── install_mycloud.bat            # Windows 더블클릭 원클릭 설치 래퍼
├── install_mycloud.py             # 크로스플랫폼 SSH/SFTP 자동 설치 · Apache 설정 스크립트
├── ssh_client.py                  # 공용 SSH 접속 헬퍼
├── requirements.txt               # Python 의존성 고정 (paramiko==3.5.1)
├── DEVELOPMENT_LOG.md             # Phase 1~31 상세 개발 및 보안 감사 로그
└── PROJECT_DEVELOPMENT_HISTORY.md # 프로젝트 아키텍처 진화 요약서
```

</details>

<details>
<summary><strong>보안 및 외부 접속 보호 구조 펼치기</strong></summary>

- **내부망 무인증 통과 + 외부 접속 Basic 인증**: 자동 생성되는 `/etc/apache2/conf.d/webplayer.conf`는 내부 `/24` LAN 대역에서는 비밀번호 없이 바로 통과하고, 포트포워딩 등 외부 접속 시 `/player`와 `/media` 모두에 HTTP Basic 인증(`.htpasswd-webplayer`)을 요구합니다.
- **NAS 관리자 대시보드 외부 차단**: `/var/www/htdocs`(WD My Cloud 기본 관리자 페이지)는 LAN 외 IP에서 `403 Forbidden`으로 완전 차단해 포트포워딩 시 관리자 화면이 노출되지 않도록 보호합니다.
- **백엔드 입력 검증**: 모든 PHP API 엔드포인트에서 `realpath()` 기반 기준 디렉터리 격리, 심볼릭 링크 거부, 경로 탐색(`..`, 이중 인코딩) 차단 및 확장자 화이트리스트를 적용했습니다.

</details>

---

## 개발 문서

- **[DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md)** — Phase 1 ~ 31 전체 개발 기록, 버그 수정 및 E2E 검증 이력
- **[PROJECT_DEVELOPMENT_HISTORY.md](PROJECT_DEVELOPMENT_HISTORY.md)** — 아키텍처 진화 과정 및 32비트 ARM PHP 5.6 / Apple CoreMedia HLS v7 구현 노하우

---

<div align="center">
<sub>MIT License · Built for WD My Cloud Gen 1</sub>
</div>
