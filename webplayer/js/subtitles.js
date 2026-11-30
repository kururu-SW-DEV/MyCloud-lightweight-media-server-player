// MyCloud Media Player - Module 3/6: Subtitle Parsers (SRT, ASS, SAMI) & Text Decoding
// -------------------------------------------------------------
// 4. Subtitle Parsers (SRT, ASS, SAMI)
// -------------------------------------------------------------
function decodeSubtitleBuffer(buffer) {
    const bytes = new Uint8Array(buffer);
    // UTF-16 LE BOM: FF FE  (가장 흔한 Windows SMI 인코딩)
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        try {
            return new TextDecoder('utf-16le').decode(buffer);
        } catch(e) {}
    }
    // UTF-16 BE BOM: FE FF
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        try {
            return new TextDecoder('utf-16be').decode(buffer);
        } catch(e) {}
    }
    // UTF-8 BOM: EF BB BF
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        return new TextDecoder('utf-8').decode(buffer.slice(3));
    }
    // UTF-8 (strict)
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch (e) {}
    // EUC-KR (한국어 레거시 SMI)
    try {
        return new TextDecoder('euc-kr').decode(buffer);
    } catch (e2) {}
    // 최후 수단
    return new TextDecoder('utf-8').decode(buffer);
}

function decodeHtmlEntities(str) {
    if (!str) return '';
    return str
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&#x27;/gi, "'")
        .replace(/&#34;|&#x22;/gi, '"')
        .replace(/&#x([0-9a-fA-F]{1,6});/gi, (match, hex) => {
            try { return String.fromCodePoint ? String.fromCodePoint(parseInt(hex, 16)) : String.fromCharCode(parseInt(hex, 16)); } catch (e) { return match; }
        })
        .replace(/&#([0-9]{1,7});/g, (match, dec) => {
            try { return String.fromCodePoint ? String.fromCodePoint(parseInt(dec, 10)) : String.fromCharCode(parseInt(dec, 10)); } catch (e) { return match; }
        });
}

function parseTimestamp(str) {
    if (!str) return 0;
    // Strip trailing WebVTT cue settings (e.g. "00:01:13.500 line:90% align:center")
    let s = str.trim();
    const sp = s.indexOf(' ');
    if (sp !== -1) s = s.substring(0, sp);
    const tb = s.indexOf('\t');
    if (tb !== -1) s = s.substring(0, tb);
    if (s.indexOf(',') !== -1) s = s.replace(',', '.');
    
    const p1 = s.indexOf(':');
    let res = 0;
    if (p1 === -1) {
        res = parseFloat(s);
    } else {
        const p2 = s.indexOf(':', p1 + 1);
        if (p2 === -1) {
            res = parseFloat(s.substring(0, p1)) * 60 + parseFloat(s.substring(p1 + 1));
        } else {
            res = parseFloat(s.substring(0, p1)) * 3600 + parseFloat(s.substring(p1 + 1, p2)) * 60 + parseFloat(s.substring(p2 + 1));
        }
    }
    return (isFinite(res) && res >= 0) ? res : 0;
}

function finalizeCues(cues) {
    cues.sort((a, b) => a.start - b.start);
    let maxFiniteDur = 0;
    for (let i = 0; i < cues.length; i++) {
        const dur = cues[i].end - cues[i].start;
        if (isFinite(dur) && dur > maxFiniteDur) {
            maxFiniteDur = dur;
        }
    }
    cues._maxFiniteDur = maxFiniteDur;
    return cues;
}

function parseSRT(srtText) {
    const cues = [];
    const normalized = srtText.replace(/\r\n|\r/g, '\n');
    const blocks = normalized.split(/\n\s*\n/);
    
    for (const block of blocks) {
        const trimmedBlock = block.trim();
        if (!trimmedBlock || /^WEBVTT\b/i.test(trimmedBlock) || /^STYLE\b/i.test(trimmedBlock) || /^NOTE\b/i.test(trimmedBlock)) {
            continue;
        }
        const lines = trimmedBlock.split('\n');
        // BUG-1: Use findIndex instead of hardcoded lines[0]/[1] heuristic —
        // correctly handles SRT with or without sequence-number lines, and SRT
        // blocks where extra blank lines produce different array lengths.
        const timeLineIdx = lines.findIndex(l => l.includes('-->'));
        if (timeLineIdx !== -1) {
            const timeLine = lines[timeLineIdx];
            const textLines = lines.slice(timeLineIdx + 1);
            
            const times = timeLine.split('-->');
            if (times.length === 2) {
                const start = parseTimestamp(times[0].trim());
                const end = parseTimestamp(times[1].trim());
                
                let rawText = textLines.join('\n');
                const isTop = rawText.includes('{\\an8}') || rawText.includes('{\\an7}') || rawText.includes('{\\an9}') || /\bline:(?:[0-9]|1[0-5])%/i.test(times[1]);
                
                // Keep '\n' as a real newline here rather than an HTML '<br>' -
                // the text is untrusted (comes straight from the video file's
                // subtitle track) and still needs to pass through escapeHtml()
                // at render time before touching innerHTML. '<br>' insertion
                // happens after escaping, in updateSubtitleDisplay().
                let cleanText = decodeHtmlEntities(rawText
                    .replace(/\{[^}]+\}/g, '')
                    .replace(/<[^>]+>/g, '')).trim();

                if (cleanText && end > start) {
                    cues.push({ start, end, text: cleanText, isTop });
                }
            }
        }
    }
    return finalizeCues(cues);
}

function parseASS(assText) {
    const cues = [];
    const lines = assText.replace(/\r\n|\r/g, '\n').split('\n');
    for (const line of lines) {
        const trimmed = line.trim();
        if (/^Dialogue\s*:/i.test(trimmed)) {
            const commaIdx = trimmed.indexOf(':');
            const parts = trimmed.substring(commaIdx + 1).split(',');
            if (parts.length >= 10) {
                const start = parseTimestamp(parts[1].trim());
                const end = parseTimestamp(parts[2].trim());
                const rawText = parts.slice(9).join(',');
                
                const isTop = rawText.includes('{\\an8}') || rawText.includes('{\\an7}') || rawText.includes('{\\an9}');
                
                // '\n' / ' ' here are real newline/NBSP characters, not
                // HTML - see the note in parseSRT() about why this text still
                // has to go through escapeHtml() before touching innerHTML.
                let cleanText = decodeHtmlEntities(rawText
                    .replace(/\{[^}]+\}/g, '')
                    .replace(/\\N/gi, '\n')
                    .replace(/\\n/g, '\n')
                    .replace(/\\h/gi, ' ')).trim();

                if (cleanText && end > start) {
                    cues.push({ start, end, text: cleanText, isTop });
                }
            }
        }
    }
    return finalizeCues(cues);
}

function parseSAMI(smiText) {
    const cues = [];
    // SAMI BODY만 추출 (HEAD 스타일 등 제거)
    const bodyMatch = smiText.match(/<BODY[^>]*>([\s\S]*)/i);
    const bodyText = bodyMatch ? bodyMatch[1] : smiText;

    const syncRegex = /<SYNC\s+Start=([0-9]+)[^>]*>([\s\S]*?)(?=<SYNC|$)/gi;
    let match;

    while ((match = syncRegex.exec(bodyText)) !== null) {
        const startSec = parseInt(match[1], 10) / 1000;
        let content = match[2];

        // <br> 태그를 먼저 줄바꿈으로 변환 (내용 보존)
        content = content.replace(/<br\s*\/?>/gi, '\n');
        // <P ...> 태그 제거
        content = content.replace(/<P[^>]*>/gi, '');
        // 나머지 모든 HTML 태그 제거 (<font color=...> 등)
        content = content.replace(/<[^>]+>/g, '');
        // HTML 엔티티 디코딩
        content = decodeHtmlEntities(content);
        // 각 줄 앞뒤 공백 정리 후 빈 줄 제거, 실제 개행으로 조합
        // (HTML '<br>' 조합은 렌더링 시 escapeHtml() 이후로 미룸 - 자막 텍스트는
        // 신뢰할 수 없는 입력이라 innerHTML에 넣기 전에 반드시 이스케이프해야 함)
        content = content.split('\n')
            .map(l => l.trim())
            .filter(l => l.length > 0)
            .join('\n')
            .trim();

        if (content && content !== '\xa0') {
            // end defaults to Infinity, not start+4 - the overlap-prevention
            // pass below clamps every cue except the very last one down to
            // its actual close time anyway (either the next SYNC's start, or
            // an explicit empty SYNC below). Without a real "next" event, the
            // last subtitle of the file was disappearing after a fixed 4s
            // instead of staying up until the video ends.
            cues.push({
                start: startSec,
                end: Infinity,
                text: content,
                isTop: false
            });
        } else if (cues.length > 0) {
            // 빈 SYNC = 직전 열려있는 모든 자막들의 종료 시각
            for (let j = cues.length - 1; j >= 0; j--) {
                if (cues[j].end === Infinity) {
                    if (startSec > cues[j].start) {
                        cues[j].end = startSec;
                    }
                } else {
                    break;
                }
            }
        }
    }

    // 겹침 방지: 다음 자막 시작 전에 끝나도록 보정하되, 동일 시각 자막(동시 대사/다국어)의 조기 소멸 방지
    for (let i = 0; i < cues.length - 1; i++) {
        let nextStart = Infinity;
        for (let j = i + 1; j < cues.length; j++) {
            if (cues[j].start > cues[i].start) {
                nextStart = cues[j].start;
                break;
            }
        }
        if (nextStart !== Infinity && cues[i].end > nextStart) {
            cues[i].end = nextStart;
        }
    }

    return finalizeCues(cues);
}

