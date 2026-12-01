// MyCloud Media Player - Module 1/6: Core State, Modal Layout, Playlist, Fullscreen & Directory Grid
// Clean Modern Monochrome SVG Icons (Zero Emoji / Zero AI-Slop)
const PLAYER_SVG = {
    folder: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`,
    folderParent: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 14 12 11 9 14"></polyline><line x1="12" y1="11" x2="12" y2="21"></line><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`,
    folderSmall: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-1.5px; margin-right:3px;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`,
    home: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="crumb-icon"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`,
    video: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="crumb-icon"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polygon points="10 9 15 12 10 15 10 9" fill="currentColor"></polygon></svg>`,
    play: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`,
    minimize: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="20" y2="12"></line></svg>`,
    restore: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`,
    fullscreen: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>`,
    exitFullscreen: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"></path></svg>`,
    subBgOn: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>`,
    subBgOff: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>`
};

// Safe LocalStorage helpers for private browsing & iframe security
function safeGetItem(key, fallback = null) {
    try {
        const val = localStorage.getItem(key);
        return val !== null ? val : fallback;
    } catch (e) {
        return fallback;
    }
}

function safeSetItem(key, val) {
    try {
        localStorage.setItem(key, String(val));
    } catch (e) {}
}

function safeRemoveItem(key) {
    try {
        localStorage.removeItem(key);
    } catch (e) {}
}

// MyCloud Web Media Player Client App

let currentMode = 'folder'; // 'folder' or 'all'
let currentSort = safeGetItem('mycloud_sort_mode', 'name_asc');
let currentLayout = safeGetItem('mycloud_layout_v2', 'list'); // 'list' or 'grid' (default: list)
let currentDir = '';
let currentParentDir = null;
let currentDirs = [];
let currentVideos = [];
let activeVideo = null;

let parsedSubtitles = []; // array of { start: seconds, end: seconds, text: string, isTop: boolean }
let subtitleOffset = 0; // in seconds
let subScale = parseFloat(safeGetItem('mycloud_sub_scale', '1.0')) || 1.0;
let subBgEnabled = safeGetItem('mycloud_sub_bg', 'true') !== 'false';
let currentAvailableTracks = [];
let userManuallySelectedSubtitle = false;
let currentCueIndex = -1;

// DOM Elements
const videoGrid = document.getElementById('video-grid');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const refreshBtn = document.getElementById('refresh-btn');
const statsBadge = document.getElementById('stats-badge');
const breadcrumbsContainer = document.getElementById('breadcrumbs');
const modeFolderBtn = document.getElementById('mode-folder-btn');
const modeAllBtn = document.getElementById('mode-all-btn');
const layoutGridBtn = document.getElementById('layout-grid-btn');
const layoutListBtn = document.getElementById('layout-list-btn');
const metaHideBtn = document.getElementById('meta-hide-btn');
const metaShowBtn = document.getElementById('meta-show-btn');
const sortSelect = document.getElementById('sort-select');

const playerModal = document.getElementById('player-modal');
const closePlayerBtn = document.getElementById('close-player-btn');
const playerTitle = document.getElementById('player-title');
const videoWrapper = document.getElementById('video-wrapper');
const videoPlayer = document.getElementById('video-player');
const subtitleBox = document.getElementById('subtitle-box');
const subSelect = document.getElementById('sub-select');
const customSubBtn = document.getElementById('custom-sub-btn');
const customSubInput = document.getElementById('custom-sub-input');
const fullscreenBtn = document.getElementById('fullscreen-btn');
const minimizeBtn = document.getElementById('minimize-btn');

const syncDisplay = document.getElementById('sync-display');
const syncResetBtn = document.getElementById('sync-reset');
const subBgToggleBtn = document.getElementById('sub-bg-toggle');
const fontDecreaseBtn = document.getElementById('font-decrease');
const fontIncreaseBtn = document.getElementById('font-increase');

const modalDialog = document.querySelector('.modal-dialog');
const modalHeader = document.querySelector('.modal-header');
const playerTitleText = document.getElementById('player-title-text');
const resizeHandle = document.getElementById('modal-resize-handle');
const prevVideoBtn = document.getElementById('prev-video-btn');
const nextVideoBtn = document.getElementById('next-video-btn');
const toastEl = document.getElementById('toast'); // OPT-5: cache once

let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let initialDialogLeft = 0;
let initialDialogTop = 0;
let hasCustomPosition = false;

let isMinimized = false;
let preMinimizeGeometry = null; // { left, top, width, height } to restore to

function getModalViewportMargin() {
    return window.innerWidth <= 640 ? 6 : 10;
}

function centerModalDialog() {
    if (!modalDialog) return;
    modalDialog.style.margin = '0';
    const margin = getModalViewportMargin();
    const dialogWidth = modalDialog.offsetWidth || Math.min(window.innerWidth - margin * 2, 1050);
    const dialogHeight = modalDialog.offsetHeight || Math.min(window.innerHeight - margin * 2, 620);
    const maxLeft = Math.max(margin, window.innerWidth - dialogWidth - margin);
    const maxTop = Math.max(margin, window.innerHeight - dialogHeight - margin);
    const left = Math.max(margin, Math.min(maxLeft, Math.round((window.innerWidth - dialogWidth) / 2)));
    const top = Math.max(margin, Math.min(maxTop, Math.round((window.innerHeight - dialogHeight) / 2)));
    
    modalDialog.style.left = `${left}px`;
    modalDialog.style.top = `${top}px`;
    hasCustomPosition = false;
}

if (videoPlayer) {
    videoPlayer.addEventListener('loadedmetadata', () => {
        if (!hasCustomPosition) {
            centerModalDialog();
        }
    });
}

// Setup Draggable Modal Window via Pointer Events
if (modalHeader && modalDialog) {
    modalHeader.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a, input, select')) return;
        
        isDragging = true;
        try { modalHeader.setPointerCapture(e.pointerId); } catch (err) {}
        
        const rect = modalDialog.getBoundingClientRect();
        initialDialogLeft = rect.left;
        initialDialogTop = rect.top;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        
        modalHeader.classList.add('dragging');
        e.preventDefault();
    });
    
    modalHeader.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        
        const deltaX = e.clientX - dragStartX;
        const deltaY = e.clientY - dragStartY;
        
        let newLeft = initialDialogLeft + deltaX;
        let newTop = initialDialogTop + deltaY;
        
        const dialogWidth = modalDialog.offsetWidth;
        const dialogHeight = modalDialog.offsetHeight;
        const margin = getModalViewportMargin();
        const minLeft = margin;
        const maxLeft = Math.max(margin, window.innerWidth - dialogWidth - margin);
        const minTop = margin;
        const maxTop = Math.max(margin, window.innerHeight - dialogHeight - margin);
        
        newLeft = Math.max(minLeft, Math.min(maxLeft, newLeft));
        newTop = Math.max(minTop, Math.min(maxTop, newTop));
        
        modalDialog.style.left = `${newLeft}px`;
        modalDialog.style.top = `${newTop}px`;
        hasCustomPosition = true;
    });
    
    const endDrag = (e) => {
        if (!isDragging) return;
        isDragging = false;
        modalHeader.classList.remove('dragging');
        try { modalHeader.releasePointerCapture(e.pointerId); } catch (err) {}
    };
    
    modalHeader.addEventListener('pointerup', endDrag);
    modalHeader.addEventListener('pointercancel', endDrag);
    
    modalHeader.addEventListener('dblclick', (e) => {
        if (e.target.closest('button, a, input, select')) return;
        centerModalDialog();
    });
}

// -------------------------------------------------------------
// Floating Player Resizing Engine & Size Persistence
// -------------------------------------------------------------
let isResizing = false;
let resizeStartX = 0;
let resizeStartY = 0;
let startDialogWidth = 0;
let startDialogHeight = 0;

const savedPlayerWidth = safeGetItem('mycloud_player_width');
const savedPlayerHeight = safeGetItem('mycloud_player_height');
if (window.innerWidth > 640 && modalDialog) {
    if (savedPlayerWidth) {
        const parsedW = parseFloat(savedPlayerWidth);
        if (isFinite(parsedW) && parsedW >= 320) {
            modalDialog.style.width = `${Math.min(parsedW, window.innerWidth - 20)}px`;
        }
    }
    if (savedPlayerHeight) {
        const parsedH = parseFloat(savedPlayerHeight);
        if (isFinite(parsedH) && parsedH >= 220) {
            modalDialog.style.height = `${Math.min(parsedH, window.innerHeight - 20)}px`;
        }
    }
}

if (resizeHandle && modalDialog) {
    resizeHandle.addEventListener('pointerdown', (e) => {
        isResizing = true;
        resizeStartX = e.clientX;
        resizeStartY = e.clientY;
        const rect = modalDialog.getBoundingClientRect();
        startDialogWidth = rect.width;
        startDialogHeight = rect.height;
        resizeHandle.classList.add('resizing');
        try { resizeHandle.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
        e.stopPropagation();
    });

    resizeHandle.addEventListener('pointermove', (e) => {
        if (!isResizing) return;
        const dx = e.clientX - resizeStartX;
        const dy = e.clientY - resizeStartY;
        
        const margin = getModalViewportMargin();
        const minW = Math.min(window.innerWidth <= 640 ? 280 : 380, window.innerWidth - margin * 2);
        const maxW = window.innerWidth - margin * 2;
        const minH = Math.min(220, window.innerHeight - margin * 2);
        const maxH = window.innerHeight - margin * 2;
        
        const newW = Math.round(Math.max(minW, Math.min(maxW, startDialogWidth + dx)));
        const newH = Math.round(Math.max(minH, Math.min(maxH, startDialogHeight + dy)));
        
        modalDialog.style.width = `${newW}px`;
        modalDialog.style.height = `${newH}px`;
        // localStorage is saved in endResize (pointerup) to avoid a write on every mouse-move event
    });

    const endResize = (e) => {
        if (!isResizing) return;
        isResizing = false;
        resizeHandle.classList.remove('resizing');
        document.body.classList.remove('is-resizing');
        try { resizeHandle.releasePointerCapture(e.pointerId); } catch (err) {}
        // Persist final size once drag ends (not on every pointermove)
        const fw = modalDialog.style.width;
        const fh = modalDialog.style.height;
        if (fw) safeSetItem('mycloud_player_width', fw);
        if (fh) safeSetItem('mycloud_player_height', fh);
        if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
    };

    resizeHandle.addEventListener('pointerup', endResize);
    resizeHandle.addEventListener('pointercancel', endResize);

    // Double-click resize handle to reset to default size
    resizeHandle.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        modalDialog.style.width = '';
        modalDialog.style.height = '';
        safeRemoveItem('mycloud_player_width');
        safeRemoveItem('mycloud_player_height');
        centerModalDialog();
        if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
        showToast('창 크기가 기본값으로 초기화되었습니다.');
    });
}

// -------------------------------------------------------------
// Auto Next Video & Playlist Navigation
// -------------------------------------------------------------
function getActivePlaylist() {
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    if (query && activeVideo) {
        let searchPool = currentVideos;
        if (currentMode === 'folder' && Array.isArray(_allVideosSearchCache)) {
            const prefix = currentDir ? (currentDir + '/') : '';
            searchPool = currentDir
                ? _allVideosSearchCache.filter(v => v.folder === currentDir || (v.folder && v.folder.startsWith(prefix)))
                : _allVideosSearchCache;
        }
        const sortedPool = getSortedVideos(searchPool, currentSort) || [];
        const filtered = sortedPool.filter(v => (v._searchKey || v.name.toLowerCase()).includes(query));
        if (filtered.some(v => v.rel_path === activeVideo.rel_path)) {
            return filtered;
        }
    }
    const curSorted = getSortedVideos(currentVideos, currentSort) || [];
    if (activeVideo && !curSorted.some(v => v.rel_path === activeVideo.rel_path) && Array.isArray(_allVideosSearchCache)) {
        // Opened from Continue Watching bar on home screen: build sibling folder playlist
        const siblings = _allVideosSearchCache.filter(v => (v.folder || '') === (activeVideo.folder || ''));
        if (siblings.length > 0) {
            return getSortedVideos(siblings, currentSort) || siblings;
        }
    }
    return curSorted;
}

function playNextVideo() {
    const playlist = getActivePlaylist();
    if (!playlist || playlist.length === 0 || !activeVideo) return;
    
    const currentIndex = playlist.findIndex(v => v.rel_path === activeVideo.rel_path);
    if (currentIndex === -1) return;
    
    const nextIndex = currentIndex + 1;
    if (nextIndex < playlist.length) {
        const nextVideo = playlist[nextIndex];
        showToast(`다음 영상 자동 재생: ${nextVideo.name}`);
        openPlayer(encodeURIComponent(nextVideo.rel_path));
    } else {
        showToast('마지막 영상입니다.');
    }
}

function playPrevVideo() {
    const playlist = getActivePlaylist();
    if (!playlist || playlist.length === 0 || !activeVideo) return;
    
    const currentIndex = playlist.findIndex(v => v.rel_path === activeVideo.rel_path);
    if (currentIndex === -1) return;
    
    const prevIndex = currentIndex - 1;
    if (prevIndex >= 0) {
        const prevVideo = playlist[prevIndex];
        showToast(`이전 영상 재생: ${prevVideo.name}`);
        openPlayer(encodeURIComponent(prevVideo.rel_path));
    } else {
        showToast('첫 번째 영상입니다.');
    }
}

// Auto-play next video countdown card when current video ends!
// Mark current video completed BEFORE transitioning so watch progress is accurate.
let _upNextTimer = null;
let _upNextTargetVideo = null;

function cancelUpNextCountdown() {
    if (_upNextTimer) {
        clearInterval(_upNextTimer);
        _upNextTimer = null;
    }
    _upNextTargetVideo = null;
    const card = document.getElementById('upnext-card');
    if (card) card.style.display = 'none';
}

function startUpNextCountdown(nextVideo) {
    cancelUpNextCountdown();
    if (!nextVideo) return;
    const card = document.getElementById('upnext-card');
    const secEl = document.getElementById('upnext-sec');
    const titleEl = document.getElementById('upnext-title');
    if (!card || !secEl || !titleEl) {
        showToast(`다음 영상 자동 재생: ${nextVideo.name}`);
        openPlayer(encodeURIComponent(nextVideo.rel_path));
        return;
    }
    _upNextTargetVideo = nextVideo;
    let remaining = 5;
    titleEl.textContent = nextVideo.name;
    secEl.textContent = String(remaining);
    card.style.display = 'flex';
    const progBar = document.getElementById('upnext-progress-bar');
    if (progBar) {
        progBar.classList.remove('running');
        void progBar.offsetWidth;
        progBar.classList.add('running');
    }
    _upNextTimer = setInterval(() => {
        remaining--;
        if (remaining <= 0) {
            const target = _upNextTargetVideo;
            cancelUpNextCountdown();
            if (target && playerModal && playerModal.classList.contains('active')) {
                showToast(`다음 영상 자동 재생: ${target.name}`);
                openPlayer(encodeURIComponent(target.rel_path));
            }
        } else {
            secEl.textContent = String(remaining);
        }
    }, 1000);
}

const btnUpNextNow = document.getElementById('btn-upnext-now');
const btnUpNextCancel = document.getElementById('btn-upnext-cancel');
if (btnUpNextNow) {
    btnUpNextNow.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = _upNextTargetVideo;
        cancelUpNextCountdown();
        if (target) openPlayer(encodeURIComponent(target.rel_path));
    });
}
if (btnUpNextCancel) {
    btnUpNextCancel.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelUpNextCountdown();
    });
}
videoPlayer.addEventListener('play', () => {
    if (_upNextTimer) cancelUpNextCountdown();
});

videoPlayer.addEventListener('ended', () => {
    if (typeof markActiveVideoCompleted === 'function') {
        markActiveVideoCompleted();
    }
    if (typeof sleepTimerMode !== 'undefined' && sleepTimerMode === 'end') {
        if (typeof resetSleepTimer === 'function') resetSleepTimer(false);
        showToast('이번 화가 끝나 취침 타이머로 재생을 정지했습니다.', 3500);
        return;
    }
    const playlist = getActivePlaylist();
    if (!playlist || playlist.length === 0 || !activeVideo) return;
    const currentIndex = playlist.findIndex(v => v.rel_path === activeVideo.rel_path);
    if (currentIndex !== -1 && currentIndex + 1 < playlist.length) {
        startUpNextCountdown(playlist[currentIndex + 1]);
    } else {
        showToast('마지막 영상입니다.');
    }
});

if (prevVideoBtn) prevVideoBtn.addEventListener('click', playPrevVideo);
if (nextVideoBtn) nextVideoBtn.addEventListener('click', playNextVideo);

function isIOSDevice() {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isFullscreen() {
    return !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        (videoPlayer && videoPlayer.webkitDisplayingFullscreen)
    );
}

function enterFullscreenSafe(elem = videoPlayer) {
    // Reverted to fullscreening <video> itself (not the wrapper div). The
    // wrapper approach was tried to fix an Android status-bar white-line
    // artifact, but that turned out to be an OS/Chrome-level bug outside
    // page control - it didn't go away, while fullscreening the wrapper
    // broke the subtitle-display fullscreen check (double subtitles) and
    // left the native video controls' fullscreen/PiP buttons in a confused
    // state (they don't know about div-level fullscreen). Native
    // <video>-element fullscreen is what the platform actually supports well.
    const target = elem || videoPlayer;
    if (!target) return;
    if (target.requestFullscreen) {
        target.requestFullscreen().catch(() => {});
    } else if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
    } else if (typeof target.webkitEnterFullscreen === 'function') {
        // iPhone Safari only supports HTMLVideoElement.webkitEnterFullscreen().
        // Enable native WebVTT subtitle track BEFORE handing off to AVPlayerViewController.
        syncNativeFullscreenTracks(true);
        try {
            target.webkitEnterFullscreen();
        } catch (e) {
            showToast('영상이 로드된 후 전체화면을 눌러주세요.');
        }
    }
}

function exitFullscreenSafe() {
    if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
    } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
    } else if (videoPlayer && typeof videoPlayer.webkitExitFullscreen === 'function') {
        try { videoPlayer.webkitExitFullscreen(); } catch (e) {}
    }
}

let isIosPseudoFullscreen = false;
let pseudoFsHideTimer = null;

function revealPseudoFsExitBtn() {
    const exitBtn = document.getElementById('btn-exit-pseudo-fs');
    if (!exitBtn || !isIosPseudoFullscreen) return;
    exitBtn.classList.add('visible');
    if (pseudoFsHideTimer) clearTimeout(pseudoFsHideTimer);
    pseudoFsHideTimer = setTimeout(() => {
        if (isIosPseudoFullscreen) exitBtn.classList.remove('visible');
    }, 3000);
}

function setIosPseudoFullscreen(enable) {
    if (!playerModal) return;
    isIosPseudoFullscreen = !!enable;
    playerModal.classList.toggle('ios-pseudo-fs', isIosPseudoFullscreen);
    document.documentElement.classList.toggle('is-fullscreen', isIosPseudoFullscreen);
    const exitBtn = document.getElementById('btn-exit-pseudo-fs');
    if (pseudoFsHideTimer) {
        clearTimeout(pseudoFsHideTimer);
        pseudoFsHideTimer = null;
    }
    if (exitBtn) {
        exitBtn.style.display = isIosPseudoFullscreen ? 'inline-flex' : 'none';
        exitBtn.classList.remove('visible');
        if (isIosPseudoFullscreen) {
            requestAnimationFrame(() => revealPseudoFsExitBtn());
        }
    }
    if (fullscreenBtn) {
        fullscreenBtn.innerHTML = isIosPseudoFullscreen
            ? `${PLAYER_SVG.exitFullscreen} <span>창모드</span>`
            : `${PLAYER_SVG.fullscreen} <span>전체화면</span>`;
    }
    if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
}

const btnExitPseudoFs = document.getElementById('btn-exit-pseudo-fs');
if (btnExitPseudoFs) {
    const handleExitPseudoFs = (e) => {
        if (e.type === 'touchend') e.preventDefault();
        e.stopPropagation();
        if (!btnExitPseudoFs.classList.contains('visible')) {
            revealPseudoFsExitBtn();
            return;
        }
        setIosPseudoFullscreen(false);
    };
    btnExitPseudoFs.addEventListener('touchend', handleExitPseudoFs, { passive: false });
    btnExitPseudoFs.addEventListener('click', handleExitPseudoFs);
}
document.addEventListener('touchstart', () => {
    if (isIosPseudoFullscreen) revealPseudoFsExitBtn();
}, { capture: true, passive: true });
const btnWrapperFs = document.getElementById('btn-wrapper-fs');
let wrapperControlsHideTimer = null;
function syncWrapperFsControl() {
    const assDesktop = (typeof isJassubActive !== 'undefined' && isJassubActive && !isIOSDevice());
    if (videoPlayer) {
        if (assDesktop) {
            videoPlayer.setAttribute('controlsList', 'nofullscreen');
        } else {
            videoPlayer.removeAttribute('controlsList');
        }
    }
    if (btnWrapperFs) {
        btnWrapperFs.style.display = assDesktop ? 'inline-flex' : 'none';
        const inFs = isFullscreen();
        btnWrapperFs.innerHTML = inFs ? PLAYER_SVG.exitFullscreen : PLAYER_SVG.fullscreen;
        btnWrapperFs.title = inFs ? '전체화면 해제 (단축키: F 또는 Esc)' : 'ASS 전체화면 (단축키: F 또는 더블클릭)';
    }
}
function revealWrapperFsBtn() {
    if (!videoWrapper || !btnWrapperFs || btnWrapperFs.style.display === 'none') return;
    videoWrapper.classList.add('controls-visible');
    if (wrapperControlsHideTimer) clearTimeout(wrapperControlsHideTimer);
    wrapperControlsHideTimer = setTimeout(() => {
        videoWrapper.classList.remove('controls-visible');
    }, 2200);
}
if (btnWrapperFs) {
    btnWrapperFs.addEventListener('click', (e) => {
        e.stopPropagation();
        btnWrapperFs.blur();
        toggleFullscreen();
    });
}
if (videoWrapper) {
    videoWrapper.addEventListener('touchstart', () => {
        if (isIosPseudoFullscreen) revealPseudoFsExitBtn();
        revealWrapperFsBtn();
    }, { passive: true });
    videoWrapper.addEventListener('mousemove', () => {
        revealWrapperFsBtn();
    }, { passive: true });
    videoWrapper.addEventListener('mouseleave', () => {
        if (wrapperControlsHideTimer) {
            clearTimeout(wrapperControlsHideTimer);
            wrapperControlsHideTimer = null;
        }
        videoWrapper.classList.remove('controls-visible');
    });
    videoWrapper.addEventListener('click', () => {
        if (isIosPseudoFullscreen) revealPseudoFsExitBtn();
    });
}
window.addEventListener('orientationchange', () => {
    if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
});

// Fullscreen toggle:
// - Desktop/Android with JASSUB ASS active -> fullscreen videoWrapper so libass canvas stays visible in fullscreen.
// - iOS with JASSUB ASS active -> CSS Web Fullscreen (ios-pseudo-fs) so libass ASS canvas renders in fullscreen!
// - iOS without JASSUB -> native AVPlayerViewController fullscreen.
function toggleFullscreen() {
    if (isIosPseudoFullscreen) {
        setIosPseudoFullscreen(false);
        return;
    }
    if (isFullscreen()) {
        exitFullscreenSafe();
    } else {
        if (isMinimized) restoreFromMinimize();
        const assOn = (typeof isJassubActive !== 'undefined' && isJassubActive);
        if (assOn && isIOSDevice() && videoWrapper) {
            setIosPseudoFullscreen(true);
            return;
        }
        const useWrapperFs = (assOn && !isIOSDevice() && videoWrapper);
        enterFullscreenSafe(useWrapperFs ? videoWrapper : videoPlayer);
    }
}

// -------------------------------------------------------------
// Minimize: shrink the floating player to a small corner window while the
// video keeps playing (drag/prev/next/subtitles all keep working) - separate
// from browser fullscreen, and separate from closePlayer() which unloads
// the video entirely.
// -------------------------------------------------------------
function updateMinimizeBtnUI() {
    if (!minimizeBtn) return;
    minimizeBtn.innerHTML = isMinimized 
        ? `${PLAYER_SVG.restore} <span>복원</span>` 
        : `${PLAYER_SVG.minimize} <span>최소화</span>`;
    minimizeBtn.title = isMinimized ? '원래 크기로 복원 (단축키: M)' : '최소화 (영상은 계속 재생됨, 단축키: M)';
}

function enterMinimize() {
    if (!modalDialog || isMinimized) return;
    const rect = modalDialog.getBoundingClientRect();
    preMinimizeGeometry = {
        left: rect.left,
        top: rect.top,
        styleWidth: modalDialog.style.width,
        styleHeight: modalDialog.style.height,
        hadCustomPosition: hasCustomPosition
    };

    const margin = getModalViewportMargin();
    const mw = Math.min(340, window.innerWidth - margin * 2);

    modalDialog.classList.add('minimized');
    modalDialog.style.width = `${mw}px`;
    modalDialog.style.height = '';
    hasCustomPosition = true;
    isMinimized = true;
    updateMinimizeBtnUI();

    const mh = modalDialog.offsetHeight || Math.round(mw * 9 / 16) + 36;
    const left = Math.max(margin, window.innerWidth - mw - (window.innerWidth <= 640 ? margin : 16));
    const top = Math.max(margin, window.innerHeight - mh - (window.innerWidth <= 640 ? margin : 16));
    modalDialog.style.left = `${left}px`;
    modalDialog.style.top = `${top}px`;
    if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
}

function restoreFromMinimize() {
    if (!modalDialog || !isMinimized) return;
    modalDialog.classList.remove('minimized');
    const geom = preMinimizeGeometry;
    preMinimizeGeometry = null;
    isMinimized = false;
    updateMinimizeBtnUI();

    if (geom) {
        if (window.innerWidth <= 640) {
            modalDialog.style.width = '';
            modalDialog.style.height = '';
        } else {
            modalDialog.style.width = geom.styleWidth || '';
            modalDialog.style.height = geom.styleHeight || '';
        }
        if (geom.hadCustomPosition) {
            const margin = getModalViewportMargin();
            const dw = modalDialog.offsetWidth;
            const dh = modalDialog.offsetHeight;
            const maxLeft = Math.max(margin, window.innerWidth - dw - margin);
            const maxTop = Math.max(margin, window.innerHeight - dh - margin);
            modalDialog.style.left = `${Math.max(margin, Math.min(Math.round(geom.left), maxLeft))}px`;
            modalDialog.style.top = `${Math.max(margin, Math.min(Math.round(geom.top), maxTop))}px`;
            hasCustomPosition = true;
        } else {
            centerModalDialog();
        }
    } else {
        modalDialog.style.width = '';
        modalDialog.style.height = '';
        centerModalDialog();
    }
    if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
}

function toggleMinimize() {
    if (isFullscreen()) exitFullscreenSafe();
    if (isMinimized) restoreFromMinimize();
    else enterMinimize();
}

// -------------------------------------------------------------
// Subtitle Display Engine (Dual: High-Fidelity Overlay + Native TextTrack)
// -------------------------------------------------------------
function formatVttTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const totalMs = Math.round(sec * 1000);
    const ms = totalMs % 1000;
    const totalSec = Math.floor(totalMs / 1000);
    const s = totalSec % 60;
    const totalMin = Math.floor(totalSec / 60);
    const m = totalMin % 60;
    const h = Math.floor(totalMin / 60);
    const pad = (n, len = 2) => String(n).padStart(len, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`;
}

function buildVttText(cues) {
    let vtt = 'WEBVTT\n\n';
    // A cue's `end` can be Infinity (parseSAMI leaves the last subtitle of a
    // file open so it stays up until the video ends - see parseSAMI). That's
    // fine for updateSubtitleDisplay()'s plain `curTime <= c.end` comparison,
    // but formatVttTime(Infinity) computes NaN for every field but the hours
    // ("Infinity:NaN:NaN.NaN"), which corrupts that cue's WebVTT block for
    // the native <track> used in fullscreen. Clamp to the actual video
    // duration (or a large-but-finite fallback before duration is known).
    const finiteEndCap = (videoPlayer && isFinite(videoPlayer.duration) && videoPlayer.duration > 0)
        ? videoPlayer.duration
        : 359999; // ~100 hours - safely past any real video, just needs to be finite
    let cueIndex = 1;
    cues.forEach((c) => {
        if (!c || !c.text || !c.text.trim()) return;
        const start = Math.max(0, c.start + subtitleOffset);
        const rawEnd = c.end + subtitleOffset;
        const end = Math.max(start + 0.1, isFinite(rawEnd) ? rawEnd : finiteEndCap);
        // '&'/'<'/'>' have markup meaning inside a WebVTT cue payload (e.g.
        // <b>, <c>) - escape them so literal characters in the dialogue text
        // can't be misread as cue markup.
        const text = c.text
            .trim()
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        if (!text) return;
        const posLine = c.isTop
            ? 'line:8% position:50% align:center'
            : 'line:90% position:50% align:center';
        vtt += `${cueIndex}\n${formatVttTime(start)} --> ${formatVttTime(end)} ${posLine}\n${text}\n\n`;
        cueIndex++;
    });
    return vtt;
}

let currentVttBlobUrl = null;
let activeSubtitleTrackInfo = null;

function getNativeHlsSubtitleTracks() {
    const list = [];
    if (!videoPlayer || !videoPlayer.textTracks) return list;
    for (let i = 0; i < videoPlayer.textTracks.length; i++) {
        const t = videoPlayer.textTracks[i];
        if (t.label !== 'WebPlayerSub' && (t.kind === 'subtitles' || t.kind === 'captions')) {
            list.push(t);
        }
    }
    return list;
}

function getWebPlayerTrack() {
    if (!videoPlayer || !videoPlayer.textTracks) return null;
    for (let i = 0; i < videoPlayer.textTracks.length; i++) {
        if (videoPlayer.textTracks[i].label === 'WebPlayerSub') {
            return videoPlayer.textTracks[i];
        }
    }
    return null;
}

function isAssRenderingOrPending() {
    return (typeof isJassubActive !== 'undefined' && isJassubActive) ||
        (typeof isAssMountPending !== 'undefined' && isAssMountPending);
}

function useIOSNativeCaptions() {
    if (!isIOSDevice()) return false;
    // When JASSUB (libass WASM) is actively rendering (or about to mount) ASS inline on iOS,
    // suppress native captions inline (avoid double subtitles / 0.1s flash) and only hand off
    // to native WebVTT when entering AVPlayerViewController fullscreen.
    if (isAssRenderingOrPending() && !isFullscreen()) {
        return false;
    }
    const isLocalCustom = activeSubtitleTrackInfo && activeSubtitleTrackInfo.type === 'external' && !activeSubtitleTrackInfo.subRel;
    if (isLocalCustom) return false;
    if (isHlsRemuxActive) {
        return subtitleOffset === 0;
    }
    return !!(activeSubtitleTrackInfo && activeSubtitleTrackInfo.type === 'external' && activeSubtitleTrackInfo.subRel);
}

function syncNativeFullscreenTracks(forceFullscreen = false) {
    if (!videoPlayer || !videoPlayer.textTracks) return;
    const isFs = forceFullscreen || isFullscreen();
    const wpTrack = getWebPlayerTrack();
    const hlsTracks = getNativeHlsSubtitleTracks();
    const iosNativeMode = useIOSNativeCaptions();
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
    const jassubCoversFs = (isAssRenderingOrPending() && !isIOSDevice() && (!isFs || fsEl === videoWrapper));
    const wantShowNative = (!jassubCoversFs && isFs) || iosNativeMode;

    if (!wantShowNative) {
        // Suppress visible native captions so JASSUB/DOM overlay renders with zero double subtitles.
        // On iOS with JASSUB active inline, keep the primary HLS track in 'hidden' (not 'disabled')
        // so Apple AVPlayer still pre-fetches WebVTT if the user taps native iOS fullscreen!
        if (wpTrack) wpTrack.mode = 'hidden';
        const prewarmIosHls = isIOSDevice() && isAssRenderingOrPending() && !isFs;
        for (let i = 0; i < hlsTracks.length; i++) {
            hlsTracks[i].mode = (prewarmIosHls && i === 0) ? 'hidden' : 'disabled';
        }
        return;
    }

    // Native caption mode (fullscreen on all devices, OR iOS inline+fullscreen so
    // AVPlayer fetches #EXT-X-MEDIA:TYPE=SUBTITLES BEFORE entering AVPlayerViewController!):
    const subTurnedOff = userManuallySelectedSubtitle && subSelect && subSelect.value === '' && parsedSubtitles.length === 0;
    if (subTurnedOff) {
        if (wpTrack) wpTrack.mode = 'hidden';
        for (let i = 0; i < hlsTracks.length; i++) {
            hlsTracks[i].mode = 'disabled';
        }
        return;
    }

    const isLocalCustom = !!(activeSubtitleTrackInfo && activeSubtitleTrackInfo.type === 'external' && !activeSubtitleTrackInfo.subRel);
    if (hlsTracks.length > 0 && !isLocalCustom) {
        if (wpTrack) wpTrack.mode = 'hidden';
        let targetIdx = 0;
        if (activeSubtitleTrackInfo) {
            const wantExt = activeSubtitleTrackInfo.type === 'external';
            const wantExtUpper = (activeSubtitleTrackInfo.ext || '').toUpperCase();
            const wantExtRank = typeof activeSubtitleTrackInfo.extRank === 'number' ? activeSubtitleTrackInfo.extRank : 0;
            const wantLabel = (activeSubtitleTrackInfo.label || '').toLowerCase();
            let extSeen = 0;
            for (let i = 0; i < hlsTracks.length; i++) {
                const tl = (hlsTracks[i].label || '').toLowerCase();
                if (wantExt && tl.includes('외부')) {
                    if (extSeen === wantExtRank || (wantExtUpper && tl.includes(wantExtUpper.toLowerCase()) && extSeen === wantExtRank)) {
                        targetIdx = i;
                        break;
                    }
                    targetIdx = i;
                    extSeen++;
                }
                if (!wantExt && wantLabel && (tl === wantLabel || tl.includes(wantLabel) || wantLabel.includes(tl))) {
                    targetIdx = i;
                    break;
                }
            }
        }
        for (let i = 0; i < hlsTracks.length; i++) {
            hlsTracks[i].mode = (i === targetIdx) ? 'showing' : 'disabled';
        }
    } else {
        for (let i = 0; i < hlsTracks.length; i++) {
            hlsTracks[i].mode = 'disabled';
        }
        if (wpTrack) wpTrack.mode = 'showing';
    }
}

// Uses a real <track> element (HTTP WebVTT on iOS direct MP4, WebVTT blob on
// desktop/Android) for native fullscreen captions; on iOS HLS, native
// #EXT-X-MEDIA:TYPE=SUBTITLES tracks inside hls_master take over seamlessly.
function syncCuesToTextTrack() {
    if (!videoPlayer) return;
    const trackEl = document.getElementById('webplayer-native-track');
    if (!trackEl) return;

    if (!trackEl._hasLoadSyncListener) {
        trackEl.addEventListener('load', () => {
            syncNativeFullscreenTracks(false);
        });
        trackEl._hasLoadSyncListener = true;
    }

    if (currentVttBlobUrl) {
        URL.revokeObjectURL(currentVttBlobUrl);
        currentVttBlobUrl = null;
    }

    // On iOS Safari playing native HLS, ALWAYS defer to hls_master's native
    // #EXT-X-MEDIA:TYPE=SUBTITLES tracks (never attach a duplicate HTML <track>).
    if (isIOSDevice() && isHlsRemuxActive) {
        trackEl.removeAttribute('src');
        syncNativeFullscreenTracks(false);
        return;
    }

    if (parsedSubtitles.length === 0) {
        trackEl.removeAttribute('src');
        syncNativeFullscreenTracks(false);
        return;
    }

    // On iOS Safari playing direct MP4 (non-HLS), use our server-side HTTP WebVTT
    // endpoint instead of blob: because AVPlayerViewController cannot read blob: URLs!
    if (isIOSDevice() && activeSubtitleTrackInfo && activeSubtitleTrackInfo.type === 'external' && activeSubtitleTrackInfo.subRel) {
        const offParam = subtitleOffset !== 0 ? `&offset=${encodeURIComponent(subtitleOffset.toFixed(2))}` : '';
        trackEl.src = `api.php?action=hls_sub_vtt&src=ext&sub=${encodeURIComponent(activeSubtitleTrackInfo.subRel)}${offParam}&ext=.vtt`;
        syncNativeFullscreenTracks(false);
        return;
    }

    const blob = new Blob([buildVttText(parsedSubtitles)], { type: 'text/vtt' });
    currentVttBlobUrl = URL.createObjectURL(blob);
    trackEl.src = currentVttBlobUrl;
    syncNativeFullscreenTracks(false);
}

function handleFullscreenSubtitleSync() {
    const isFs = isFullscreen();
    syncNativeFullscreenTracks(isFs);
    if (typeof isJassubActive !== 'undefined' && isJassubActive && isIOSDevice()) {
        setJassubCanvasVisible(!isFs);
        if (!isFs && typeof resizeJassubIfActive === 'function') {
            resizeJassubIfActive();
        }
    }
    if (isFs || useIOSNativeCaptions()) {
        if (subtitleBox) subtitleBox.style.display = "none";
    } else {
        updateSubtitleDisplay();
    }
    applySubtitleStyle();
}

let lastFullscreenEl = null;

function handleFullscreenChange() {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
    const assOnDesktop = (typeof isJassubActive !== 'undefined' && isJassubActive && !isIOSDevice() && videoWrapper);

    // Case A: User was in videoWrapper fullscreen (ASS) and clicked <video>'s native
    // fullscreen square button, which Chrome interprets as requesting fullscreen on <video>.
    // Treat that click as an EXIT fullscreen request instead!
    if (lastFullscreenEl === videoWrapper && fsEl === videoPlayer) {
        lastFullscreenEl = null;
        exitFullscreenSafe();
        return;
    }

    // Case B: User clicked <video>'s native fullscreen square button from windowed mode
    // while JASSUB ASS is active on desktop. Promote immediately to videoWrapper fullscreen
    // so ASS canvas stays visible (no fallback to plain WebVTT text captions).
    if (!lastFullscreenEl && fsEl === videoPlayer && assOnDesktop && typeof videoWrapper.requestFullscreen === 'function') {
        lastFullscreenEl = videoWrapper;
        videoWrapper.requestFullscreen().catch(() => {
            lastFullscreenEl = videoPlayer;
            handleFullscreenSubtitleSync();
        });
        return;
    }

    lastFullscreenEl = fsEl;
    const isFs = isFullscreen();

    // See the .video-wrapper:fullscreen rule in style.css for why this class
    // exists - it's a defensive backstop against a stray white sliver some
    // Android tablets show at the top of the screen in fullscreen video.
    document.documentElement.classList.toggle('is-fullscreen', isFs);

    // Update Fullscreen button text in modal header
    if (fullscreenBtn) {
        fullscreenBtn.innerHTML = isFs 
            ? `${PLAYER_SVG.exitFullscreen} <span>창모드</span>` 
            : `${PLAYER_SVG.fullscreen} <span>전체화면</span>`;
        fullscreenBtn.title = isFs ? '전체화면 해제 (단축키: F 또는 Esc)' : '전체화면 (단축키: F 또는 더블클릭)';
    }
    if (typeof syncWrapperFsControl === 'function') {
        syncWrapperFsControl();
    }

    handleFullscreenSubtitleSync();
    if (typeof resizeJassubIfActive === 'function') {
        resizeJassubIfActive();
    }
}

document.addEventListener('fullscreenchange', handleFullscreenChange);
document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

if (videoPlayer) {
    // iPhone Safari fires webkitbeginfullscreen / webkitendfullscreen on <video>
    // instead of document fullscreenchange!
    videoPlayer.addEventListener('webkitbeginfullscreen', () => {
        if (typeof setJassubCanvasVisible === 'function') setJassubCanvasVisible(false);
        handleFullscreenChange();
        // Re-assert native subtitle track after AVPlayerViewController finishes opening
        setTimeout(() => {
            if (isFullscreen()) syncNativeFullscreenTracks(true);
        }, 180);
    });
    videoPlayer.addEventListener('webkitendfullscreen', () => {
        if (typeof setJassubCanvasVisible === 'function') setJassubCanvasVisible(true);
        if (isIosPseudoFullscreen) revealPseudoFsExitBtn();
        handleFullscreenChange();
        setTimeout(() => {
            if (!isFullscreen()) handleFullscreenSubtitleSync();
        }, 120);
    });
    if (videoPlayer.textTracks && typeof videoPlayer.textTracks.addEventListener === 'function') {
        videoPlayer.textTracks.addEventListener('addtrack', () => {
            handleFullscreenSubtitleSync();
        });
    }
}

let lastDisplayedText = null;
let lastDisplayedPosTop = null;

function updateSubtitleDisplay() {
    if (!subtitleBox) return;

    // When JASSUB (libass WASM) is actively rendering (or about to mount) ASS subtitles on canvas,
    // hide the DOM overlay to avoid duplicate subtitles or a 0.1s plain-subtitle flash.
    if (isAssRenderingOrPending()) {
        if (subtitleBox.style.display !== 'none') subtitleBox.style.display = 'none';
        return;
    }

    // In fullscreen (or on iOS where native WebVTT captions stay active so
    // AVPlayerViewController preserves them on fullscreen entry), hide the DOM
    // overlay to avoid double subtitles.
    if (isFullscreen() || useIOSNativeCaptions()) {
        if (subtitleBox.style.display !== 'none') subtitleBox.style.display = 'none';
        return;
    }
    
    if (parsedSubtitles.length === 0) {
        if (lastDisplayedText !== '') {
            subtitleBox.style.display = 'none';
            subtitleBox.innerHTML = '';
            lastDisplayedText = '';
            lastDisplayedPosTop = false;
        }
        currentCueIndex = -1;
        return;
    }
    
    const curTime = videoPlayer.currentTime + subtitleOffset;
    let textToDisplay = '';
    let isTop = false;

    // parsedSubtitles is sorted by start time. Binary-search for the first
    // cue that could still plausibly be active (started within the last 30s
    // - real subtitle cues essentially never run longer than that, matching
    // the 20s forward-gap bound used below) instead of always linear-scanning
    // from index 0 - on a long episode with hundreds of cues, a naive scan
    // from the start does needless work on every single timeupdate tick once
    // playback is well past the beginning.
    const SEARCH_WINDOW_SEC = Math.max(60, (parsedSubtitles._maxFiniteDur || 60) + 5);
    let searchFloor = curTime - SEARCH_WINDOW_SEC;
    // parseSAMI leaves the very last cue of a file open (end: Infinity) so it
    // stays visible until the video ends - it can legitimately still be
    // active long after "30s since it started". Never prune past it, or it
    // silently disappears ~30s after its start instead of staying up.
    const lastCue = parsedSubtitles[parsedSubtitles.length - 1];
    if (lastCue && lastCue.end === Infinity && searchFloor > lastCue.start) {
        searchFloor = lastCue.start;
    }
    let lo = 0, hi = parsedSubtitles.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (parsedSubtitles[mid].start < searchFloor) lo = mid + 1;
        else hi = mid;
    }
    currentCueIndex = lo;

    for (let i = lo; i < parsedSubtitles.length; i++) {
        const c = parsedSubtitles[i];
        if (curTime < c.start) {
            if (c.start - curTime > 20) break;
            continue;
        }
        if (curTime <= c.end) {
            if (c.isTop) {
                isTop = true;
            }
            textToDisplay = textToDisplay ? textToDisplay + '\n' + c.text : c.text;
        }
    }

    if (textToDisplay) {
        if (textToDisplay !== lastDisplayedText || isTop !== lastDisplayedPosTop) {
            if (isTop) subtitleBox.classList.add('pos-top');
            else subtitleBox.classList.remove('pos-top');
            // c.text comes straight from the video's subtitle track - untrusted
            // input. Escape it before it ever touches innerHTML, then turn our
            // own newline joins into <br> (never the other way around).
            const safeHtml = escapeHtml(textToDisplay).replace(/\n/g, '<br>');
            subtitleBox.innerHTML = `<span>${safeHtml}</span>`;
            subtitleBox.style.display = 'block';
            lastDisplayedText = textToDisplay;
            lastDisplayedPosTop = isTop;
        }
    } else {
        if (lastDisplayedText !== '') {
            subtitleBox.style.display = 'none';
            subtitleBox.innerHTML = '';
            lastDisplayedText = '';
            lastDisplayedPosTop = false;
        }
    }
}

if (videoPlayer) {
    videoPlayer.addEventListener('timeupdate', updateSubtitleDisplay);
    videoPlayer.addEventListener('seeked', updateSubtitleDisplay);
    videoPlayer.addEventListener('seeking', updateSubtitleDisplay);
    videoPlayer.addEventListener('pause', updateSubtitleDisplay);
    videoPlayer.addEventListener('play', updateSubtitleDisplay);
}

// -------------------------------------------------------------
// 1. Fetch and Load Directory Data
// -------------------------------------------------------------
let currentLoadDataAbortController = null;
let currentLoadDataSeq = 0;
let _isInternalHistoryBack = false;

function pushNavHistoryState(mode, dir, playerOpen = false) {
    try {
        const cur = history.state;
        if (cur && cur.mcNav && cur.mode === mode && cur.dir === dir && !!cur.playerOpen === !!playerOpen) {
            return;
        }
        history.pushState({ mcNav: true, mode: mode, dir: dir, playerOpen: !!playerOpen }, '');
    } catch (e) {}
}

async function loadData(dir = currentDir, mode = currentMode, skipHistoryPush = false) {
    const prevMode = currentMode;
    const prevDir = currentDir;
    currentMode = mode;
    currentDir = dir;
    if (!skipHistoryPush && (prevMode !== mode || prevDir !== dir)) {
        pushNavHistoryState(currentMode, currentDir, false);
    }
    
    if (modeFolderBtn && modeAllBtn) {
        modeFolderBtn.classList.toggle('active', currentMode === 'folder');
        modeAllBtn.classList.toggle('active', currentMode === 'all');
    }
    
    if (currentLoadDataAbortController) {
        try { currentLoadDataAbortController.abort(); } catch (e) {}
    }
    currentLoadDataAbortController = new AbortController();
    const signal = currentLoadDataAbortController.signal;
    const reqSeq = ++currentLoadDataSeq;

    videoGrid.innerHTML = '<div class="loading-spinner">항목을 불러오는 중입니다...</div>';
    
    try {
        let apiUrl = 'api.php';
        if (currentMode === 'all') {
            apiUrl += '?all=1';
        } else if (dir) {
            apiUrl += '?dir=' + encodeURIComponent(dir);
        }
        
        const resp = await fetch(apiUrl, { signal });
        if (reqSeq !== currentLoadDataSeq) return;
        if (!resp.ok) {
            videoGrid.innerHTML = `<div class="loading-spinner">서버 응답 오류 (HTTP ${resp.status})</div>`;
            return;
        }
        let data;
        try {
            data = await resp.json();
        } catch (e) {
            if (reqSeq !== currentLoadDataSeq) return;
            videoGrid.innerHTML = '<div class="loading-spinner">데이터 파싱 실패 (잘못된 응답 형식)</div>';
            return;
        }
        if (reqSeq !== currentLoadDataSeq) return;
        
        if (!data.success) {
            // data.error is server-controlled and currently always a static
            // string, but escaping here costs nothing and means a future
            // change on the PHP side can never turn this into an XSS sink.
            videoGrid.innerHTML = `<div class="loading-spinner">오류: ${escapeHtml(data.error)}</div>`;
            return;
        }
        
        currentVideos = data.videos || [];
        for (let i = 0; i < currentVideos.length; i++) {
            const v = currentVideos[i];
            v._searchKey = ((v.name || '') + ' ' + (v.folder || '')).toLowerCase();
        }
        currentDirs = data.dirs || [];
        for (let i = 0; i < currentDirs.length; i++) {
            const d = currentDirs[i];
            d._searchKey = (d.name || '').toLowerCase();
        }
        currentParentDir = data.parent_dir !== undefined ? data.parent_dir : null;
        // OPT-2: Invalidate sort caches — data has changed
        _sortedVideosCache = null;
        _sortedDirsCache = null;
        
        updateBreadcrumbs();
        updateStats();
        applySortAndRender();
        
        if (searchInput.value) {
            searchInput.value = '';
            if (typeof syncClearSearchVisibility === 'function') syncClearSearchVisibility();
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (reqSeq !== currentLoadDataSeq) return;
        videoGrid.innerHTML = `<div class="loading-spinner">서버 연결 실패: ${escapeHtml(err.message)}</div>`;
    }
}

function updateBreadcrumbs() {
    if (!breadcrumbsContainer) return;
    
    if (currentMode === 'all') {
        breadcrumbsContainer.innerHTML = `
            <span class="crumb" onclick="switchMode('folder', '')">${PLAYER_SVG.home} <span>Public</span></span>
            <span class="crumb-sep">›</span>
            <span class="crumb active">${PLAYER_SVG.video} <span>전체 영상 모아보기</span></span>
        `;
        return;
    }
    
    if (!currentDir) {
        breadcrumbsContainer.innerHTML = `<span class="crumb active" data-path="">${PLAYER_SVG.home} <span>Public</span></span>`;
        return;
    }
    
    const parts = currentDir.split('/');
    let html = `<span class="crumb" onclick="openFolder('')">${PLAYER_SVG.home} <span>Public</span></span>`;
    let accumulated = '';
    
    parts.forEach((p, idx) => {
        accumulated = accumulated ? accumulated + '/' + p : p;
        html += `<span class="crumb-sep">›</span>`;
        if (idx === parts.length - 1) {
            html += `<span class="crumb active">${escapeHtml(p)}</span>`;
        } else {
            html += `<span class="crumb" onclick="openFolder('${pathEncode(accumulated)}')">${escapeHtml(p)}</span>`;
        }
    });
    
    breadcrumbsContainer.innerHTML = html;
}

function updateStats() {
    if (currentMode === 'all') {
        const subCount = currentVideos.filter(v => v.subtitles && v.subtitles.length > 0).length;
        statsBadge.textContent = `전체 영상 ${currentVideos.length}개 (외부자막: ${subCount}개)`;
    } else {
        const dCount = currentDirs.length;
        const vCount = currentVideos.length;
        statsBadge.textContent = `폴더 ${dCount}개 · 동영상 ${vCount}개`;
    }
}

// -------------------------------------------------------------
// 2. Sorting & Grid Rendering
// -------------------------------------------------------------
// OPT-2: High-speed Intl.Collator instance — up to 27x faster than repeated
// localeCompare() calls with option objects inside large sorting arrays.
const _naturalCollator = (typeof Intl !== 'undefined' && Intl.Collator)
    ? new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
    : null;
const naturalCompare = (a, b) => _naturalCollator ? _naturalCollator.compare(a, b) : a.localeCompare(b);

// Sort result cache — avoid re-sorting on every keystroke / re-render
// Keyed on (array identity, sortMode); invalidated when loadData fetches new data.
let _sortedVideosCache = null, _sortedVideosCacheMode = null, _sortedVideosCacheSrc = null;
let _sortedDirsCache = null, _sortedDirsCacheMode = null, _sortedDirsCacheSrc = null;

function getSortedVideos(videos, sortMode) {
    if (_sortedVideosCacheSrc === videos && _sortedVideosCacheMode === sortMode && _sortedVideosCache) {
        return _sortedVideosCache;
    }
    const copy = [...videos];
    let result;
    switch (sortMode) {
        case 'name_asc':
            result = copy.sort((a, b) => naturalCompare(a.name, b.name)); break;
        case 'name_desc':
            result = copy.sort((a, b) => naturalCompare(b.name, a.name)); break;
        case 'date_desc':
            result = copy.sort((a, b) => (b.mtime || 0) - (a.mtime || 0)); break;
        case 'date_asc':
            result = copy.sort((a, b) => (a.mtime || 0) - (b.mtime || 0)); break;
        case 'size_desc':
            result = copy.sort((a, b) => (b.size || 0) - (a.size || 0)); break;
        default:
            result = copy.sort((a, b) => naturalCompare(a.name, b.name));
    }
    _sortedVideosCache = result;
    _sortedVideosCacheMode = sortMode;
    _sortedVideosCacheSrc = videos;
    return result;
}

function getSortedDirs(dirs, sortMode) {
    if (_sortedDirsCacheSrc === dirs && _sortedDirsCacheMode === sortMode && _sortedDirsCache) {
        return _sortedDirsCache;
    }
    const copy = [...dirs];
    const result = (sortMode === 'name_desc')
        ? copy.sort((a, b) => naturalCompare(b.name, a.name))
        : copy.sort((a, b) => naturalCompare(a.name, b.name));
    _sortedDirsCache = result;
    _sortedDirsCacheMode = sortMode;
    _sortedDirsCacheSrc = dirs;
    return result;
}

let _allVideosSearchCache = null;
let _allVideosSearchLoading = null;

async function ensureAllVideosSearchIndex() {
    if (Array.isArray(_allVideosSearchCache)) return _allVideosSearchCache;
    if (currentMode === 'all' && Array.isArray(currentVideos) && currentVideos.length > 0) {
        _allVideosSearchCache = currentVideos;
        return _allVideosSearchCache;
    }
    if (_allVideosSearchLoading) return _allVideosSearchLoading;
    _allVideosSearchLoading = (async () => {
        try {
            const resp = await fetch('api.php?all=1');
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            if (data && data.success && Array.isArray(data.videos)) {
                for (let i = 0; i < data.videos.length; i++) {
                    const v = data.videos[i];
                    v._searchKey = ((v.name || '') + ' ' + (v.folder || '')).toLowerCase();
                }
                _allVideosSearchCache = data.videos;
                return _allVideosSearchCache;
            }
        } catch (e) {}
        return null;
    })();
    try {
        return await _allVideosSearchLoading;
    } finally {
        _allVideosSearchLoading = null;
    }
}

function applySortAndRender() {
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    
    let targetVideos = getSortedVideos(currentVideos, currentSort);
    let targetDirs = getSortedDirs(currentDirs, currentSort);
    
    if (query) {
        if (currentMode === 'all') {
            targetVideos = targetVideos.filter(v => (v._searchKey || v.name.toLowerCase()).includes(query));
            renderGrid([], targetVideos);
            return;
        } else {
            targetDirs = targetDirs.filter(d => (d._searchKey || d.name.toLowerCase()).includes(query));
            if (Array.isArray(_allVideosSearchCache)) {
                // Search all videos under currentDir (or entire Public if at root)
                const prefix = currentDir ? (currentDir + '/') : '';
                const scoped = currentDir
                    ? _allVideosSearchCache.filter(v => v.folder === currentDir || (v.folder && v.folder.startsWith(prefix)))
                    : _allVideosSearchCache;
                targetVideos = getSortedVideos(scoped, currentSort).filter(v => (v._searchKey || v.name.toLowerCase()).includes(query));
            } else {
                targetVideos = targetVideos.filter(v => (v._searchKey || v.name.toLowerCase()).includes(query));
                // Load full index once in background so subfolder files appear immediately
                ensureAllVideosSearchIndex().then(allList => {
                    if (allList && searchInput && searchInput.value.toLowerCase().trim() === query && currentMode === 'folder') {
                        applySortAndRender();
                    }
                });
            }
            
            if (targetDirs.length === 0 && targetVideos.length === 0) {
                videoGrid.innerHTML = `
                    <div class="loading-spinner">
                        ${_allVideosSearchLoading ? '하위 폴더의 영상까지 검색하는 중...' : `'<strong>${escapeHtml(query)}</strong>' 검색 결과가 없습니다.`}
                    </div>
                `;
                return;
            }
        }
    }
    
    renderGrid(targetDirs, targetVideos);
    if (typeof renderContinueWatchingBar === 'function') {
        renderContinueWatchingBar();
    }
}

if (sortSelect) {
    sortSelect.value = currentSort;
    sortSelect.addEventListener('change', () => {
        currentSort = sortSelect.value;
        safeSetItem('mycloud_sort_mode', currentSort);
        applySortAndRender();
    });
}

function setLayoutMode(mode) {
    currentLayout = mode;
    safeSetItem('mycloud_layout_v2', mode);
    if (layoutGridBtn && layoutListBtn) {
        layoutGridBtn.classList.toggle('active', mode === 'grid');
        layoutListBtn.classList.toggle('active', mode === 'list');
    }
    if (videoGrid) {
        videoGrid.classList.toggle('list-view', mode === 'list');
    }
}

if (layoutGridBtn) {
    layoutGridBtn.addEventListener('click', () => setLayoutMode('grid'));
}
if (layoutListBtn) {
    layoutListBtn.addEventListener('click', () => setLayoutMode('list'));
}

// File Date and Size Visibility Toggle (Default: Hidden)
let showFileMeta = safeGetItem('mycloud_show_file_meta', 'false') === 'true'; // defaults to false (hidden)

function applyMetaVisibility() {
    if (showFileMeta) {
        videoGrid.classList.remove('hide-file-meta');
        if (metaHideBtn) metaHideBtn.classList.remove('active');
        if (metaShowBtn) metaShowBtn.classList.add('active');
    } else {
        videoGrid.classList.add('hide-file-meta');
        if (metaHideBtn) metaHideBtn.classList.add('active');
        if (metaShowBtn) metaShowBtn.classList.remove('active');
    }
}

// Initial apply
applyMetaVisibility();

if (metaHideBtn) {
    metaHideBtn.addEventListener('click', () => {
        showFileMeta = false;
        safeSetItem('mycloud_show_file_meta', 'false');
        applyMetaVisibility();
        showToast('파일 날짜 및 용량을 숨겼습니다.');
    });
}
if (metaShowBtn) {
    metaShowBtn.addEventListener('click', () => {
        showFileMeta = true;
        safeSetItem('mycloud_show_file_meta', 'true');
        applyMetaVisibility();
        showToast('파일 날짜 및 용량을 표시합니다.');
    });
}

let _gridRenderObserver = null;
const GRID_CHUNK_SIZE = 80;

function buildVideoCardHtml(v, isSearching) {
    let badgesHtml = '';
    const resumeOn = (typeof isResumeFeatureEnabled === 'function') ? isResumeFeatureEnabled() : true;
    const wp = (resumeOn && typeof getWatchProgress === 'function') ? getWatchProgress(v.rel_path) : null;
    let progressBarHtml = '';
    if (wp && wp.done) {
        badgesHtml += '<span class="badge badge-watched">시청완료</span>';
        progressBarHtml = '<div class="card-progress-track"><div class="card-progress-fill" style="width:100%;"></div></div>';
    } else if (wp && wp.t >= 10 && wp.d > 0) {
        const pct = Math.min(99, Math.max(2, Math.round((wp.t / wp.d) * 100)));
        badgesHtml += `<span class="badge badge-resume">${formatShortClock(wp.t)}</span>`;
        progressBarHtml = `<div class="card-progress-track"><div class="card-progress-fill" style="width:${pct}%;"></div></div>`;
    }
    if (v.subtitles && v.subtitles.length > 0) {
        badgesHtml += v.subtitles.map(s => `<span class="badge badge-${s.ext}">${s.ext.toUpperCase()}</span>`).join('');
    }
    const folderTag = ((currentMode === 'all' || isSearching) && v.folder)
        ? `<div class="card-folder-path" title="${escapeHtml(v.folder)}">${PLAYER_SVG.folderSmall} <span>${escapeHtml(v.folder)}</span></div>`
        : '';
    return `
        <div class="video-card" onclick="openPlayer('${pathEncode(v.rel_path)}')">
            <div class="card-thumbnail">
                <span class="card-format-badge">${v.ext}</span>
                <div class="play-icon-overlay">${PLAYER_SVG.play}</div>
                ${progressBarHtml}
            </div>
            <div class="card-content">
                <div class="list-main-col">
                    ${folderTag}
                    <div class="card-title" title="${escapeHtml(v.name)}">${escapeHtml(v.name)}</div>
                </div>
                <div class="list-sub-col">
                    <div class="card-meta">
                        <span class="meta-size">${v.size_formatted}</span>
                        <span class="meta-date">${(v.mtime_formatted || '').split(' ')[0]}</span>
                    </div>
                    ${badgesHtml ? `<div class="card-badges">${badgesHtml}</div>` : ''}
                </div>
            </div>
        </div>
    `;
}

function renderGrid(dirs, videos) {
    if (_gridRenderObserver) {
        try { _gridRenderObserver.disconnect(); } catch (e) {}
        _gridRenderObserver = null;
    }
    if ((!dirs || dirs.length === 0) && (!videos || videos.length === 0)) {
        let emptyHtml = '<div class="loading-spinner">표시할 항목이 없습니다.';
        if (currentMode === 'folder' && currentParentDir !== null) {
            emptyHtml += `<br><br><button onclick="openFolder('${pathEncode(currentParentDir)}')" class="btn btn-secondary">상위 폴더로 이동</button>`;
        }
        emptyHtml += '</div>';
        videoGrid.innerHTML = emptyHtml;
        return;
    }
    
    let html = '';
    
    if (currentMode === 'folder' && currentParentDir !== null) {
        html += `
            <div class="folder-card parent-card" onclick="openFolder('${pathEncode(currentParentDir)}')">
                <div class="folder-thumbnail">
                    <span class="card-folder-badge">상위</span>
                    <div class="folder-icon">${PLAYER_SVG.folderParent}</div>
                </div>
                <div class="card-content">
                    <div class="list-main-col">
                        <div class="card-title">.. (상위 폴더로 이동)</div>
                    </div>
                    <div class="list-sub-col">
                        <div class="card-meta">
                            <span>상위 폴더로 이동</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    if (dirs && dirs.length > 0) {
        dirs.forEach(d => {
            let metaDesc = '폴더';
            if (d.video_count > 0 && d.subdir_count > 0) {
                metaDesc = `영상 ${d.video_count}개 · 하위 폴더 ${d.subdir_count}개`;
            } else if (d.video_count > 0) {
                metaDesc = `영상 ${d.video_count}개`;
            } else if (d.subdir_count > 0) {
                metaDesc = `하위 폴더 ${d.subdir_count}개`;
            }
            
            html += `
                <div class="folder-card" onclick="openFolder('${pathEncode(d.rel_path)}')">
                    <div class="folder-thumbnail">
                        <span class="card-folder-badge">폴더</span>
                        <div class="folder-icon">${PLAYER_SVG.folder}</div>
                    </div>
                    <div class="card-content">
                        <div class="list-main-col">
                            <div class="card-title" title="${escapeHtml(d.name)}">${escapeHtml(d.name)}</div>
                        </div>
                        <div class="list-sub-col">
                            <div class="card-meta">
                                <span>${metaDesc}</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
    }
    
    const isSearching = !!(searchInput && searchInput.value.trim());
    const totalVideos = (videos && videos.length) ? videos.length : 0;
    const initialCount = Math.min(totalVideos, GRID_CHUNK_SIZE);
    for (let i = 0; i < initialCount; i++) {
        html += buildVideoCardHtml(videos[i], isSearching);
    }

    videoGrid.innerHTML = html;
    applyMetaVisibility();

    if (totalVideos > initialCount) {
        let rendered = initialCount;
        const sentinel = document.createElement('div');
        sentinel.className = 'grid-load-sentinel';
        sentinel.style.cssText = 'grid-column:1/-1;height:1px;';
        videoGrid.appendChild(sentinel);

        const appendNextChunk = () => {
            const nextEnd = Math.min(totalVideos, rendered + GRID_CHUNK_SIZE);
            let chunkHtml = '';
            for (let i = rendered; i < nextEnd; i++) {
                chunkHtml += buildVideoCardHtml(videos[i], isSearching);
            }
            rendered = nextEnd;
            sentinel.insertAdjacentHTML('beforebegin', chunkHtml);
            if (rendered >= totalVideos) {
                if (_gridRenderObserver) {
                    _gridRenderObserver.disconnect();
                    _gridRenderObserver = null;
                }
                sentinel.remove();
            }
        };

        if (typeof IntersectionObserver !== 'undefined') {
            _gridRenderObserver = new IntersectionObserver((entries) => {
                if (entries.some(e => e.isIntersecting)) {
                    appendNextChunk();
                }
            }, { rootMargin: '400px 0px' });
            _gridRenderObserver.observe(sentinel);
        } else {
            while (rendered < totalVideos) appendNextChunk();
        }
    }
}

window.openFolder = function(encodedPath) {
    const path = decodeURIComponent(encodedPath);
    loadData(path, 'folder');
};

window.switchMode = function(mode, dir = '') {
    return loadData(dir, mode);
};

if (modeFolderBtn) {
    modeFolderBtn.addEventListener('click', () => switchMode('folder', currentDir));
}
if (modeAllBtn) {
    modeAllBtn.addEventListener('click', () => switchMode('all', ''));
}

