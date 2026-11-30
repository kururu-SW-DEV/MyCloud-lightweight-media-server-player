// MyCloud Media Player - Module 2/6: Video Player, HLS v7 Remuxing & Subtitle Track Loader
// -------------------------------------------------------------
// 3. Open Video Player, On-Demand HLS Remuxing & Subtitle Management
// -------------------------------------------------------------
const btnHlsRemux = document.getElementById('btn-hls-remux');
const hlsRemuxText = document.getElementById('hls-remux-text');
let activeHlsInstance = null;
let isHlsRemuxActive = false;
let activeAudioTrackNum = 0;
let activeMediaProbeInfo = null;
let hlsAutoFallbackAttempted = false;
let _hlsScriptPromise = null;
let activeNativeMetaHandler = null;
let activeReadyPlayHandler = null;
let activeReadyAbortHandler = null;

function browserNeedsMkvRemux() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
    const isFirefox = /firefox|fxios/i.test(ua);
    return isIOS || isSafari || isFirefox;
}

function clearPendingAutoPlayHandlers() {
    if (!videoPlayer) return;
    if (activeNativeMetaHandler) {
        videoPlayer.removeEventListener('loadedmetadata', activeNativeMetaHandler);
        activeNativeMetaHandler = null;
    }
    if (activeReadyPlayHandler) {
        videoPlayer.removeEventListener('canplay', activeReadyPlayHandler);
        videoPlayer.removeEventListener('loadedmetadata', activeReadyPlayHandler);
        activeReadyPlayHandler = null;
    }
    if (activeReadyAbortHandler) {
        videoPlayer.removeEventListener('playing', activeReadyAbortHandler);
        activeReadyAbortHandler = null;
    }
}

function destroyHlsInstance() {
    clearPendingAutoPlayHandlers();
    if (activeHlsInstance) {
        try { activeHlsInstance.destroy(); } catch (e) {}
        activeHlsInstance = null;
    }
}

function loadHlsLibrary() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (_hlsScriptPromise) return _hlsScriptPromise;
    _hlsScriptPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'hls.light.min.js?v=20261122_1';
        s.onload = () => resolve(window.Hls);
        s.onerror = () => {
            _hlsScriptPromise = null;
            reject(new Error('HLS 라이브러리를 불러올 수 없습니다.'));
        };
        document.head.appendChild(s);
    });
    return _hlsScriptPromise;
}

function updateHlsButtonUI(video) {
    if (!btnHlsRemux) return;
    const isMkv = video && (video.ext || '').toLowerCase() === 'mkv';
    const hlsRow = document.getElementById('settings-hls-row');
    if (hlsRow) hlsRow.style.display = isMkv ? 'flex' : 'none';
    btnHlsRemux.style.display = isMkv ? 'inline-flex' : 'none';
    if (isHlsRemuxActive) {
        btnHlsRemux.classList.add('is-active-pill');
        if (hlsRemuxText) hlsRemuxText.textContent = 'HLS ON';
    } else {
        btnHlsRemux.classList.remove('is-active-pill');
        if (hlsRemuxText) hlsRemuxText.textContent = 'HLS';
    }
    if (typeof window.refreshSettingsMediaInfo === 'function') {
        window.refreshSettingsMediaInfo();
    }
}

function applyCurrentPlaybackSpeed() {
    if (!videoPlayer || typeof SPEED_STEPS === 'undefined') return;
    const targetSpeed = SPEED_STEPS[currentSpeedIndex] || 1.0;
    if (videoPlayer.playbackRate !== targetSpeed) {
        try { videoPlayer.playbackRate = targetSpeed; } catch (e) {}
    }
}

function scheduleAutoPlayRetry(video, resumeTime = 0) {
    if (!videoPlayer) return;
    let seekApplied = !(resumeTime > 0);
    const onReady = () => {
        if (activeVideo !== video) {
            clearPendingAutoPlayHandlers();
            return;
        }
        applyCurrentPlaybackSpeed();
        if (!seekApplied && resumeTime > 0 && videoPlayer.readyState >= 1) {
            seekApplied = true;
            try { videoPlayer.currentTime = resumeTime; } catch (e) {}
        }
        if (videoPlayer.paused) {
            videoPlayer.play().catch(() => {});
        }
    };
    const onPlaying = () => {
        applyCurrentPlaybackSpeed();
        clearPendingAutoPlayHandlers();
    };
    activeReadyPlayHandler = onReady;
    activeReadyAbortHandler = onPlaying;
    videoPlayer.addEventListener('loadedmetadata', onReady);
    videoPlayer.addEventListener('canplay', onReady);
    videoPlayer.addEventListener('playing', onPlaying);
}

async function attachVideoSource(video, useHls, resumeTime = 0) {
    if (!video || !videoPlayer) return;
    destroyHlsInstance();
    isHlsRemuxActive = Boolean(useHls);
    updateHlsButtonUI(video);

    if (!isHlsRemuxActive) {
        videoPlayer.preload = 'auto';
        videoPlayer.src = video.url;
        scheduleAutoPlayRetry(video, resumeTime);
        videoPlayer.load();
        videoPlayer.play().catch(() => {});
        if (activeSubtitleTrackInfo) {
            syncCuesToTextTrack();
            handleFullscreenSubtitleSync();
        }
        return;
    }

    const audioQs = (activeAudioTrackNum > 0) ? `&audio=${activeAudioTrackNum}` : '';
    const hlsUrl = `api.php?action=hls_master&video=${encodeURIComponent(video.rel_path)}${audioQs}&ext=.m3u8`;
    const nativeHls = videoPlayer.canPlayType('application/vnd.apple.mpegurl');
    if (nativeHls === 'probably' || nativeHls === 'maybe') {
        videoPlayer.preload = 'auto';
        videoPlayer.src = hlsUrl;
        scheduleAutoPlayRetry(video, resumeTime);
        videoPlayer.load();
        videoPlayer.play().catch(() => {});
        return;
    }

    try {
        const HlsLib = await loadHlsLibrary();
        if (activeVideo !== video) return;
        if (HlsLib && HlsLib.isSupported()) {
            const hls = new HlsLib({
                maxBufferLength: 12,
                maxMaxBufferLength: 20,
                backBufferLength: 15,
                startPosition: resumeTime > 0 ? resumeTime : -1
            });
            activeHlsInstance = hls;
            let hlsFatalRecoveries = 0;
            hls.loadSource(hlsUrl);
            hls.attachMedia(videoPlayer);
            hls.on(HlsLib.Events.MANIFEST_PARSED, () => {
                if (activeVideo !== video) return;
                hlsFatalRecoveries = 0;
                applyCurrentPlaybackSpeed();
                videoPlayer.play().catch(() => {});
            });
            hls.on(HlsLib.Events.ERROR, (evt, data) => {
                if (!data || !data.fatal) return;
                hlsFatalRecoveries++;
                if (hlsFatalRecoveries <= 3) {
                    if (data.type === HlsLib.ErrorTypes.NETWORK_ERROR) {
                        hls.startLoad();
                        return;
                    }
                    if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR) {
                        hls.recoverMediaError();
                        return;
                    }
                }
                destroyHlsInstance();
                showToast('실시간 HLS 리먹싱 스트림 오류가 발생했습니다.', 4000);
            });
        } else {
            showToast('이 브라우저는 HLS 스트리밍을 지원하지 않습니다.', 4000);
        }
    } catch (e) {
        showToast(e.message || 'HLS 리먹싱 초기화 실패', 4000);
    }
}

if (btnHlsRemux) {
    btnHlsRemux.addEventListener('click', () => {
        if (!activeVideo) return;
        const pos = (videoPlayer && isFinite(videoPlayer.currentTime)) ? videoPlayer.currentTime : 0;
        const nextMode = !isHlsRemuxActive;
        hlsAutoFallbackAttempted = true;
        showToast(nextMode ? '실시간 HLS 리먹싱 모드로 전환합니다...' : '원본 직접 재생 모드로 전환합니다...');
        attachVideoSource(activeVideo, nextMode, pos);
    });
}

window.openPlayer = async function(encodedRelPath) {
    const relPath = decodeURIComponent(encodedRelPath);
    let video = currentVideos.find(v => v.rel_path === relPath);
    if (!video && Array.isArray(_allVideosSearchCache)) {
        video = _allVideosSearchCache.find(v => v.rel_path === relPath);
    }
    if (!video) return;

    cancelUpNextCountdown();
    // Save previous video's watch progress before switching (e.g. Next/Prev button)
    if (activeVideo && activeVideo.rel_path !== video.rel_path && typeof saveCurrentWatchProgress === 'function') {
        saveCurrentWatchProgress(true);
    }
    const wasPlayerOpen = !!(playerModal && playerModal.classList.contains('active'));
    activeVideo = video;
    activeAudioTrackNum = 0;
    activeMediaProbeInfo = null;
    const audioGroupEl = document.getElementById('audio-track-group');
    if (audioGroupEl) audioGroupEl.style.display = 'none';
    hlsAutoFallbackAttempted = false;
    userManuallySelectedSubtitle = false;
    document.title = `${video.name} - MyCloud Media Player`;
    if (playerTitleText) {
        playerTitleText.textContent = video.name;
    } else if (playerTitle) {
        playerTitle.textContent = video.name;
    }
    // Activate modal BEFORE attaching media & calling play() so <video> is visible
    // in the render tree during the user gesture (required by iOS Safari).
    playerModal.classList.add('active');
    if (!wasPlayerOpen) {
        pushNavHistoryState(currentMode, currentDir, true);
    }
    if (videoPlayer) void videoPlayer.offsetWidth;
    applySubtitleStyle();

    const isMkv = (video.ext || '').toLowerCase() === 'mkv';
    const startWithHls = isMkv && browserNeedsMkvRemux();
    if (startWithHls) {
        showToast('실시간 HLS 리먹싱 모드로 재생합니다.');
    }
    const resumeOn = (typeof isResumeFeatureEnabled === 'function') ? isResumeFeatureEnabled() : true;
    const savedProg = (resumeOn && typeof getWatchProgress === 'function') ? getWatchProgress(video.rel_path) : null;
    const resumeSec = (savedProg && !savedProg.done && savedProg.t >= 10) ? savedProg.t : 0;
    attachVideoSource(video, startWithHls, resumeSec);
    if (typeof hideResumeBanner === 'function') hideResumeBanner();
    if (resumeSec > 0 && typeof showResumeBanner === 'function') {
        showResumeBanner(resumeSec);
    }
    
    clearSubtitles();
    
    // 1. Add external subtitles to list
    currentAvailableTracks = [];
    if (video.subtitles && video.subtitles.length > 0) {
        video.subtitles.forEach((s, extIdx) => {
            const subRel = (video.folder ? `${video.folder}/` : '') + s.filename;
            const lowName = (s.filename || '').toLowerCase();
            let extLang = 'ko';
            if (lowName.includes('.en.') || lowName.includes('_en.') || lowName.includes('.eng.')) extLang = 'en';
            else if (lowName.includes('.jp.') || lowName.includes('.jpn.') || lowName.includes('.ja.')) extLang = 'ja';
            currentAvailableTracks.push({
                type: 'external',
                label: `[외부-${s.ext.toUpperCase()}] ${s.filename}`,
                url: s.url,
                subRel: subRel,
                ext: s.ext,
                extRank: extIdx,
                lang: extLang
            });
        });
    }
    
    renderSubtitleDropdown(currentAvailableTracks, '내장 자막 확인 중...');
    
    if (!isMinimized && window.innerWidth <= 640 && modalDialog) {
        modalDialog.style.width = '';
        modalDialog.style.height = '';
    }
    if (!hasCustomPosition) {
        centerModalDialog();
        requestAnimationFrame(() => centerModalDialog());
    }
    
    setupMediaSession(video);
    
    // 2. Probe embedded subtitle tracks with AbortController, client cache, and race condition guard
    if (currentProbeAbortController) {
        currentProbeAbortController.abort();
    }
    if (currentSubAbortController) {
        currentSubAbortController.abort();
    }

    const probeCacheKey = `${video.rel_path}:${video.mtime || ''}`;
    let embeddedSubs = probeMemoryCache.get(probeCacheKey);

    if (!embeddedSubs) {
        currentProbeAbortController = new AbortController();
        const probeSignal = currentProbeAbortController.signal;
        
        try {
            const probeResp = await fetch(`api.php?action=probe_subs&video=${encodeURIComponent(video.rel_path)}`, { signal: probeSignal });
            if (probeResp.ok) {
                const probeData = await probeResp.json();
                
                // Guard against race condition: ensure this response matches active video
                if (!activeVideo || activeVideo.rel_path !== video.rel_path) return;
                
                if (probeData.success && Array.isArray(probeData.subtitles)) {
                    embeddedSubs = probeData.subtitles;
                    probeMemoryCache.set(probeCacheKey, probeData);
                }
            }
        } catch (e) {
            if (e.name !== 'AbortError') {
                console.warn('Subtitle probe failed:', e);
            }
        }
    }

    if (!activeVideo || activeVideo.rel_path !== video.rel_path) return;
    let probeObj = probeMemoryCache.get(probeCacheKey);
    if (Array.isArray(probeObj)) {
        embeddedSubs = probeObj;
        probeObj = { subtitles: probeObj, audio_tracks: [], video_codec: '' };
    } else if (probeObj && typeof probeObj === 'object') {
        embeddedSubs = probeObj.subtitles || [];
    }
    activeMediaProbeInfo = probeObj || null;
    if (typeof updateAudioTrackSelector === 'function') {
        updateAudioTrackSelector(probeObj ? probeObj.audio_tracks : []);
    }
    if (embeddedSubs && embeddedSubs.length > 0) {
        embeddedSubs.forEach(emb => {
            currentAvailableTracks.push({
                type: 'embedded',
                label: emb.label,
                streamId: emb.stream_id,
                codec: emb.codec,
                lang: emb.lang,
                relPath: video.rel_path
            });
        });
    }
    
    if (!activeVideo || activeVideo.rel_path !== video.rel_path) return;
    const prevSelectedVal = subSelect.value;
    renderSubtitleDropdown(currentAvailableTracks, null);
    if (userManuallySelectedSubtitle && prevSelectedVal !== '__loading__') {
        subSelect.value = prevSelectedVal;
    }
    
    // 3. Auto-select Korean subtitle if available (unless user manually picked one)
    if (!userManuallySelectedSubtitle && currentAvailableTracks.length > 0) {
        // 우선순위 1: lang='kor' 또는 'ko' (내장 한국어)
        let bestTrack = currentAvailableTracks.find(t =>
            t.lang === 'kor' || t.lang === 'ko'
        );
        // 우선순위 2: label에 '한국어' 포함 (lang 코드가 다를 경우 대비)
        if (!bestTrack) {
            bestTrack = currentAvailableTracks.find(t => t.label.includes('한국어'));
        }
        // 우선순위 3: lang='korean'  (비표준 태그 대비)
        if (!bestTrack) {
            bestTrack = currentAvailableTracks.find(t => t.lang === 'korean');
        }
        // 폴백: 첫 번째 트랙 (한국어 없을 때만)
        if (!bestTrack) {
            bestTrack = currentAvailableTracks[0];
        }
        const bestIdx = currentAvailableTracks.indexOf(bestTrack);
        subSelect.value = String(bestIdx);
        loadSelectedTrack(bestTrack);
    }
};

function renderSubtitleDropdown(tracks, loadingNotice) {
    subSelect.innerHTML = '';
    
    const offOpt = document.createElement('option');
    offOpt.value = '';
    offOpt.textContent = '자막 없음 (끄기)';
    subSelect.appendChild(offOpt);
    
    if (loadingNotice) {
        const noticeOpt = document.createElement('option');
        noticeOpt.value = '__loading__';
        noticeOpt.disabled = true;
        noticeOpt.textContent = loadingNotice;
        subSelect.appendChild(noticeOpt);
    }
    
    tracks.forEach((t, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = t.label;
        subSelect.appendChild(opt);
    });
}

const subtitleMemoryCache = new Map();
const probeMemoryCache = new Map();
let currentProbeAbortController = null;
let currentSubAbortController = null;

async function loadSelectedTrack(track) {
    clearSubtitles();
    if (!track) return;
    activeSubtitleTrackInfo = track;

    const cacheKey = `${track.relPath || track.url}:${track.streamId !== undefined ? track.streamId : ''}`;
    const isAssCachedTrack = (track.codec && track.codec.toLowerCase() === 'ass') ||
        (track.ext && (track.ext.toLowerCase() === 'ass' || track.ext.toLowerCase() === 'ssa'));
    const willUseAss = !!(isAssCachedTrack && typeof assSettings !== 'undefined' && assSettings.assEnabled && typeof JASSUB !== 'undefined');
    if (willUseAss) {
        isAssMountPending = true;
        if (subtitleBox) subtitleBox.style.display = 'none';
        syncNativeFullscreenTracks(false);
    } else {
        isAssMountPending = false;
    }

    // On iOS native HLS, switch the active native caption track immediately without
    // waiting for JS subtitle fetch/parse to finish (skipped when JASSUB ASS will mount).
    if (useIOSNativeCaptions()) {
        handleFullscreenSubtitleSync();
    }
    // Snapshot which video this load was requested for. loadSelectedTrack is
    // async (and the cache branch below can still interleave with a fast
    // prev/next click via microtask ordering) - without this check, a track
    // load that started for the video the user just navigated away from can
    // land after a newer call and paint the wrong video's subtitles.
    const requestedVideo = activeVideo;
    if (subtitleMemoryCache.has(cacheKey)) {
        const cached = subtitleMemoryCache.get(cacheKey);
        if (activeVideo !== requestedVideo) return;
        parsedSubtitles = cached;
        if (isAssCachedTrack && typeof rawAssMemoryCache !== 'undefined' && rawAssMemoryCache.has(cacheKey)) {
            await activateAssRendererIfEnabled(rawAssMemoryCache.get(cacheKey));
        } else {
            isAssMountPending = false;
            if (typeof destroyJassubRenderer === 'function') destroyJassubRenderer();
        }
        syncCuesToTextTrack();
        updateSubtitleDisplay();
        showToast(`자막 즉시 로드 완료 (${parsedSubtitles.length}개 자막)`);
        return;
    }
    
    if (currentSubAbortController) {
        currentSubAbortController.abort();
    }
    currentSubAbortController = new AbortController();
    const currentSignal = currentSubAbortController.signal;
    
    try {
        const isEmbedded = (track.type === 'embedded');
        const isAss = (track.codec && track.codec.toLowerCase() === 'ass') || 
                      (track.ext && (track.ext.toLowerCase() === 'ass' || track.ext.toLowerCase() === 'ssa'));
        const isSami = track.ext && (track.ext.toLowerCase() === 'smi' || track.ext.toLowerCase() === 'sami');
        
        showToast(`[${track.label}] 실시간 읽는 중...`);
        
        const url = isEmbedded
            ? `api.php?action=stream_sub&video=${encodeURIComponent(track.relPath)}&stream=${track.streamId}&codec=${encodeURIComponent(track.codec)}`
            : track.url;
            
        const resp = await fetch(url, { signal: currentSignal });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        
        // All external subtitle files (!isEmbedded) must pass through decodeSubtitleBuffer()
        // so EUC-KR (CP949) and UTF-16LE/BE external .srt/.ass/.smi/.vtt files decode properly.
        if (!resp.body || !isEmbedded || isSami) {
            const buffer = await resp.arrayBuffer();
            if (activeVideo !== requestedVideo) return;
            const text = decodeSubtitleBuffer(buffer);
            if (isAss) {
                parsedSubtitles = parseASS(text);
                if (typeof cacheRawAssText === 'function') cacheRawAssText(cacheKey, text);
                await activateAssRendererIfEnabled(text);
            } else {
                if (typeof destroyJassubRenderer === 'function') destroyJassubRenderer();
                if (isSami) parsedSubtitles = parseSAMI(text);
                else parsedSubtitles = parseSRT(text);
            }

            if (parsedSubtitles.length > 0) {
                subtitleMemoryCache.set(cacheKey, parsedSubtitles);
            }
            syncCuesToTextTrack();
            updateSubtitleDisplay();
            showToast(`자막 로드 완료 (${parsedSubtitles.length}개 자막)`);
            return;
        }
        
        const reader = resp.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let rawBuffer = '';
        let lastReportedCount = 0;
        let lastParseTime = 0;
        let updateTimer = null;
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (activeVideo !== requestedVideo) return;
            rawBuffer += decoder.decode(value, { stream: true });
            
            const now = Date.now();
            if (lastReportedCount === 0 || (now - lastParseTime) >= 220) {
                lastParseTime = now;
                if (isAss) {
                    parsedSubtitles = parseASS(rawBuffer);
                } else {
                    parsedSubtitles = parseSRT(rawBuffer);
                }
                
                if (parsedSubtitles.length !== lastReportedCount) {
                    lastReportedCount = parsedSubtitles.length;
                    if (!willUseAss) {
                        if (isFullscreen()) {
                            syncCuesToTextTrack();
                        }
                        updateSubtitleDisplay();
                    }
                    
                    if (!updateTimer) {
                        updateTimer = setTimeout(() => {
                            updateTimer = null;
                            if (parsedSubtitles.length > 0 && !currentSignal.aborted) {
                                showToast(`자막 실시간 읽는 중... (${parsedSubtitles.length}개)`);
                            }
                        }, 800);
                    }
                }
            }
        }
        
        if (activeVideo !== requestedVideo) return;
        rawBuffer += decoder.decode();
        if (isAss) {
            parsedSubtitles = parseASS(rawBuffer);
            if (typeof cacheRawAssText === 'function') cacheRawAssText(cacheKey, rawBuffer);
            await activateAssRendererIfEnabled(rawBuffer);
        } else {
            if (typeof destroyJassubRenderer === 'function') destroyJassubRenderer();
            parsedSubtitles = parseSRT(rawBuffer);
        }

        if (parsedSubtitles.length > 0) {
            subtitleMemoryCache.set(cacheKey, parsedSubtitles);
        }

        if (updateTimer) {
            clearTimeout(updateTimer);
            updateTimer = null;
        }

        syncCuesToTextTrack();
        updateSubtitleDisplay();
        showToast(`자막 로드 완료 (${parsedSubtitles.length}개 자막)`);
        
    } catch (err) {
        if (err.name === 'AbortError') return;
        isAssMountPending = false;
        console.error('Failed to load subtitle:', err);
        showToast(`자막 로드 실패: ${err.message}`);
    }
}

function clearSubtitles() {
    activeSubtitleTrackInfo = null;
    if (typeof destroyJassubRenderer === 'function') {
        destroyJassubRenderer();
    }
    if (typeof currentRawAssText !== 'undefined') {
        currentRawAssText = '';
    }
    if (currentSubAbortController) {
        try { currentSubAbortController.abort(); } catch (e) {}
        currentSubAbortController = null;
    }
    parsedSubtitles = [];
    currentCueIndex = -1;
    // Without resetting these, updateSubtitleDisplay()'s change-detection can
    // compare the *new* track's first cue text against stale text left over
    // from the *previous* track and (on a coincidental match) skip
    // re-rendering - re-selecting the same subtitle track then does nothing
    // visible until the text actually changes.
    lastDisplayedText = '';
    lastDisplayedPosTop = false;
    if (subtitleBox) {
        subtitleBox.innerHTML = '';
        subtitleBox.style.display = 'none';
    }
    subtitleOffset = 0;
    if (syncDisplay) syncDisplay.textContent = '0.0s';
    
    if (currentVttBlobUrl) {
        URL.revokeObjectURL(currentVttBlobUrl);
        currentVttBlobUrl = null;
    }
    const nativeTrackEl = document.getElementById('webplayer-native-track');
    if (nativeTrackEl) {
        nativeTrackEl.removeAttribute('src');
    }
    if (videoPlayer && videoPlayer.textTracks) {
        for (let i = 0; i < videoPlayer.textTracks.length; i++) {
            const track = videoPlayer.textTracks[i];
            if (track.label === 'WebPlayerSub' && track.cues) {
                while (track.cues.length > 0) {
                    track.removeCue(track.cues[0]);
                }
            }
        }
    }
    syncNativeFullscreenTracks(false);
}

subSelect.addEventListener('change', () => {
    userManuallySelectedSubtitle = true;
    const val = subSelect.value;
    if (val === '' || val === '__loading__') {
        clearSubtitles();
    } else {
        const idx = parseInt(val, 10);
        if (currentAvailableTracks[idx]) {
            loadSelectedTrack(currentAvailableTracks[idx]);
        }
    }
});

