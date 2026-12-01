// MyCloud Media Player - Module 6/6: Motion UI, NAS Watch Progress Sync, Playback Tools & PWA
// =========================================================================
// 10. DesignBookmark Motion: Segmented Control Spring Sliding Pill
// =========================================================================
(function initSegmentedControls() {
    const groups = document.querySelectorAll('.view-mode-toggle, .layout-toggle, .meta-toggle');
    if (!groups || groups.length === 0) return;

    const updaters = [];

    groups.forEach(group => {
        const pill = document.createElement('span');
        pill.className = 'seg-pill no-anim';
        pill.setAttribute('aria-hidden', 'true');
        group.insertBefore(pill, group.firstChild);
        group.classList.add('has-seg-pill');

        const updatePill = (instant = false) => {
            const activeBtn = group.querySelector('button.active');
            if (!activeBtn) {
                pill.style.opacity = '0';
                return;
            }
            const left = activeBtn.offsetLeft;
            const width = activeBtn.offsetWidth;
            if (width <= 0) return;
            if (instant) {
                pill.classList.add('no-anim');
            } else {
                pill.classList.remove('no-anim');
            }
            pill.style.opacity = '1';
            pill.style.width = `${width}px`;
            pill.style.transform = `translate3d(${left}px, 0, 0)`;
            if (instant) {
                void pill.offsetWidth;
                pill.classList.remove('no-anim');
            }
        };

        updaters.push(updatePill);

        const mo = new MutationObserver(() => updatePill(false));
        group.querySelectorAll('button').forEach(btn => {
            mo.observe(btn, { attributes: true, attributeFilter: ['class'] });
        });

        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(() => updatePill(true));
            ro.observe(group);
        }
    });

    const syncAllInstant = () => updaters.forEach(fn => fn(true));
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(syncAllInstant));
    } else {
        requestAnimationFrame(syncAllInstant);
    }
    window.addEventListener('load', syncAllInstant);
    window.addEventListener('resize', syncAllInstant);
})();

// =========================================================================
// 11. DesignBookmark Motion: Pull-to-Refresh (Mobile) & Command Palette (Ctrl+K)
// =========================================================================
(function initPullToRefresh() {
    const ptrEl = document.getElementById('ptr-indicator');
    const ptrText = document.getElementById('ptr-text');
    const ptrArrow = ptrEl ? ptrEl.querySelector('.ptr-arrow') : null;
    if (!ptrEl) return;

    let startY = 0;
    let pulling = false;
    let triggered = false;
    let isRefreshing = false;

    const hasOpenModal = () => {
        const pm = document.getElementById('player-modal');
        const sm = document.getElementById('settings-modal');
        return (pm && pm.classList.contains('active')) ||
               (sm && sm.classList.contains('active'));
    };

    window.addEventListener('touchstart', (e) => {
        if (isRefreshing || hasOpenModal() || window.scrollY > 2 || e.touches.length !== 1) return;
        startY = e.touches[0].clientY;
        pulling = true;
        triggered = false;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (!pulling || isRefreshing || e.touches.length !== 1) return;
        if (window.scrollY > 2) {
            pulling = false;
            return;
        }
        const dy = e.touches[0].clientY - startY;
        if (dy <= 8) {
            ptrEl.style.opacity = '0';
            return;
        }
        const pullDist = Math.min(76, dy * 0.45);
        triggered = pullDist >= 52;
        ptrEl.classList.add('pulling');
        ptrEl.classList.toggle('ready', triggered);
        ptrEl.style.opacity = String(Math.min(1, pullDist / 36));
        ptrEl.style.transform = `translate(-50%, ${Math.round(pullDist - 42)}px) scale(${(0.92 + Math.min(0.08, pullDist / 700)).toFixed(3)})`;
        if (ptrArrow) ptrArrow.style.transform = triggered ? 'rotate(180deg)' : `rotate(${Math.round(Math.min(180, pullDist * 2.5))}deg)`;
        if (ptrText) ptrText.textContent = triggered ? '놓으면 새로고침' : '당겨서 새로고침';
    }, { passive: true });

    const finishPull = async () => {
        if (!pulling) return;
        pulling = false;
        ptrEl.classList.remove('pulling');
        if (triggered && !isRefreshing) {
            isRefreshing = true;
            ptrEl.classList.add('refreshing');
            ptrEl.style.opacity = '1';
            ptrEl.style.transform = 'translate(-50%, 14px) scale(1)';
            if (ptrText) ptrText.textContent = '새로고침 중...';
            try {
                await triggerRefreshWithFeedback();
            } finally {
                isRefreshing = false;
                ptrEl.classList.remove('refreshing', 'ready');
                ptrEl.style.opacity = '0';
                ptrEl.style.transform = 'translate(-50%, -56px) scale(0.9)';
                if (ptrArrow) ptrArrow.style.transform = '';
            }
        } else {
            ptrEl.classList.remove('ready');
            ptrEl.style.opacity = '0';
            ptrEl.style.transform = 'translate(-50%, -56px) scale(0.9)';
            if (ptrArrow) ptrArrow.style.transform = '';
        }
    };

    window.addEventListener('touchend', finishPull, { passive: true });
    window.addEventListener('touchcancel', finishPull, { passive: true });
})();

// Ctrl/Cmd + K focuses the single unified top search bar
window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (searchInput) {
            searchInput.focus();
            searchInput.select();
        }
    }
});

// =========================================================================
// 12. Watch Progress & Resume Playback (Zero-Server LocalStorage LRU)
// =========================================================================
const WATCH_PROGRESS_KEY = 'mycloud_watch_progress_v1';
const RESUME_ENABLED_KEY = 'mycloud_resume_enabled_v1';
const WATCH_PROGRESS_MAX = 300;
let _resumeFeatureEnabled = safeGetItem(RESUME_ENABLED_KEY, 'true') !== 'false';
function isResumeFeatureEnabled() {
    return _resumeFeatureEnabled;
}
let _watchProgressMap = null;
let _lastProgressSaveAt = 0;
let _lastServerSyncAt = 0;
let _resumeBannerTimer = null;

const _localDirtyProgressKeys = new Set();

function pushProgressToNas(payload, useBeacon = false) {
    try {
        const body = JSON.stringify(payload);
        if (payload && payload.key) _localDirtyProgressKeys.add(payload.key);
        if (useBeacon && navigator.sendBeacon) {
            navigator.sendBeacon('api.php?action=progress_set', new Blob([body], { type: 'application/json' }));
            if (payload && payload.key) {
                const k = payload.key;
                setTimeout(() => _localDirtyProgressKeys.delete(k), 1500);
            }
            return;
        }
        fetch('api.php?action=progress_set', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: body,
            keepalive: true
        }).then(() => {
            if (payload && payload.key) _localDirtyProgressKeys.delete(payload.key);
        }).catch(() => {});
    } catch (e) {}
}

let _lastNasFetchAt = 0;
async function syncProgressFromNas(force = false) {
    const now = Date.now();
    if (!force && (now - _lastNasFetchAt) < 3000) return;
    _lastNasFetchAt = now;
    try {
        const resp = await fetch('api.php?action=progress_get', { cache: 'no-store' });
        if (!resp.ok) return;
        const data = await resp.json();
        if (!data || !data.success || !data.progress || typeof data.progress !== 'object') return;
        const srvMap = data.progress;
        const localMap = loadWatchProgressMap();
        const prevJson = JSON.stringify(localMap);
        // Use NAS server store as source of truth, keeping only in-flight local writes
        // made by THIS device.
        const nextMap = {};
        Object.keys(srvMap).forEach(k => {
            if (srvMap[k] && typeof srvMap[k] === 'object') {
                nextMap[k] = srvMap[k];
            }
        });
        _localDirtyProgressKeys.forEach(k => {
            const loc = localMap[k];
            const srv = nextMap[k];
            if (loc && (!srv || (loc.u || 0) > (srv.u || 0))) {
                nextMap[k] = loc;
            }
        });
        _watchProgressMap = nextMap;
        if (JSON.stringify(nextMap) !== prevJson) {
            persistWatchProgressMap();
            applySortAndRender();
        } else if (typeof renderContinueWatchingBar === 'function') {
            renderContinueWatchingBar();
        }
    } catch (e) {}
}

function formatShortClock(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = n => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function loadWatchProgressMap() {
    if (_watchProgressMap) return _watchProgressMap;
    try {
        const raw = localStorage.getItem(WATCH_PROGRESS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        _watchProgressMap = (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
        _watchProgressMap = {};
    }
    return _watchProgressMap;
}

function persistWatchProgressMap() {
    if (!_watchProgressMap) return;
    try {
        const keys = Object.keys(_watchProgressMap);
        if (keys.length > WATCH_PROGRESS_MAX) {
            keys.sort((a, b) => ((_watchProgressMap[a] && _watchProgressMap[a].u) || 0) - ((_watchProgressMap[b] && _watchProgressMap[b].u) || 0));
            const removeCount = keys.length - WATCH_PROGRESS_MAX;
            for (let i = 0; i < removeCount; i++) {
                delete _watchProgressMap[keys[i]];
            }
        }
        localStorage.setItem(WATCH_PROGRESS_KEY, JSON.stringify(_watchProgressMap));
    } catch (e) {}
}

function getWatchProgress(relPath) {
    if (!relPath) return null;
    const map = loadWatchProgressMap();
    return map[relPath] || null;
}

function saveCurrentWatchProgress(force = false) {
    if (!_resumeFeatureEnabled) return;
    if (!activeVideo || !videoPlayer) return;
    const now = Date.now();
    if (!force && (now - _lastProgressSaveAt) < 4500) return;
    const cur = videoPlayer.currentTime;
    const dur = videoPlayer.duration;
    if (!isFinite(cur) || !isFinite(dur) || dur < 15) return;
    _lastProgressSaveAt = now;

    const map = loadWatchProgressMap();
    const key = activeVideo.rel_path;
    const nearEnd = (cur / dur >= 0.95) || (dur > 60 && (dur - cur) <= 20);
    let entry = null;
    if (nearEnd) {
        entry = { t: 0, d: Math.floor(dur), done: true, u: now };
        map[key] = entry;
        persistWatchProgressMap();
    } else if (cur >= 10) {
        entry = { t: Math.floor(cur), d: Math.floor(dur), done: false, u: now };
        map[key] = entry;
        persistWatchProgressMap();
    }
    if (entry && (force || (now - _lastServerSyncAt) >= 15000)) {
        _lastServerSyncAt = now;
        pushProgressToNas({ key: key, entry: entry }, force === 'beacon');
    }
}

function hideResumeBanner() {
    const banner = document.getElementById('resume-banner');
    if (_resumeBannerTimer) {
        clearTimeout(_resumeBannerTimer);
        _resumeBannerTimer = null;
    }
    if (banner) {
        banner.classList.remove('show');
        banner.style.display = 'none';
    }
}

function showResumeBanner(sec) {
    const banner = document.getElementById('resume-banner');
    const txt = document.getElementById('resume-banner-text');
    if (!banner || !txt) return;
    txt.textContent = `${formatShortClock(sec)}부터 이어보기`;
    banner.style.display = 'inline-flex';
    requestAnimationFrame(() => banner.classList.add('show'));
    if (_resumeBannerTimer) clearTimeout(_resumeBannerTimer);
    _resumeBannerTimer = setTimeout(() => {
        banner.classList.remove('show');
        setTimeout(() => {
            if (!banner.classList.contains('show')) banner.style.display = 'none';
        }, 280);
    }, 5500);
}

function markActiveVideoCompleted() {
    if (!_resumeFeatureEnabled) return;
    if (!activeVideo || !videoPlayer) return;
    const dur = (isFinite(videoPlayer.duration) && videoPlayer.duration > 0)
        ? Math.floor(videoPlayer.duration)
        : ((getWatchProgress(activeVideo.rel_path) && getWatchProgress(activeVideo.rel_path).d) || 0);
    const entry = { t: 0, d: dur, done: true, u: Date.now() };
    const map = loadWatchProgressMap();
    map[activeVideo.rel_path] = entry;
    persistWatchProgressMap();
    pushProgressToNas({ key: activeVideo.rel_path, entry: entry });
}

(function initWatchProgressHooks() {
    const restartBtn = document.getElementById('btn-restart-video');
    if (restartBtn) {
        restartBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (videoPlayer) {
                try { videoPlayer.currentTime = 0; } catch (err) {}
                videoPlayer.play().catch(() => {});
            }
            if (activeVideo) {
                const map = loadWatchProgressMap();
                delete map[activeVideo.rel_path];
                persistWatchProgressMap();
                pushProgressToNas({ delete: activeVideo.rel_path });
            }
            hideResumeBanner();
            showToast('처음(00:00)부터 재생합니다.');
        });
    }
    if (videoPlayer) {
        videoPlayer.addEventListener('timeupdate', () => saveCurrentWatchProgress(false));
        videoPlayer.addEventListener('pause', () => saveCurrentWatchProgress(true));
        videoPlayer.addEventListener('seeked', () => saveCurrentWatchProgress(true));
    }
    window.addEventListener('pagehide', () => saveCurrentWatchProgress('beacon'));
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            saveCurrentWatchProgress('beacon');
        } else if (document.visibilityState === 'visible') {
            syncProgressFromNas(false);
        }
    });
    window.addEventListener('focus', () => {
        if (!activeVideo) syncProgressFromNas(false);
    });
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => syncProgressFromNas(true));
    } else {
        syncProgressFromNas(true);
    }
})();

// =========================================================================
// 14. Continue Watching Strip, Mobile Double-Tap ±10s, +85s OP Skip,
//     Multi-Audio Selector & Media Info Popover
// =========================================================================
const CW_COLLAPSED_KEY = 'mycloud_cw_collapsed_v1';

function renderContinueWatchingBar() {
    const bar = document.getElementById('continue-watching-bar');
    const strip = document.getElementById('cw-strip');
    const toggleBtn = document.getElementById('btn-cw-toggle');
    if (!bar || !strip) return;

    const isSearching = !!(searchInput && searchInput.value.trim());
    // Show ONLY when feature enabled and on Public root home screen
    if (!_resumeFeatureEnabled || currentMode !== 'folder' || currentDir !== '' || isSearching) {
        bar.style.display = 'none';
        return;
    }

    const map = loadWatchProgressMap();
    const items = Object.keys(map)
        .map(k => ({ rel: k, data: map[k] }))
        .filter(x => x.data && !x.data.done && x.data.t >= 10 && x.data.d > 0)
        .sort((a, b) => (b.data.u || 0) - (a.data.u || 0))
        .slice(0, 8);

    if (items.length === 0) {
        bar.style.display = 'none';
        return;
    }

    const collapsed = safeGetItem(CW_COLLAPSED_KEY, 'false') === 'true';
    bar.classList.toggle('collapsed', collapsed);
    if (toggleBtn) toggleBtn.textContent = collapsed ? `펼치기 (${items.length})` : '접기';
    bar.style.display = 'block';

    strip.innerHTML = '';
    items.forEach(({ rel, data }) => {
        const fname = rel.split('/').pop() || rel;
        const pct = Math.min(99, Math.max(2, Math.round((data.t / data.d) * 100)));
        const card = document.createElement('div');
        card.className = 'cw-card';
        card.title = rel;
        card.innerHTML = `
            <span class="cw-play-dot" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="margin-left:1px;"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
            </span>
            <div class="cw-card-body">
                <div class="cw-card-name">${escapeHtml(fname)}</div>
                <div class="cw-card-meta">${formatShortClock(data.t)} <span class="cw-meta-sep">/</span> ${formatShortClock(data.d)}</div>
            </div>
            <button type="button" class="cw-card-del" title="이어보기에서 제거" aria-label="이어보기에서 제거">&times;</button>
            <div class="cw-progress-track"><div class="cw-progress-fill" style="width:${pct}%;"></div></div>
        `;
        card.querySelector('.cw-card-del').addEventListener('click', (e) => {
            e.stopPropagation();
            const m = loadWatchProgressMap();
            delete m[rel];
            persistWatchProgressMap();
            pushProgressToNas({ delete: rel });
            applySortAndRender();
        });
        card.addEventListener('click', async () => {
            const allList = await ensureAllVideosSearchIndex();
            const found = (allList || []).find(v => v.rel_path === rel);
            if (found) {
                openPlayer(encodeURIComponent(found.rel_path));
            } else {
                showToast('파일을 찾을 수 없습니다 (이동 또는 삭제됨).');
            }
        });
        strip.appendChild(card);
    });
}

function updateAudioTrackSelector(tracks) {
    const grp = document.getElementById('audio-track-group');
    const sel = document.getElementById('audio-select');
    if (!grp || !sel) return;
    if (!Array.isArray(tracks) || tracks.length < 2) {
        grp.style.display = 'none';
        sel.innerHTML = '';
        return;
    }
    sel.innerHTML = '';
    tracks.forEach((tr, i) => {
        const opt = document.createElement('option');
        opt.value = String(tr.track_number || (i + 1));
        opt.textContent = tr.label || `오디오 #${i + 1}`;
        sel.appendChild(opt);
    });
    if (activeAudioTrackNum > 0) {
        sel.value = String(activeAudioTrackNum);
    }
    grp.style.display = 'flex';
}

(function initEnhancedPlayerControls() {
    const cwToggle = document.getElementById('btn-cw-toggle');
    if (cwToggle) {
        cwToggle.addEventListener('click', () => {
            const next = !(safeGetItem(CW_COLLAPSED_KEY, 'false') === 'true');
            safeSetItem(CW_COLLAPSED_KEY, next ? 'true' : 'false');
            renderContinueWatchingBar();
        });
    }

    // Aspect Ratio Fill Toggle (contain <-> cover, hotkey: Z)
    const aspectFillBtn = document.getElementById('btn-aspect-fill');
    window.isAspectFill = false;
    window.setAspectFill = function(enable, silent = false) {
        window.isAspectFill = !!enable;
        if (videoWrapper) videoWrapper.classList.toggle('aspect-fill', window.isAspectFill);
        if (aspectFillBtn) {
            aspectFillBtn.textContent = window.isAspectFill ? '꽉 채우기' : '원본 비율';
            aspectFillBtn.classList.toggle('is-active-pill', window.isAspectFill);
        }
        if (typeof resizeJassubIfActive === 'function') resizeJassubIfActive();
        if (!silent) {
            showToast(window.isAspectFill ? '화면 비율: 꽉 채우기' : '화면 비율: 원본 비율');
        }
    };
    window.toggleAspectFill = function() {
        window.setAspectFill(!window.isAspectFill, false);
    };
    if (aspectFillBtn) {
        aspectFillBtn.addEventListener('click', () => window.toggleAspectFill());
    }

    // Sleep Timer (Off -> 15m -> 30m -> 60m -> End of Episode -> Off)
    const SLEEP_MODES = ['off', '15', '30', '60', 'end'];
    const sleepTimerBtn = document.getElementById('btn-sleep-timer');
    let sleepTimerId = null;
    let sleepTickId = null;
    let sleepEndAt = 0;
    window.sleepTimerMode = 'off';

    function updateSleepBtnUI() {
        if (!sleepTimerBtn) return;
        const m = window.sleepTimerMode;
        if (m === 'off') {
            sleepTimerBtn.textContent = '꺼짐';
            sleepTimerBtn.classList.remove('is-active-pill');
        } else if (m === 'end') {
            sleepTimerBtn.textContent = '이번 화 끝';
            sleepTimerBtn.classList.add('is-active-pill');
        } else {
            const remMin = Math.max(1, Math.ceil((sleepEndAt - Date.now()) / 60000));
            sleepTimerBtn.textContent = `${remMin}분 후`;
            sleepTimerBtn.classList.add('is-active-pill');
        }
    }

    window.resetSleepTimer = function(showNotice = false) {
        if (sleepTimerId) { clearTimeout(sleepTimerId); sleepTimerId = null; }
        if (sleepTickId) { clearInterval(sleepTickId); sleepTickId = null; }
        sleepEndAt = 0;
        window.sleepTimerMode = 'off';
        updateSleepBtnUI();
        if (showNotice) showToast('취침 타이머 해제');
    };

    function cycleSleepTimer() {
        const curIdx = SLEEP_MODES.indexOf(window.sleepTimerMode);
        const nextMode = SLEEP_MODES[(curIdx + 1) % SLEEP_MODES.length];
        window.resetSleepTimer(false);
        window.sleepTimerMode = nextMode;
        if (nextMode === 'off') {
            updateSleepBtnUI();
            showToast('취침 타이머 해제');
            return;
        }
        if (nextMode === 'end') {
            updateSleepBtnUI();
            showToast('취침 타이머: 이번 화 종료 시 정지');
            return;
        }
        const mins = parseInt(nextMode, 10);
        sleepEndAt = Date.now() + mins * 60000;
        updateSleepBtnUI();
        showToast(`취침 타이머: ${mins}분 후 정지`);
        sleepTickId = setInterval(updateSleepBtnUI, 30000);
        sleepTimerId = setTimeout(() => {
            window.resetSleepTimer(false);
            cancelUpNextCountdown();
            if (videoPlayer && !videoPlayer.paused) {
                videoPlayer.pause();
            }
            showToast('취침 타이머가 완료되어 재생을 일시정지했습니다.', 4000);
        }, mins * 60000);
    }

    if (sleepTimerBtn) {
        sleepTimerBtn.addEventListener('click', cycleSleepTimer);
    }

    // Resume / Continue Watching Feature Toggle
    const chkResumeEnabled = document.getElementById('setting-resume-enabled');
    if (chkResumeEnabled) {
        chkResumeEnabled.checked = _resumeFeatureEnabled;
        chkResumeEnabled.addEventListener('change', () => {
            _resumeFeatureEnabled = chkResumeEnabled.checked;
            safeSetItem(RESUME_ENABLED_KEY, _resumeFeatureEnabled ? 'true' : 'false');
            if (!_resumeFeatureEnabled && typeof hideResumeBanner === 'function') {
                hideResumeBanner();
            }
            if (_resumeFeatureEnabled) {
                syncProgressFromNas(true);
            }
            applySortAndRender();
            showToast(_resumeFeatureEnabled ? '이어보기 기능을 켰습니다.' : '이어보기 기능을 껐습니다.');
        });
    }

    // Clear All Watch History (Local + NAS Sync)
    const clearHistBtn = document.getElementById('btn-clear-watch-history');
    if (clearHistBtn) {
        clearHistBtn.addEventListener('click', async () => {
            const map = loadWatchProgressMap();
            const count = Object.keys(map || {}).length;
            if (count === 0) {
                showToast('초기화할 시청 기록이 없습니다.');
                return;
            }
            if (!window.confirm(`저장된 시청 기록 ${count}개를 모두 초기화할까요?\n(NAS와 연결된 모든 기기에서 삭제됩니다.)`)) {
                return;
            }
            _watchProgressMap = {};
            _localDirtyProgressKeys.clear();
            try { localStorage.removeItem(WATCH_PROGRESS_KEY); } catch (e) {}
            try {
                await fetch('api.php?action=progress_set', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ clear_all: true })
                });
            } catch (e) {}
            if (typeof hideResumeBanner === 'function') hideResumeBanner();
            applySortAndRender();
            if (typeof window.refreshSettingsMediaInfo === 'function') {
                window.refreshSettingsMediaInfo();
            }
            showToast('모든 시청 기록을 초기화했습니다.');
        });
    }

    // Multi-Audio track selector
    const audioSel = document.getElementById('audio-select');
    if (audioSel) {
        audioSel.addEventListener('change', () => {
            if (!activeVideo || !videoPlayer) return;
            const nextAudio = parseInt(audioSel.value, 10) || 0;
            activeAudioTrackNum = nextAudio;
            const pos = isFinite(videoPlayer.currentTime) ? videoPlayer.currentTime : 0;
            showToast('오디오 트랙 전환 중...');
            attachVideoSource(activeVideo, true, pos);
        });
    }

    // Mobile Double-Tap Left/Right ±10s Seek Gesture
    const rippleL = document.getElementById('seek-ripple-left');
    const rippleR = document.getElementById('seek-ripple-right');
    let lastTapTime = 0;
    let lastTapSide = '';
    let modalOpenedAt = 0;
    const rippleTimers = new WeakMap();

    function clearSeekRipples() {
        lastTapTime = 0;
        lastTapSide = '';
        [rippleL, rippleR].forEach(el => {
            if (!el) return;
            const prev = rippleTimers.get(el);
            if (prev) clearTimeout(prev);
            el.classList.remove('show');
        });
    }

    function flashSeekRipple(el) {
        if (!el) return;
        const prev = rippleTimers.get(el);
        if (prev) clearTimeout(prev);
        el.classList.remove('show');
        void el.offsetWidth;
        el.classList.add('show');
        const t = setTimeout(() => {
            el.classList.remove('show');
            rippleTimers.delete(el);
        }, 560);
        rippleTimers.set(el, t);
    }

    [rippleL, rippleR].forEach(el => {
        if (!el) return;
        el.addEventListener('animationend', () => {
            const prev = rippleTimers.get(el);
            if (prev) clearTimeout(prev);
            rippleTimers.delete(el);
            el.classList.remove('show');
        });
    });

    const playerModalEl = document.getElementById('player-modal');
    if (playerModalEl && typeof MutationObserver !== 'undefined') {
        new MutationObserver(() => {
            if (playerModalEl.classList.contains('active')) {
                modalOpenedAt = Date.now();
                clearSeekRipples();
            } else {
                clearSeekRipples();
            }
        }).observe(playerModalEl, { attributes: true, attributeFilter: ['class'] });
    }

    if (videoWrapper) {
        videoWrapper.addEventListener('touchend', (e) => {
            if (!videoPlayer || !e.changedTouches || e.changedTouches.length !== 1) return;
            if (Date.now() - modalOpenedAt < 380) return;
            if (e.target && e.target.closest && e.target.closest('button, .resume-banner, .media-info-popover, .upnext-card')) return;
            const touch = e.changedTouches[0];
            const rect = videoWrapper.getBoundingClientRect();
            const relY = touch.clientY - rect.top;
            if (rect.height > 90 && relY > rect.height - 56) return;
            const relX = (touch.clientX - rect.left) / Math.max(1, rect.width);
            const side = relX < 0.35 ? 'left' : (relX > 0.65 ? 'right' : '');
            if (!side) {
                lastTapTime = 0;
                return;
            }
            const now = Date.now();
            if (side === lastTapSide && (now - lastTapTime) < 300) {
                lastTapTime = 0;
                const delta = side === 'left' ? -10 : 10;
                const maxT = (videoPlayer.duration && isFinite(videoPlayer.duration)) ? videoPlayer.duration : Infinity;
                videoPlayer.currentTime = Math.min(maxT, Math.max(0, (videoPlayer.currentTime || 0) + delta));
                flashSeekRipple(side === 'left' ? rippleL : rippleR);
            } else {
                lastTapTime = now;
                lastTapSide = side;
            }
        }, { passive: true });
    }
})();

// =========================================================================
// 13. PWA Service Worker & Native Install Prompt (HTTPS / Localhost)
// =========================================================================
(function initPwaSupport() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
        });
    }
    const installBtn = document.getElementById('pwa-install-btn');
    let deferredInstallPrompt = null;

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (installBtn) installBtn.style.display = 'inline-flex';
    });

    if (installBtn) {
        installBtn.addEventListener('click', async () => {
            if (!deferredInstallPrompt) return;
            deferredInstallPrompt.prompt();
            try {
                const choice = await deferredInstallPrompt.userChoice;
                if (choice && choice.outcome === 'accepted') {
                    showToast('MyCloud Media Player 앱이 설치되었습니다.');
                }
            } catch (e) {}
            deferredInstallPrompt = null;
            installBtn.style.display = 'none';
        });
    }

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        if (installBtn) installBtn.style.display = 'none';
    });
})();
