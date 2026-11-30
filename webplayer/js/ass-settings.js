// MyCloud Media Player - Module 5/6: JASSUB (libass WASM) Renderer & Settings Modal
// =========================================================================
// 9. JASSUB (libass WebAssembly) ASS RENDERER & ON-DEMAND FONT FOLDER SETTINGS
// =========================================================================
const ASS_SETTINGS_KEY = 'mycloud_player_ass_settings_v1';
const rawAssMemoryCache = new Map();
let currentRawAssText = '';
let jassubInstance = null;
let isJassubActive = false;
let isAssMountPending = false;
let assMountToken = 0;
let cachedFontIndex = null;
let cachedFontIndexKey = '';

function cacheRawAssText(key, text) {
    if (!key || !text) return;
    if (rawAssMemoryCache.size >= 10 && !rawAssMemoryCache.has(key)) {
        const oldest = rawAssMemoryCache.keys().next().value;
        rawAssMemoryCache.delete(oldest);
    }
    rawAssMemoryCache.set(key, text);
}

function resizeJassubIfActive() {
    if (!jassubInstance || !isJassubActive) return;
    [120, 420].forEach(ms => {
        setTimeout(() => {
            if (jassubInstance && typeof jassubInstance.resize === 'function') {
                try { jassubInstance.resize(); } catch (e) {}
            }
        }, ms);
    });
}

function loadAssSettings() {
    try {
        const raw = localStorage.getItem(ASS_SETTINGS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    assEnabled: parsed.assEnabled !== false,
                    fallbackFont: typeof parsed.fallbackFont === 'string' ? parsed.fallbackFont : '',
                    fontFolders: Array.isArray(parsed.fontFolders)
                        ? parsed.fontFolders.filter(f => f && typeof f.path === 'string').map(f => ({
                            path: f.path.replace(/^\/+|\/+$/g, ''),
                            enabled: f.enabled !== false
                        }))
                        : []
                };
            }
        }
    } catch (e) {}
    return { assEnabled: true, fallbackFont: '', fontFolders: [] };
}

let assSettings = loadAssSettings();

function saveAssSettings() {
    try {
        localStorage.setItem(ASS_SETTINGS_KEY, JSON.stringify(assSettings));
    } catch (e) {}
    cachedFontIndex = null;
    cachedFontIndexKey = '';
}

function getEnabledFontFolderPaths() {
    return assSettings.fontFolders.filter(f => f.enabled).map(f => f.path);
}

async function fetchFontIndexForPaths(paths, useCache = true) {
    const clean = (paths || []).map(p => String(p).replace(/^\/+|\/+$/g, ''));
    const key = clean.join('|');
    if (useCache && cachedFontIndex && cachedFontIndexKey === key) {
        return cachedFontIndex;
    }
    if (clean.length === 0) {
        const emptyRes = { success: true, available_fonts: {}, folder_stats: {}, fonts: [] };
        if (useCache) {
            cachedFontIndex = emptyRes;
            cachedFontIndexKey = key;
        }
        return emptyRes;
    }
    try {
        const qs = clean.map(p => `folders[]=${encodeURIComponent(p)}`).join('&');
        const resp = await fetch(`api.php?action=font_index&${qs}`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        if (data && data.success) {
            if (useCache) {
                cachedFontIndex = data;
                cachedFontIndexKey = key;
            }
            return data;
        }
    } catch (e) {
        console.warn('Font index load error:', e);
    }
    return { success: false, available_fonts: {}, folder_stats: {}, fonts: [] };
}

function updateAssEngineBadge() {
    if (typeof syncWrapperFsControl === 'function') {
        syncWrapperFsControl();
    }
}

function destroyJassubRenderer() {
    assMountToken++;
    if (jassubInstance) {
        try { jassubInstance.destroy(); } catch (e) {}
        jassubInstance = null;
    }
    isJassubActive = false;
    isAssMountPending = false;
    updateAssEngineBadge(false);
}

function setJassubCanvasVisible(visible) {
    if (!videoWrapper) return;
    const jassEl = videoWrapper.querySelector('.JASSUB');
    if (jassEl) {
        jassEl.style.display = visible ? '' : 'none';
    }
}

function syncJassubTimeOffset() {
    if (jassubInstance) {
        try {
            jassubInstance.timeOffset = -subtitleOffset;
        } catch (e) {}
    }
}

async function activateAssRendererIfEnabled(assText) {
    currentRawAssText = assText || '';
    destroyJassubRenderer();
    const myToken = ++assMountToken;
    if (!assText || !assSettings.assEnabled || typeof JASSUB === 'undefined' || !videoPlayer) {
        isAssMountPending = false;
        updateSubtitleDisplay();
        return;
    }
    isAssMountPending = true;
    if (subtitleBox) subtitleBox.style.display = 'none';

    const toAbsUrl = (u) => {
        try { return new URL(u, window.location.href).href; } catch (e) { return u; }
    };

    const defaultKoUrl = toAbsUrl('jassub/default-ko.ttf?v=1');
    const enabledPaths = getEnabledFontFolderPaths();
    const fontData = await fetchFontIndexForPaths(enabledPaths, true);
    // Abort stale async mount if user switched videos or closed player while fetching font index
    if (myToken !== assMountToken || !playerModal || !playerModal.classList.contains('active')) {
        isAssMountPending = false;
        return;
    }
    const availableFonts = {
        'default': defaultKoUrl,
        'nanumgothic': defaultKoUrl,
        '나눔고딕': defaultKoUrl
    };
    const rawMap = fontData.available_fonts || {};
    Object.keys(rawMap).forEach(k => {
        availableFonts[k] = toAbsUrl(rawMap[k]);
    });

    // Pick fallback font: explicit user preference -> built-in Korean NanumGothic
    // (All enabled NAS folder fonts remain in availableFonts for on-demand ASS script loading)
    let fallbackKey = 'nanumgothic';
    if (assSettings.fallbackFont && availableFonts[assSettings.fallbackFont.toLowerCase()]) {
        fallbackKey = assSettings.fallbackFont.toLowerCase();
    }
    const fallbackUrl = availableFonts[fallbackKey] || defaultKoUrl;

    try {
        jassubInstance = new JASSUB({
            video: videoPlayer,
            subContent: assText,
            workerUrl: toAbsUrl('jassub/jassub-worker.js?v=1.7.17'),
            wasmUrl: toAbsUrl('jassub/jassub-worker.wasm?v=1.7.17'),
            modernWasmUrl: toAbsUrl('jassub/jassub-worker-modern.wasm?v=1.7.17'),
            fallbackFont: fallbackKey,
            fonts: [fallbackUrl],
            availableFonts: availableFonts,
            timeOffset: -subtitleOffset,
            prescaleFactor: 0.85,
            prescaleHeightLimit: 1080,
            libassMemoryLimit: 40,
            libassGlyphLimit: 2000
        });
        isJassubActive = true;
        isAssMountPending = false;
        updateAssEngineBadge(true);
        if (subtitleBox) subtitleBox.style.display = 'none';
        // Suppress any Safari/HLS native tracks that auto-enabled before JASSUB mounted
        syncNativeFullscreenTracks(false);
        if (isIOSDevice() && isFullscreen()) {
            setJassubCanvasVisible(false);
        }
        setTimeout(() => {
            if (jassubInstance && typeof jassubInstance.resize === 'function') {
                try { jassubInstance.resize(); } catch (e) {}
            }
        }, 250);
    } catch (err) {
        console.error('JASSUB init failed, falling back to DOM subtitles:', err);
        destroyJassubRenderer();
        updateSubtitleDisplay();
    }
}

// -------------------------------------------------------------
// Settings Modal Controller (Clean Per-Device Font Folder UI)
// -------------------------------------------------------------
(function initSettingsModal() {
    const settingsModal = document.getElementById('settings-modal');
    const settingsBtn = document.getElementById('settings-btn');
    const playerSettingsBtn = document.getElementById('player-settings-btn');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const btnSettingsDone = document.getElementById('btn-settings-done');
    const chkAssEnabled = document.getElementById('setting-ass-enabled');
    const selFallbackFont = document.getElementById('setting-fallback-font');
    const foldersListEl = document.getElementById('font-folders-list');
    const summaryEl = document.getElementById('settings-font-summary');

    const btnTogglePicker = document.getElementById('btn-toggle-font-picker');
    const pickerBox = document.getElementById('font-folder-picker');
    const btnPickerUp = document.getElementById('btn-picker-up');
    const pickerPathEl = document.getElementById('font-picker-path');
    const btnPickerAddCurrent = document.getElementById('btn-picker-add-current');
    const pickerListEl = document.getElementById('font-picker-list');

    if (!settingsModal) return;

    let pickerCurrentPath = '';
    let allStatsCache = {};
    let settingsRefreshSeq = 0;
    let assSettingsDirty = false;
    const subSectionEl = document.getElementById('settings-sub-section');
    const playbackSectionEl = document.getElementById('settings-playback-section');
    const settingsMediaInfoEl = document.getElementById('settings-media-info');
    const settingsTabsBar = document.getElementById('settings-tabs-bar');
    const settingsTabBtns = Array.from(settingsModal.querySelectorAll('.settings-tab'));
    const settingsTabPanels = Array.from(settingsModal.querySelectorAll('.settings-tab-panel'));

    const settingsTabIndicator = document.getElementById('settings-tab-indicator');

    function activateSettingsTab(tabKey) {
        const order = ['sub', 'playback', 'ass'];
        const idx = Math.max(0, order.indexOf(tabKey));
        if (settingsTabIndicator) {
            settingsTabIndicator.style.transform = `translateX(${idx * 100}%)`;
        }
        settingsTabBtns.forEach(btn => {
            const active = btn.dataset.tab === tabKey;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        settingsTabPanels.forEach(panel => {
            panel.classList.toggle('active', panel.dataset.tabPanel === tabKey);
        });
        const bodyEl = settingsModal.querySelector('.settings-body');
        if (bodyEl) bodyEl.scrollTop = 0;
    }

    settingsTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.style.display === 'none') return;
            activateSettingsTab(btn.dataset.tab);
        });
    });

    function renderSettingsMediaInfo() {
        const isOpenWithVideo = !!(activeVideo && playerModal && playerModal.classList.contains('active'));
        // Always show identical 3-tab Settings UI from both top navbar and player bar
        if (settingsTabsBar) settingsTabsBar.style.display = 'grid';
        if (subSectionEl) subSectionEl.style.display = 'block';
        if (playbackSectionEl) playbackSectionEl.style.display = 'block';
        const histDesc = document.getElementById('watch-history-count-desc');
        if (histDesc && typeof loadWatchProgressMap === 'function') {
            const cnt = Object.keys(loadWatchProgressMap() || {}).length;
            histDesc.textContent = cnt > 0
                ? `저장된 기록 ${cnt}개 · NAS와 모든 기기의 이어보기·시청완료 기록을 삭제합니다.`
                : '저장된 시청 기록이 없습니다.';
        }
        if (!settingsMediaInfoEl) return;
        if (!isOpenWithVideo) {
            settingsMediaInfoEl.innerHTML = `
                <div class="media-info-row"><span class="media-info-key">재생 상태</span><span class="media-info-val">재생 중인 영상 없음</span></div>
            `;
            return;
        }
        const res = (videoPlayer && videoPlayer.videoWidth)
            ? `${videoPlayer.videoWidth} × ${videoPlayer.videoHeight}`
            : '확인 중';
        const modeStr = isHlsRemuxActive ? 'HLS v7 리먹싱' : '원본 직접 재생';
        const vCodec = (activeMediaProbeInfo && activeMediaProbeInfo.video_codec) ? activeMediaProbeInfo.video_codec : (activeVideo.ext || '').toUpperCase();
        const aList = (activeMediaProbeInfo && Array.isArray(activeMediaProbeInfo.audio_tracks)) ? activeMediaProbeInfo.audio_tracks : [];
        const aCodec = aList.length > 0 ? aList.map(a => a.codec).join(' / ') : '기본 오디오';
        const subEngine = (typeof isJassubActive !== 'undefined' && isJassubActive)
            ? 'JASSUB (libass)'
            : (useIOSNativeCaptions() ? 'iOS WebVTT' : '웹 오버레이');
        settingsMediaInfoEl.innerHTML = `
            <div class="media-info-row"><span class="media-info-key">해상도</span><span class="media-info-val">${escapeHtml(res)}</span></div>
            <div class="media-info-row"><span class="media-info-key">재생 방식</span><span class="media-info-val">${escapeHtml(modeStr)}</span></div>
            <div class="media-info-row"><span class="media-info-key">비디오</span><span class="media-info-val">${escapeHtml(vCodec)}</span></div>
            <div class="media-info-row"><span class="media-info-key">오디오</span><span class="media-info-val">${escapeHtml(aCodec)}</span></div>
            <div class="media-info-row"><span class="media-info-key">자막 엔진</span><span class="media-info-val">${escapeHtml(subEngine)}</span></div>
            <div class="media-info-row"><span class="media-info-key">파일 크기</span><span class="media-info-val">${escapeHtml(activeVideo.size_formatted || '-')}</span></div>
        `;
    }
    window.refreshSettingsMediaInfo = function() {
        if (settingsModal && settingsModal.classList.contains('active')) {
            const activePanel = settingsModal.querySelector('.settings-tab-panel.active');
            const keepTab = activePanel ? activePanel.dataset.tabPanel : 'sub';
            renderSettingsMediaInfo();
            if (keepTab) activateSettingsTab(keepTab);
        }
    };

    function updateSummaryAndFallback() {
        const enabledFonts = [];
        let enabledFolderCount = 0;
        assSettings.fontFolders.forEach(f => {
            if (!f.enabled) return;
            enabledFolderCount++;
            const st = allStatsCache[f.path];
            if (st && Array.isArray(st.fonts)) {
                st.fonts.forEach(fn => enabledFonts.push(fn));
            }
        });

        if (selFallbackFont) {
            const curVal = assSettings.fallbackFont || '';
            selFallbackFont.innerHTML = '<option value="">내장 기본 폰트 (자동 선택)</option>';
            const seen = new Set();
            enabledFonts.forEach(fn => {
                const key = String(fn.name || '').toLowerCase();
                if (!key || seen.has(key)) return;
                seen.add(key);
                const opt = document.createElement('option');
                opt.value = key;
                opt.textContent = `${fn.name} (${fn.size_formatted})`;
                selFallbackFont.appendChild(opt);
            });
            selFallbackFont.value = seen.has(curVal.toLowerCase()) ? curVal.toLowerCase() : '';
        }

        if (summaryEl) {
            summaryEl.textContent = `활성 폴더 ${enabledFolderCount}개 · 온디맨드 폰트 ${enabledFonts.length}개`;
        }
    }

    function getFolderSubText(folder, st) {
        if (!st || !st.exists) return '폴더를 찾을 수 없음';
        return folder.enabled
            ? `폰트 ${st.count}개 · 자막 요청 시 자동 로드`
            : `폰트 ${st.count}개 · 이 기기에서 비활성화됨`;
    }

    async function refreshSettingsUI(refetch = true) {
        const mySeq = ++settingsRefreshSeq;
        if (chkAssEnabled) chkAssEnabled.checked = !!assSettings.assEnabled;

        if (refetch) {
            // Fetch stats for all registered folders (so even disabled folders show font counts)
            const allPaths = assSettings.fontFolders.map(f => f.path);
            const allData = await fetchFontIndexForPaths(allPaths, false);
            if (mySeq !== settingsRefreshSeq) return;
            allStatsCache = allData.folder_stats || {};
        }

        updateSummaryAndFallback();

        // Render registered font folder cards
        if (foldersListEl) {
            foldersListEl.innerHTML = '';
            if (assSettings.fontFolders.length === 0) {
                foldersListEl.innerHTML = `
                    <div class="font-folder-empty">
                        등록된 폰트 폴더가 없습니다.<br>
                        우측 상단 <strong>+ 폴더 추가</strong>를 눌러 NAS의 폰트 폴더(.ttf, .otf, .woff2)를 지정하세요.
                    </div>
                `;
                return;
            }
            assSettings.fontFolders.forEach((folder, idx) => {
                const st = allStatsCache[folder.path] || { exists: true, count: 0 };
                const card = document.createElement('div');
                card.className = 'font-folder-card' + (folder.enabled ? ' enabled' : '');

                const displayPath = folder.path ? `Public/${folder.path}` : 'Public (루트)';
                const subText = getFolderSubText(folder, st);

                card.innerHTML = `
                    <div class="font-folder-meta">
                        <div class="font-folder-path" title="${escapeHtml(displayPath)}">${escapeHtml(displayPath)}</div>
                        <div class="font-folder-sub">${escapeHtml(subText)}</div>
                    </div>
                    <div class="font-folder-controls">
                        <label class="ios-switch" title="이 기기에서 이 폴더의 폰트 사용 여부">
                            <input type="checkbox" ${folder.enabled ? 'checked' : ''}>
                            <span class="ios-switch-track"></span>
                        </label>
                        <button type="button" class="font-folder-remove" title="목록에서 제거">&times;</button>
                    </div>
                `;
                const subEl = card.querySelector('.font-folder-sub');
                card.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
                    // Update in-place without refetching or destroying the toggle DOM
                    // so rapid OFF -> ON taps work immediately and keep the spring animation smooth
                    folder.enabled = e.target.checked;
                    assSettingsDirty = true;
                    saveAssSettings();
                    card.classList.toggle('enabled', folder.enabled);
                    const curSt = allStatsCache[folder.path] || { exists: true, count: 0 };
                    if (subEl) subEl.textContent = getFolderSubText(folder, curSt);
                    updateSummaryAndFallback();
                });
                card.querySelector('.font-folder-remove').addEventListener('click', () => {
                    assSettings.fontFolders.splice(idx, 1);
                    assSettingsDirty = true;
                    saveAssSettings();
                    refreshSettingsUI(false);
                });
                foldersListEl.appendChild(card);
            });
        }
    }

    async function loadFontPickerDir(relPath) {
        pickerCurrentPath = relPath || '';
        if (pickerPathEl) {
            pickerPathEl.textContent = pickerCurrentPath ? `Public/${pickerCurrentPath}` : 'Public';
        }
        if (btnPickerUp) {
            btnPickerUp.disabled = (pickerCurrentPath === '');
        }
        if (pickerListEl) {
            pickerListEl.innerHTML = '<div style="padding:14px; text-align:center; font-size:0.78rem; color:var(--text-muted);">폴더 목록 읽는 중...</div>';
        }
        try {
            const resp = await fetch(`api.php?action=font_dirs&parent=${encodeURIComponent(pickerCurrentPath)}`);
            const data = await resp.json();
            if (!data.success) throw new Error(data.error || '조회 실패');
            if (btnPickerAddCurrent) {
                btnPickerAddCurrent.textContent = data.current_font_count > 0
                    ? `이 폴더 추가 (${data.current_font_count}개)`
                    : '이 폴더 추가';
            }
            if (!pickerListEl) return;
            pickerListEl.innerHTML = '';
            if (!data.folders || data.folders.length === 0) {
                pickerListEl.innerHTML = '<div style="padding:14px; text-align:center; font-size:0.78rem; color:var(--text-muted);">하위 폴더가 없습니다.</div>';
                return;
            }
            data.folders.forEach(f => {
                const row = document.createElement('div');
                row.className = 'font-picker-row';
                const pillClass = f.font_count > 0 ? 'font-count-pill' : 'font-count-pill zero';
                const pillText = f.font_count > 0 ? `${f.font_count}개 폰트` : '폴더';
                row.innerHTML = `
                    <div class="font-picker-row-left">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                        <span class="font-picker-row-name">${escapeHtml(f.name)}</span>
                    </div>
                    <span class="${pillClass}">${pillText}</span>
                `;
                row.addEventListener('click', () => loadFontPickerDir(f.rel_path));
                pickerListEl.appendChild(row);
            });
        } catch (e) {
            if (pickerListEl) {
                pickerListEl.innerHTML = '<div style="padding:14px; text-align:center; font-size:0.78rem; color:#fca5a5;">폴더 목록을 불러오지 못했습니다.</div>';
            }
        }
    }

    function openSettingsModal() {
        assSettingsDirty = false;
        if (pickerBox) pickerBox.style.display = 'none';
        activateSettingsTab('sub');
        renderSettingsMediaInfo();
        settingsModal.classList.add('active');
        refreshSettingsUI();
    }

    async function closeAndApplySettings() {
        settingsModal.classList.remove('active');
        if (assSettingsDirty && currentRawAssText && playerModal && playerModal.classList.contains('active')) {
            assSettingsDirty = false;
            await activateAssRendererIfEnabled(currentRawAssText);
            showToast(assSettings.assEnabled ? 'ASS 렌더링 및 폰트 설정이 적용되었습니다.' : '기본 텍스트 자막 모드로 전환되었습니다.');
        }
    }

    if (settingsBtn) settingsBtn.addEventListener('click', openSettingsModal);
    if (playerSettingsBtn) playerSettingsBtn.addEventListener('click', openSettingsModal);
    if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', closeAndApplySettings);
    if (btnSettingsDone) btnSettingsDone.addEventListener('click', closeAndApplySettings);
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) closeAndApplySettings();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && settingsModal.classList.contains('active')) {
            e.stopImmediatePropagation();
            closeAndApplySettings();
        }
    }, true);

    if (chkAssEnabled) {
        chkAssEnabled.addEventListener('change', () => {
            assSettings.assEnabled = chkAssEnabled.checked;
            assSettingsDirty = true;
            saveAssSettings();
        });
    }
    if (selFallbackFont) {
        selFallbackFont.addEventListener('change', () => {
            assSettings.fallbackFont = selFallbackFont.value || '';
            assSettingsDirty = true;
            saveAssSettings();
        });
    }
    if (btnTogglePicker && pickerBox) {
        btnTogglePicker.addEventListener('click', () => {
            const willShow = pickerBox.style.display === 'none';
            pickerBox.style.display = willShow ? 'block' : 'none';
            if (willShow) loadFontPickerDir('');
        });
    }
    if (btnPickerUp) {
        btnPickerUp.addEventListener('click', () => {
            if (!pickerCurrentPath) return;
            const parts = pickerCurrentPath.split('/');
            parts.pop();
            loadFontPickerDir(parts.join('/'));
        });
    }
    if (btnPickerAddCurrent) {
        btnPickerAddCurrent.addEventListener('click', () => {
            const exists = assSettings.fontFolders.some(f => f.path === pickerCurrentPath);
            if (exists) {
                showToast('이미 등록된 폰트 폴더입니다.');
                return;
            }
            assSettings.fontFolders.push({ path: pickerCurrentPath, enabled: true });
            assSettingsDirty = true;
            saveAssSettings();
            if (pickerBox) pickerBox.style.display = 'none';
            refreshSettingsUI();
            showToast(`폰트 폴더 추가됨: Public${pickerCurrentPath ? '/' + pickerCurrentPath : ''}`);
        });
    }
})();

