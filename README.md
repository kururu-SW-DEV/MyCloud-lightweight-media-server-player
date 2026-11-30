# MyCloud Media Player (초경량 NAS 웹 미디어 플레이어)

WD My Cloud Gen 1 (ARMv7 650MHz, 226MB RAM, 5400RPM HDD) 전용으로 설계된 **초경량 Zero-Disk 무손실 미디어 플레이어**입니다.

---

## 디렉터리 및 파일 구조

```
├── webplayer/                  # [웹서버 배포 소스 전용 폴더]
│   ├── index.html              # 웹플레이어 메인 HTML UI (미니멀 시네마 트랜스포트 바 & 3탭 설정)
│   ├── style.css               # 시네마 다크 글래스 UI, 반응형 그리드 & 모바일 최적화 스타일
│   ├── js/                     # 프론트엔드 6개 기능별 모듈 (순차 로드, 빌드 단계 없음)
│   │   ├── core.js             # 상태·모달 레이아웃·재생목록·다음 화 필·전체화면·폴더/점진 렌더링
│   │   ├── player.js           # 플레이어 열기·HLS v7 리먹싱·내장/외부 자막 트랙 로더
│   │   ├── subtitles.js        # SRT / ASS / SAMI 파서 및 인코딩 자동 디코더
│   │   ├── controls.js         # 자막 스타일·글자/배경색·단축키·검색·히스토리 뒤로가기·볼륨·배속
│   │   ├── ass-settings.js     # JASSUB(libass WASM) 렌더러 및 3탭 설정 모달(온디맨드 폰트)
│   │   └── enhancements.js     # 모션 UI·NAS 기기 간 이어보기 동기화·취침 타이머·화면 비율·PWA
│   ├── api.php                 # 백엔드 PHP API (디렉터리 ETag 304, HLS v7, 폰트 인덱싱, 시청 기록 동기화)
│   ├── fmp4_muxer.php          # 순수 PHP Zero-Copy fMP4(CMAF) HLS v7 실시간 리먹서
│   ├── stream_sub.py           # 고속 MKV 자막/오디오 온디맨드 프로브 & Cues Direct Seek 추출기
│   ├── hls.light.min.js        # Firefox 등 MSE 브라우저용 경량 HLS.js
│   ├── jassub/                 # libass WebAssembly(JASSUB 1.7.17) + 내장 한글 폴백 폰트
│   ├── icons/                  # PWA 앱 아이콘 (192x192, 512x512, apple-touch-icon)
│   ├── manifest.webmanifest    # PWA 웹 앱 매니페스트
│   └── sw.js                   # 미디어 스트림/Range 우회 경량 패스스루 Service Worker
├── install_mycloud.bat         # Windows 더블클릭 원클릭 설치/업데이트 래퍼
├── install_mycloud.py          # 크로스플랫폼 원클릭 NAS 설치/업데이트 스크립트 (Apache 자동 설정)
├── ssh_client.py               # NAS SSH 자동 접속 클라이언트
├── requirements.txt            # 파이썬 의존성 패키지 (paramiko==3.5.1 고정 - 아래 참고)
├── DEVELOPMENT_LOG.md          # Phase 1~33 상세 개발 및 보안 감사 로그
└── PROJECT_DEVELOPMENT_HISTORY.md  # 프로젝트 전체 진화 요약서
```

> [주의] **WD My Cloud Gen 1의 SSH(OpenSSH 6.0p1, Debian 7) 호환성**: `paramiko` 5.x 이상은 구형 `ssh-rsa`/`ssh-dss` 호스트 키를 지원하지 않으므로 `requirements.txt`에 `paramiko==3.5.1`로 고정되어 있습니다.

---

## 설치 방법 (원클릭 자동 설치)

### 1. Windows에서 가장 간편하게 설치하기
1. 저장소를 내려받거나 클론합니다.
2. 탐색기에서 **`install_mycloud.bat`**를 **더블클릭**합니다.
3. 안내에 따라 **My Cloud IP**, **SSH 비밀번호**, **외부 접속 비밀번호(Basic Auth) 사용 여부**를 입력합니다.
4. `webplayer/` 전체 파일 업로드, 권한 설정, `/etc/apache2/conf.d/webplayer.conf` 생성, PHP/Python/Apache 문법 검증, Apache 재시작, 접속 확인까지 자동으로 완료됩니다.

### 2. macOS / Linux 또는 CLI로 설치하기
```bash
pip install -r requirements.txt

# 대화형 설치
python install_mycloud.py

# 옵션 지정 설치 (내부망 전용)
python install_mycloud.py --host 192.168.0.7 --user root --password <비밀번호> --no-auth

# 기존 Apache 설정 유지하고 파일만 업데이트
python install_mycloud.py --host 192.168.0.7 --user root --password <비밀번호> --files-only
```

### 3. 접속 확인
브라우저에서 `http://<NAS_IP>/player/` 로 접속합니다.

---

## 주요 기능 및 기술적 특징

1. **Strict Zero-Disk & 순수 PHP HLS v7(fMP4) 리먹싱**: HDD에 임시 영상/자막 캐시를 남기지 않으며, iPhone Safari·Firefox에서도 MKV를 실시간 무손실 재생합니다.
2. **JASSUB (libass WebAssembly) 고급 ASS 자막 + 온디맨드 NAS 폰트**: ASS 원본 위치·색상·외곽선·특수효과를 그대로 렌더링하며, NAS 폰트 폴더(`Public/폰트` 등)에서 자막이 실제 요구하는 폰트만 필요 시 내려받습니다.
3. **NAS 기반 기기 간 이어보기 동기화 (`watch_progress.json`)**: PC·아이폰·안드로이드 간 시청 위치·시청 완료·삭제 상태가 실시간 동기화되며, 홈 화면에 프레임리스 시네마 글래스 이어보기 칩 스트립을 제공합니다.
4. **미니멀 시네마 UI & 3탭 설정 모달**:
   - 상단 헤더(`[제목]` + `[최소화]` `[전체화면]` `[설정]` `[×]`)와 하단 대칭 트랜스포트 바(`[1.0x]` `[이전|재생·일시정지|다음]` `[설정]`)
   - 스프링 슬라이딩 3탭 설정(`자막 · 오디오` | `재생 도구` | `ASS · 폰트`): 자막 선택/싱크/글자색·배경색 커스텀, 다중 오디오 트랙, HLS 수동 전환, 화면 비율 전환(`Z`), 취침 타이머(`15/30/60분/이번 화 끝`), 코덱 정보, 시청 기록 전체 초기화
   - 1줄 슬림 `다음 화` 5초 자동재생 필, 모바일 좌/우 더블탭 `±10초` 탐색, 모바일 스와이프 백 히스토리 연동, 볼륨·배속 유지
5. **경량화 및 성능 최적화**: Apache `gzip` + 7일 정적 캐시, 목록 API `ETag` + `304 Not Modified`, 대량 목록 80개 단위 `IntersectionObserver` 점진 렌더링, PWA 홈 화면 설치 지원.

> [보안] **외부 접속 보호**: `install_mycloud.py`가 생성하는 `/etc/apache2/conf.d/webplayer.conf`는 LAN(`/24`)에서는 비밀번호 없이 통과하고 외부 IP에는 Basic 인증(`.htpasswd-webplayer`)을 요구하며, NAS 관리자 화면(`/var/www/htdocs`)은 외부 접근을 403으로 차단합니다.
