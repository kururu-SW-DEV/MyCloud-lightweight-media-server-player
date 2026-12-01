// MyCloud Media Player - Module 4/6: Player Controls, Hotkeys, Search, History & MediaSession
// -------------------------------------------------------------
// 5. Controls & Styling
// -------------------------------------------------------------
let subTextColor = safeGetItem('mycloud_sub_color', '#ffffff') || '#ffffff';
let subBgHex = safeGetItem('mycloud_sub_bg_color', '#000000') || '#000000';

function hexToRgba(hex, alpha) {
    const clean = String(hex || '#000000').replace('#', '').trim();
    const full = clean.length === 3
        ? clean.split('').map(c => c + c).join('')
        : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(0, 0, 0, ${alpha})`;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function syncSubtitleColorSwatches() {
    const lowText = subTextColor.toLowerCase();
    const lowBg = subBgHex.toLowerCase();
    document.querySelectorAll('#sub-color-swatches .color-swatch[data-color]').forEach(btn => {
        btn.classList.toggle('active', (btn.dataset.color || '').toLowerCase() === lowText);
    });
    const textInput = document.getElementById('sub-color-custom');
    if (textInput) textInput.value = /^#[0-9a-f]{6}$/i.test(lowText) ? lowText : '#ffffff';

    document.querySelectorAll('#sub-bg-color-swatches .color-swatch[data-color]').forEach(btn => {
        btn.classList.toggle('active', subBgEnabled && (btn.dataset.color || '').toLowerCase() === lowBg);
    });
    const bgInput = document.getElementById('sub-bg-color-custom');
    if (bgInput) bgInput.value = /^#[0-9a-f]{6}$/i.test(lowBg) ? lowBg : '#000000';
}

function applySubtitleStyle() {
    // 1. Floating player DOM subtitle box
    if (subtitleBox) {
        if (subBgEnabled) {
            subtitleBox.classList.remove('no-bg');
        } else {
            subtitleBox.classList.add('no-bg');
        }
    }
    if (subBgToggleBtn) {
        if (subBgToggleBtn.type === 'checkbox') {
            subBgToggleBtn.checked = !!subBgEnabled;
        } else {
            subBgToggleBtn.innerHTML = subBgEnabled ? `${PLAYER_SVG.subBgOn} <span>배경: 있음</span>` : `${PLAYER_SVG.subBgOff} <span>배경: 없음</span>`;
        }
    }
    const subScaleDisp = document.getElementById('sub-scale-display');
    if (subScaleDisp) {
        subScaleDisp.textContent = `${Math.round(subScale * 100)}%`;
    }

    const subBgRgba = hexToRgba(subBgHex, 0.78);

    // 2. Set root CSS variables for windowed subtitle box
    document.documentElement.style.setProperty('--sub-scale', subScale);
    document.documentElement.style.setProperty('--sub-color', subTextColor);
    document.documentElement.style.setProperty('--sub-bg-rgba', subBgRgba);
    syncSubtitleColorSwatches();

    // 3. Dynamic stylesheet for fullscreen video::cue to follow all subtitle settings identically!
    let cueStyleEl = document.getElementById('webplayer-cue-dynamic-style');
    if (!cueStyleEl) {
        cueStyleEl = document.createElement('style');
        cueStyleEl.id = 'webplayer-cue-dynamic-style';
        document.head.appendChild(cueStyleEl);
    }

    const cueFontSize = (2.8 * subScale).toFixed(2);
    const cueBg = subBgEnabled ? subBgRgba : 'transparent';
    const cueShadow = subBgEnabled
        ? '2px 2px 4px #000, -2px -2px 4px #000, 2px -2px 4px #000, -2px 2px 4px #000, 0 0 8px #000'
        : '2px 2px 3px #000, -2px -2px 3px #000, 2px -2px 3px #000, -2px 2px 3px #000, 0 0 10px #000, 0 2px 6px #000';

    cueStyleEl.textContent = `
        video::cue {
            background-color: ${cueBg} !important;
            color: ${subTextColor} !important;
            font-size: ${cueFontSize}vw !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif !important;
            font-weight: 700 !important;
            line-height: 1.4 !important;
            text-shadow: ${cueShadow} !important;
            white-space: pre-line !important;
        }
    `;
}

// Wire subtitle text color & background color swatches
document.querySelectorAll('#sub-color-swatches .color-swatch[data-color]').forEach(btn => {
    btn.addEventListener('click', () => {
        subTextColor = btn.dataset.color || '#ffffff';
        safeSetItem('mycloud_sub_color', subTextColor);
        applySubtitleStyle();
    });
});
const subColorCustomInput = document.getElementById('sub-color-custom');
if (subColorCustomInput) {
    subColorCustomInput.addEventListener('input', () => {
        subTextColor = subColorCustomInput.value || '#ffffff';
        safeSetItem('mycloud_sub_color', subTextColor);
        applySubtitleStyle();
    });
}
document.querySelectorAll('#sub-bg-color-swatches .color-swatch[data-color]').forEach(btn => {
    btn.addEventListener('click', () => {
        subBgHex = btn.dataset.color || '#000000';
        safeSetItem('mycloud_sub_bg_color', subBgHex);
        if (!subBgEnabled) {
            subBgEnabled = true;
            safeSetItem('mycloud_sub_bg', 'true');
        }
        applySubtitleStyle();
    });
});
const subBgColorCustomInput = document.getElementById('sub-bg-color-custom');
if (subBgColorCustomInput) {
    subBgColorCustomInput.addEventListener('input', () => {
        subBgHex = subBgColorCustomInput.value || '#000000';
        safeSetItem('mycloud_sub_bg_color', subBgHex);
        if (!subBgEnabled) {
            subBgEnabled = true;
            safeSetItem('mycloud_sub_bg', 'true');
        }
        applySubtitleStyle();
    });
}

function updateSubtitleScale(newScale) {
    subScale = Math.round(Math.max(0.6, Math.min(3.0, newScale)) * 100) / 100;
    safeSetItem('mycloud_sub_scale', subScale);
    applySubtitleStyle();
    showToast(`자막 크기: ${Math.round(subScale * 100)}%`);
}

if (subBgToggleBtn) {
    const evt = subBgToggleBtn.type === 'checkbox' ? 'change' : 'click';
    subBgToggleBtn.addEventListener(evt, () => {
        subBgEnabled = subBgToggleBtn.type === 'checkbox' ? !!subBgToggleBtn.checked : !subBgEnabled;
        safeSetItem('mycloud_sub_bg', subBgEnabled ? 'true' : 'false');
        applySubtitleStyle();
    });
}

fontIncreaseBtn.addEventListener('click', () => {
    updateSubtitleScale(subScale + 0.15);
});

fontDecreaseBtn.addEventListener('click', () => {
    updateSubtitleScale(subScale - 0.15);
});

document.querySelectorAll('.sync-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const offset = parseFloat(btn.dataset.offset);
        subtitleOffset += offset;
        animateRollingValue(syncDisplay, (subtitleOffset >= 0 ? '+' : '') + subtitleOffset.toFixed(1) + 's', offset >= 0 ? 'up' : 'down');
        if (typeof syncJassubTimeOffset === 'function') syncJassubTimeOffset();
        syncCuesToTextTrack();
        updateSubtitleDisplay();
    });
});

syncResetBtn.addEventListener('click', () => {
    const dir = subtitleOffset > 0 ? 'down' : 'up';
    subtitleOffset = 0;
    animateRollingValue(syncDisplay, '0.0s', dir);
    if (typeof syncJassubTimeOffset === 'function') syncJassubTimeOffset();
    syncCuesToTextTrack();
    updateSubtitleDisplay();
});

const customSubBlobUrls = [];
customSubBtn.addEventListener('click', () => customSubInput.click());
customSubInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    customSubInput.value = '';
    
    const ext = file.name.split('.').pop().toLowerCase();
    const blobUrl = URL.createObjectURL(file);
    customSubBlobUrls.push(blobUrl);
    const track = {
        type: 'external',
        label: `[로컬 파일] ${file.name}`,
        url: blobUrl,
        ext: ext,
        lang: ext
    };
    userManuallySelectedSubtitle = true;
    currentAvailableTracks.unshift(track);
    renderSubtitleDropdown(currentAvailableTracks, null);
    subSelect.value = '0';
    loadSelectedTrack(track);
});

if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', toggleFullscreen);
}
videoPlayer.addEventListener('dblclick', (e) => {
    const isTouchUi = isIOSDevice() || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    if (isTouchUi) return;
    toggleFullscreen(e);
});

if (minimizeBtn) {
    minimizeBtn.addEventListener('click', toggleMinimize);
}

function closePlayer(fromPopState = false) {
    cancelUpNextCountdown();
    if (typeof resetSleepTimer === 'function') resetSleepTimer(false);
    if (typeof setAspectFill === 'function') setAspectFill(false, true);
    if (typeof saveCurrentWatchProgress === 'function') {
        saveCurrentWatchProgress(true);
    }
    if (typeof hideResumeBanner === 'function') {
        hideResumeBanner();
    }
    if (isIosPseudoFullscreen) {
        setIosPseudoFullscreen(false);
    }
    if (isFullscreen()) {
        exitFullscreenSafe();
    }
    if (isMinimized) restoreFromMinimize();
    destroyHlsInstance();
    isHlsRemuxActive = false;
    hlsAutoFallbackAttempted = false;
    videoPlayer.pause();
    videoPlayer.removeAttribute('src');
    videoPlayer.load();
    currentSpeedIndex = 1;
    if (videoPlayer) videoPlayer.playbackRate = 1.0;
    if (videoSpeedText) videoSpeedText.textContent = '1.0x';
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    if (currentProbeAbortController) {
        currentProbeAbortController.abort();
        currentProbeAbortController = null;
    }
    if (currentSubAbortController) {
        currentSubAbortController.abort();
        currentSubAbortController = null;
    }
    while (customSubBlobUrls.length > 0) {
        const u = customSubBlobUrls.pop();
        subtitleMemoryCache.delete(`${u}:`);
        if (typeof rawAssMemoryCache !== 'undefined') rawAssMemoryCache.delete(`${u}:`);
        try { URL.revokeObjectURL(u); } catch (e) {}
    }
    userManuallySelectedSubtitle = false;
    clearSubtitles();
    playerModal.classList.remove('active');
    hasCustomPosition = false;
    activeVideo = null;
    document.title = 'MyCloud Media Player';
    applySortAndRender();
    if (!fromPopState && history.state && history.state.mcNav && history.state.playerOpen) {
        _isInternalHistoryBack = true;
        try { history.back(); } catch (e) { _isInternalHistoryBack = false; }
    }
}

closePlayerBtn.addEventListener('click', () => closePlayer(false));

document.addEventListener('keydown', (e) => {
    // Suppress player hotkeys when typing in search input, textareas, or dropdowns
    if (e.target && ((typeof e.target.matches === 'function' && e.target.matches('input, select, textarea')) || e.target.isContentEditable)) {
        if (e.key === 'Escape') e.target.blur();
        return;
    }
    if (e.key === 'Escape' && playerModal.classList.contains('active')) {
        if (isIosPseudoFullscreen) {
            setIosPseudoFullscreen(false);
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        if (isFullscreen()) {
            exitFullscreenSafe();
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        closePlayer();
    }
    if (playerModal.classList.contains('active')) {
        // Space: Toggle Play/Pause
        if (e.code === 'Space' || e.key === ' ') {
            e.preventDefault();
            if (videoPlayer.paused) {
                videoPlayer.play().catch(() => {});
                if (typeof showPlayPauseFlash === 'function') showPlayPauseFlash(false);
            } else {
                videoPlayer.pause();
                if (typeof showPlayPauseFlash === 'function') showPlayPauseFlash(true);
            }
            return;
        }
        // ArrowLeft: Seek -5s (Shift+ArrowLeft: -30s)
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            const step = e.shiftKey ? 30 : 5;
            videoPlayer.currentTime = Math.max(0, videoPlayer.currentTime - step);
            showToast(`탐색: -${step}초`);
            return;
        }
        // ArrowRight: Seek +5s (Shift+ArrowRight: +30s)
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            const step = e.shiftKey ? 30 : 5;
            const maxTime = (videoPlayer.duration && isFinite(videoPlayer.duration) && videoPlayer.duration > 0)
                ? videoPlayer.duration
                : Infinity;
            videoPlayer.currentTime = Math.min(maxTime, Math.max(0, videoPlayer.currentTime + step));
            showToast(`탐색: +${step}초`);
            return;
        }
        // ArrowUp: Volume +10%
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            videoPlayer.volume = Math.min(1, Math.round((videoPlayer.volume + 0.1) * 10) / 10);
            showToast(`볼륨: ${Math.round(videoPlayer.volume * 100)}%`);
            return;
        }
        // ArrowDown: Volume -10%
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            videoPlayer.volume = Math.max(0, Math.round((videoPlayer.volume - 0.1) * 10) / 10);
            showToast(`볼륨: ${Math.round(videoPlayer.volume * 100)}%`);
            return;
        }
        // > or Shift+. : Increase speed
        if (e.key === '>' || (e.shiftKey && e.key === '.')) {
            e.preventDefault();
            currentSpeedIndex = Math.min(SPEED_STEPS.length - 1, currentSpeedIndex + 1);
            setVideoSpeed(SPEED_STEPS[currentSpeedIndex]);
            return;
        }
        // < or Shift+, : Decrease speed
        if (e.key === '<' || (e.shiftKey && e.key === ',')) {
            e.preventDefault();
            currentSpeedIndex = Math.max(0, currentSpeedIndex - 1);
            setVideoSpeed(SPEED_STEPS[currentSpeedIndex]);
            return;
        }
        if (e.key === 'f' || e.key === 'F') {
            toggleFullscreen();
        } else if (e.key === 'z' || e.key === 'Z') {
            if (!e.ctrlKey && !e.metaKey && !e.altKey && typeof toggleAspectFill === 'function') {
                toggleAspectFill();
            }
        } else if (e.key === 'm' || e.key === 'M') {
            toggleMinimize();
        } else if (e.key === 'b' || e.key === 'B') {
            subBgEnabled = !subBgEnabled;
            safeSetItem('mycloud_sub_bg', subBgEnabled ? 'true' : 'false');
            applySubtitleStyle();
            showToast(subBgEnabled ? '자막 배경: 있음' : '자막 배경: 없음');
        } else if (e.key === '+' || e.key === '=') {
            updateSubtitleScale(subScale + 0.15);
        } else if (e.key === '-' || e.key === '_') {
            updateSubtitleScale(subScale - 0.15);
        } else if (e.key === '[') {
            subtitleOffset -= 0.5;
            const label = (subtitleOffset >= 0 ? '+' : '') + subtitleOffset.toFixed(1) + 's';
            animateRollingValue(syncDisplay, label, 'down');
            if (typeof syncJassubTimeOffset === 'function') syncJassubTimeOffset();
            syncCuesToTextTrack();
            updateSubtitleDisplay();
            showToast(`자막 싱크: ${label}`);
        } else if (e.key === ']') {
            subtitleOffset += 0.5;
            const label = (subtitleOffset >= 0 ? '+' : '') + subtitleOffset.toFixed(1) + 's';
            animateRollingValue(syncDisplay, label, 'up');
            if (typeof syncJassubTimeOffset === 'function') syncJassubTimeOffset();
            syncCuesToTextTrack();
            updateSubtitleDisplay();
            showToast(`자막 싱크: ${label}`);
        } else if (e.shiftKey && (e.key === 'N' || e.key === 'n')) {
            playNextVideo();
        } else if (e.shiftKey && (e.key === 'P' || e.key === 'p')) {
            playPrevVideo();
        }
    }
});

let searchDebounceTimer = null;
function syncClearSearchVisibility() {
    if (!clearSearchBtn || !searchInput) return;
    clearSearchBtn.classList.toggle('visible', searchInput.value.trim().length > 0);
}
searchInput.addEventListener('input', () => {
    syncClearSearchVisibility();
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
        applySortAndRender();
    }, 150); // 150ms debounce for smooth typing (Item 21)
});

clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    syncClearSearchVisibility();
    applySortAndRender();
    searchInput.focus();
});

let refreshSuccessTimer = null;
async function triggerRefreshWithFeedback() {
    if (!refreshBtn) return loadData(currentDir, currentMode);
    _allVideosSearchCache = null;
    if (refreshSuccessTimer) {
        clearTimeout(refreshSuccessTimer);
        refreshSuccessTimer = null;
    }
    const lbl = refreshBtn.querySelector('.refresh-label');
    refreshBtn.classList.remove('is-success');
    refreshBtn.classList.add('is-loading');
    await loadData(currentDir, currentMode);
    if (typeof syncProgressFromNas === 'function') {
        syncProgressFromNas(true);
    }
    refreshBtn.classList.remove('is-loading');
    refreshBtn.classList.add('is-success');
    if (lbl) lbl.textContent = '완료';
    refreshSuccessTimer = setTimeout(() => {
        refreshBtn.classList.remove('is-success');
        if (lbl) lbl.textContent = '새로고침';
        refreshSuccessTimer = null;
    }, 1200);
}
refreshBtn.addEventListener('click', () => triggerRefreshWithFeedback());

let toastTimer = null;
function showToast(msg, duration = 2500) {
    if (!toastEl) return;
    const wasVisible = toastEl.classList.contains('show');
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (wasVisible) {
        toastEl.classList.remove('toast-morph');
        void toastEl.offsetWidth;
        toastEl.classList.add('toast-morph');
    }
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastEl.classList.remove('show', 'toast-morph');
        toastTimer = null;
    }, duration);
}

function animateRollingValue(el, newText, direction = 'up') {
    if (!el) return;
    el.textContent = newText;
    const cls = direction === 'down' ? 'num-roll-down' : 'num-roll-up';
    el.classList.remove('num-roll-up', 'num-roll-down');
    void el.offsetWidth;
    el.classList.add(cls);
}

const _HTML_CHARS = /[&<>"']/;
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const str = String(text);
    if (!_HTML_CHARS.test(str)) return str;
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// BUG-6: encodeURIComponent deliberately does not encode ' (apostrophe), which
// would break onclick="openFolder('value')" when the path contains one.
// pathEncode adds that missing step so all filesystem paths are safe in onclick attrs.
function pathEncode(path) {
    return encodeURIComponent(path || '').replace(/'/g, '%27');
}

window.addEventListener('resize', () => {
    if (!playerModal.classList.contains('active')) return;
    const margin = getModalViewportMargin();
    if (modalDialog) {
        if (isMinimized) {
            const mw = Math.min(340, window.innerWidth - margin * 2);
            modalDialog.style.width = `${mw}px`;
            modalDialog.style.height = '';
        } else if (window.innerWidth <= 640) {
            modalDialog.style.width = '';
            modalDialog.style.height = '';
        } else {
            const maxW = window.innerWidth - margin * 2;
            const maxH = window.innerHeight - margin * 2;
            if (modalDialog.style.width && modalDialog.offsetWidth > maxW) {
                modalDialog.style.width = `${maxW}px`;
            }
            if (modalDialog.style.height && modalDialog.offsetHeight > maxH) {
                modalDialog.style.height = `${maxH}px`;
            }
        }
    }
    // Clamp dialog position to keep it on screen
    if (hasCustomPosition && modalDialog) {
        const rect = modalDialog.getBoundingClientRect();
        const maxLeft = Math.max(margin, window.innerWidth - modalDialog.offsetWidth - margin);
        const maxTop = Math.max(margin, window.innerHeight - modalDialog.offsetHeight - margin);
        modalDialog.style.left = `${Math.max(margin, Math.min(Math.round(rect.left), maxLeft))}px`;
        modalDialog.style.top = `${Math.max(margin, Math.min(Math.round(rect.top), maxTop))}px`;
    } else {
        centerModalDialog();
    }
    if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
});

// Persist video volume & mute state across sessions per device
const VOLUME_STATE_KEY = 'mycloud_volume_state_v1';
(function initVolumePersistence() {
    if (!videoPlayer) return;
    try {
        const raw = safeGetItem(VOLUME_STATE_KEY, '');
        if (raw) {
            const st = JSON.parse(raw);
            if (st && typeof st.v === 'number' && isFinite(st.v) && st.v >= 0 && st.v <= 1) {
                videoPlayer.volume = st.v;
            }
            if (st && typeof st.m === 'boolean') {
                videoPlayer.muted = st.m;
            }
        }
    } catch (e) {}
    videoPlayer.addEventListener('volumechange', () => {
        try {
            safeSetItem(VOLUME_STATE_KEY, JSON.stringify({
                v: Math.round(videoPlayer.volume * 100) / 100,
                m: !!videoPlayer.muted
            }));
        } catch (e) {}
    });
})();

// Browser Back Button & Mobile Swipe-Back Navigation
window.addEventListener('popstate', (e) => {
    if (_isInternalHistoryBack) {
        _isInternalHistoryBack = false;
        return;
    }
    const settingsModalEl = document.getElementById('settings-modal');
    if (settingsModalEl && settingsModalEl.classList.contains('active')) {
        const closeBtn = document.getElementById('close-settings-btn');
        if (closeBtn) closeBtn.click();
        else settingsModalEl.classList.remove('active');
        pushNavHistoryState(currentMode, currentDir, !!(playerModal && playerModal.classList.contains('active')));
        return;
    }
    if (isIosPseudoFullscreen) {
        setIosPseudoFullscreen(false);
        pushNavHistoryState(currentMode, currentDir, true);
        return;
    }
    if (playerModal && playerModal.classList.contains('active')) {
        closePlayer(true);
        return;
    }
    if (e.state && e.state.mcNav) {
        loadData(e.state.dir || '', e.state.mode || 'folder', true);
    }
});

document.addEventListener('DOMContentLoaded', async () => {
    applySubtitleStyle();
    setLayoutMode(currentLayout);
    try {
        history.replaceState({ mcNav: true, mode: currentMode, dir: currentDir, playerOpen: false }, '');
    } catch (e) {}

    // Check for auto-open video param from WebExplorer or direct link (e.g. ?open=Path/To/Video.mkv)
    const urlParams = new URLSearchParams(window.location.search);
    const targetVideoRel = urlParams.get('open') || urlParams.get('video');

    if (targetVideoRel) {
        // Find parent folder of the video to load context
        let decodedRel = targetVideoRel;
        try { decodedRel = decodeURIComponent(targetVideoRel); } catch (e) {}
        let cleanPath = decodedRel.replace(/\\/g, '/').replace(/^\/+/, '');
        if (cleanPath.startsWith('Public/')) {
            cleanPath = cleanPath.substring(7);
        }
        const lastSlash = cleanPath.lastIndexOf('/');
        const parentDir = lastSlash !== -1 ? cleanPath.substring(0, lastSlash) : '';

        await loadData(parentDir, 'folder');

        // Locate and open the requested video immediately
        const found = currentVideos.find(v => v.rel_path === cleanPath || v.rel_path.endsWith('/' + cleanPath) || cleanPath.endsWith('/' + v.rel_path) || v.name === cleanPath);
        if (found) {
            openPlayer(encodeURIComponent(found.rel_path));
        } else {
            // If not found in parent folder, try searching in all mode
            await loadData('', 'all');
            const foundAll = currentVideos.find(v => v.rel_path === cleanPath || v.rel_path.endsWith('/' + cleanPath) || cleanPath.endsWith('/' + v.rel_path) || v.name === cleanPath);
            if (foundAll) {
                openPlayer(encodeURIComponent(foundAll.rel_path));
            }
        }
    } else {
        loadData('', 'folder');
    }
});


// -------------------------------------------------------------
// Playback Speed Controller
// -------------------------------------------------------------
const btnVideoSpeed = document.getElementById('btn-video-speed');
const videoSpeedText = document.getElementById('video-speed-text');
const SPEED_STEPS = [0.75, 1.0, 1.25, 1.5, 2.0];
let currentSpeedIndex = 1; // Default 1.0x

function setVideoSpeed(speed) {
    if (!videoPlayer) return;
    const prevSpeed = videoPlayer.playbackRate || 1.0;
    videoPlayer.playbackRate = speed;
    if (videoSpeedText) {
        animateRollingValue(videoSpeedText, `${speed.toFixed(speed % 1 === 0 ? 1 : 2)}x`, speed >= prevSpeed ? 'up' : 'down');
    }
    showToast(`재생 배속: ${speed}x`);
}

function cycleVideoSpeed() {
    currentSpeedIndex = (currentSpeedIndex + 1) % SPEED_STEPS.length;
    setVideoSpeed(SPEED_STEPS[currentSpeedIndex]);
}

if (btnVideoSpeed) {
    btnVideoSpeed.addEventListener('click', cycleVideoSpeed);
}

// Center Transport Play / Pause Button (between Prev and Next)
const playPauseBtn = document.getElementById('play-pause-btn');
const TRANSPORT_PLAY_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="margin-left:2px;"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
const TRANSPORT_PAUSE_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"></rect><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"></rect></svg>';
function syncPlayPauseBtnUI() {
    if (!playPauseBtn || !videoPlayer) return;
    const isPlaying = !videoPlayer.paused && !videoPlayer.ended;
    playPauseBtn.innerHTML = isPlaying ? TRANSPORT_PAUSE_SVG : TRANSPORT_PLAY_SVG;
    playPauseBtn.title = isPlaying ? '일시정지 (단축키: Space)' : '재생 (단축키: Space)';
    playPauseBtn.classList.toggle('is-playing', isPlaying);
}
if (playPauseBtn && videoPlayer) {
    playPauseBtn.addEventListener('click', () => {
        if (videoPlayer.paused || videoPlayer.ended) {
            videoPlayer.play().catch(() => {});
        } else {
            videoPlayer.pause();
        }
    });
    videoPlayer.addEventListener('play', syncPlayPauseBtnUI);
    videoPlayer.addEventListener('pause', syncPlayPauseBtnUI);
    videoPlayer.addEventListener('ended', syncPlayPauseBtnUI);
    syncPlayPauseBtnUI();
}

// -------------------------------------------------------------
// MediaSession API Integration (Lockscreen & Bluetooth Headset Control)
// -------------------------------------------------------------
function updateMediaSessionPosition() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState || !videoPlayer) return;
    try {
        if (videoPlayer.duration && isFinite(videoPlayer.duration) && videoPlayer.duration > 0) {
            navigator.mediaSession.setPositionState({
                duration: videoPlayer.duration,
                playbackRate: videoPlayer.playbackRate || 1.0,
                position: Math.min(Math.max(videoPlayer.currentTime || 0, 0), videoPlayer.duration)
            });
        }
    } catch (e) {}
}

function setupMediaSession(video) {
    if (!('mediaSession' in navigator)) return;
    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: video.name,
            artist: 'MyCloud Media Player',
            album: video.folder || 'Public'
        });
        navigator.mediaSession.playbackState = 'playing';

        navigator.mediaSession.setActionHandler('play', () => { if (videoPlayer) videoPlayer.play(); });
        navigator.mediaSession.setActionHandler('pause', () => { if (videoPlayer) videoPlayer.pause(); });
        navigator.mediaSession.setActionHandler('previoustrack', () => playPrevVideo());
        navigator.mediaSession.setActionHandler('nexttrack', () => playNextVideo());
        navigator.mediaSession.setActionHandler('seekbackward', (details) => {
            if (!videoPlayer) return;
            const skipTime = details.seekOffset || 10;
            videoPlayer.currentTime = Math.max(videoPlayer.currentTime - skipTime, 0);
            updateMediaSessionPosition();
        });
        navigator.mediaSession.setActionHandler('seekforward', (details) => {
            if (!videoPlayer) return;
            const skipTime = details.seekOffset || 10;
            const maxTime = (videoPlayer.duration && isFinite(videoPlayer.duration) && videoPlayer.duration > 0)
                ? videoPlayer.duration
                : Infinity;
            videoPlayer.currentTime = Math.min(videoPlayer.currentTime + skipTime, maxTime);
            updateMediaSessionPosition();
        });
        try {
            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (!videoPlayer || details.seekTime == null) return;
                videoPlayer.currentTime = details.seekTime;
                updateMediaSessionPosition();
            });
        } catch (e) {}
        updateMediaSessionPosition();
    } catch (e) {}
}

// Center Play/Pause ripple flash indicator (module-scoped for click + Space key)
const playPauseFlashEl = document.getElementById('play-pause-flash');
let playPauseFlashTimer = null;
function showPlayPauseFlash(isNowPaused) {
    if (!playPauseFlashEl) return;
    playPauseFlashEl.innerHTML = isNowPaused
        ? '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"></rect><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"></rect></svg>'
        : '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" style="margin-left:3px;"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
    playPauseFlashEl.classList.remove('flash');
    void playPauseFlashEl.offsetWidth;
    playPauseFlashEl.classList.add('flash');
    if (playPauseFlashTimer) clearTimeout(playPauseFlashTimer);
    playPauseFlashTimer = setTimeout(() => {
        playPauseFlashEl.classList.remove('flash');
        playPauseFlashTimer = null;
    }, 560);
}

if (videoPlayer) {
    videoPlayer.addEventListener('error', () => {
        if (!videoPlayer.getAttribute('src') || videoPlayer.src === window.location.href) return;
        const err = videoPlayer.error;
        // Automatic fallback to On-Demand Real-Time HLS Remuxing when direct MKV playback fails
        if (activeVideo && (activeVideo.ext || '').toLowerCase() === 'mkv' && !isHlsRemuxActive && !hlsAutoFallbackAttempted) {
            hlsAutoFallbackAttempted = true;
            showToast('MKV 직접 재생 미지원 — 실시간 HLS 리먹싱으로 자동 전환합니다...', 3500);
            attachVideoSource(activeVideo, true, videoPlayer.currentTime || 0);
            return;
        }
        let msg = '동영상 재생 중 오류가 발생했습니다.';
        if (err) {
            if (err.code === 4) {
                msg = '브라우저에서 지원하지 않는 비디오 코덱(HEVC/H.265 등)이거나 파일을 찾을 수 없습니다.';
            } else if (err.code === 3) {
                msg = '비디오 디코딩 중 오류가 발생했습니다.';
            } else if (err.code === 2) {
                msg = '네트워크 전송 오류로 비디오를 불러올 수 없습니다.';
            }
        }
        showToast(msg, 5000);
    });

    let lastMsPosUpdate = 0;
    videoPlayer.addEventListener('play', () => {
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
        updateMediaSessionPosition();
    });
    videoPlayer.addEventListener('pause', () => {
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        updateMediaSessionPosition();
    });
    videoPlayer.addEventListener('timeupdate', () => {
        const now = Date.now();
        if (now - lastMsPosUpdate > 1000) {
            lastMsPosUpdate = now;
            updateMediaSessionPosition();
        }
    });
    videoPlayer.addEventListener('seeked', updateMediaSessionPosition);
    videoPlayer.addEventListener('ratechange', updateMediaSessionPosition);
    videoPlayer.addEventListener('loadedmetadata', updateMediaSessionPosition);
    
    // Distinguish ASS desktop mode vs normal video / mobile touch devices:
    // - On mobile/touch (iOS Safari, Android Chrome), the native <video controls>
    //   Play/Pause button sits in the CENTER of the video, so intercepting clicks
    //   there conflicts with native playback. Never intercept on touch devices.
    // - On non-ASS videos on desktop Chrome/Edge/Firefox, native <video controls>
    //   already handles play/pause natively; only desktop Safari needs a sync click toggle.
    // - On desktop when JASSUB ASS is active (controlsList="nofullscreen"), use the
    //   double-toggle-safe check + center ripple flash.
    let surfaceClickToggleTimer = null;
    videoPlayer.addEventListener('click', (e) => {
        if (e.target !== videoPlayer) return;
        const isTouchUi = isIOSDevice() || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        if (isTouchUi) return;

        const rect = videoPlayer.getBoundingClientRect();
        if (rect.height > 90 && (e.clientY - rect.top) > rect.height - 54) return;

        const ua = navigator.userAgent || '';
        const isDesktopSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
        const assActive = (typeof isJassubActive !== 'undefined' && isJassubActive);

        if (!assActive && !isDesktopSafari) {
            // Normal video on desktop Chrome/Edge/Firefox: let native <video controls>
            // handle play/pause completely untouched.
            return;
        }

        if (e.detail >= 2) {
            if (surfaceClickToggleTimer) {
                clearTimeout(surfaceClickToggleTimer);
                surfaceClickToggleTimer = null;
            }
            return;
        }

        if (isDesktopSafari && !assActive) {
            e.preventDefault();
            if (videoPlayer.paused) {
                videoPlayer.play().catch(() => {});
                showPlayPauseFlash(false);
            } else {
                videoPlayer.pause();
                showPlayPauseFlash(true);
            }
            return;
        }

        // Desktop ASS active mode
        const wasPaused = videoPlayer.paused;
        if (surfaceClickToggleTimer) clearTimeout(surfaceClickToggleTimer);
        surfaceClickToggleTimer = setTimeout(() => {
            surfaceClickToggleTimer = null;
            if (!videoPlayer) return;
            if (videoPlayer.paused === wasPaused) {
                if (wasPaused) {
                    videoPlayer.play().catch(() => {});
                    showPlayPauseFlash(false);
                } else {
                    videoPlayer.pause();
                    showPlayPauseFlash(true);
                }
            } else {
                showPlayPauseFlash(videoPlayer.paused);
            }
        }, 40);
    });
}

