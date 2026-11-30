/**
 * Novel Scraper Pro v7.1 — Bergamot C++ WASM Offline Translation Studio
 * Multi-worker IntGEMM local neural translation (~10x-20x faster than ONNX Transformers.js)
 * with live ticking Elapsed Time, ETA, Pause/Resume/Cancel, and PDF/EPUB/TXT export.
 */

import { BatchTranslator } from './lib/bergamot/translator.js';

document.addEventListener('DOMContentLoaded', () => {
    const studioLangSelect = document.getElementById('studio-lang-select');
    const bookCover = document.getElementById('book-cover');
    const bookTitleEl = document.getElementById('book-title');
    const bookStatsEl = document.getElementById('book-stats');
    const bookSynopsisWrap = document.getElementById('book-synopsis-wrap');
    const bookSynopsisText = document.getElementById('book-synopsis-text');
    const langPairEl = document.getElementById('lang-pair');
    const formatEl = document.getElementById('export-format');
    const rangeStartEl = document.getElementById('range-start');
    const rangeEndEl = document.getElementById('range-end');
    const parallelEl = document.getElementById('parallel-count');
    const trEngineEl = document.getElementById('tr-engine');
    const cloudUrlsPanel = document.getElementById('cloud-urls-panel');
    const hfUrlWrap = document.getElementById('hf-url-wrap');
    const hfUrlEl = document.getElementById('hf-url');
    const btnTestHf = document.getElementById('btn-test-hf');
    const modalUrlWrap = document.getElementById('modal-url-wrap');
    const modalUrlEl = document.getElementById('modal-url');
    const btnTestModal = document.getElementById('btn-test-modal');
    const pdfSettingsEl = document.getElementById('pdf-settings');
    const pdfThemeEl = document.getElementById('pdf-theme');
    const pdfSizeEl = document.getElementById('pdf-size');
    const pdfFontEl = document.getElementById('pdf-font');
    const glossaryEl = document.getElementById('glossary-input');
    const btnDetectNames = document.getElementById('btn-detect-names');
    const btnRun = document.getElementById('btn-run');
    const btnPause = document.getElementById('btn-pause');
    const btnCancel = document.getElementById('btn-cancel');
    const progressCard = document.getElementById('progress-card');
    const progressTitle = document.getElementById('progress-title');
    const progressPct = document.getElementById('progress-pct');
    const progressFill = document.getElementById('progress-fill');
    const metricElapsed = document.getElementById('metric-elapsed');
    const metricEta = document.getElementById('metric-eta');
    const metricCaps = document.getElementById('metric-caps');
    const logMain = document.getElementById('log-main');

    let bookData = null;
    let currentLang = 'es';
    let translator = null;
    let activeWorkers = 0;
    let isPaused = false;
    let activeJobId = 0;
    let activeAbortController = null;
    let elapsedTimer = null;
    let jobStartTime = 0;

    function t(key) {
        return (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) || key;
    }

    function populateLanguages() {
        studioLangSelect.innerHTML = '';
        Object.keys(TRANSLATIONS).forEach(code => {
            const opt = document.createElement('option');
            opt.value = code;
            opt.textContent = TRANSLATIONS[code].lang_code || code.toUpperCase();
            studioLangSelect.appendChild(opt);
        });
    }
    populateLanguages();

    function applyStudioLanguage(lang) {
        currentLang = TRANSLATIONS[lang] ? lang : 'es';
        studioLangSelect.value = currentLang;
        document.documentElement.lang = currentLang;

        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (TRANSLATIONS[currentLang][key]) {
                el.textContent = TRANSLATIONS[currentLang][key];
            }
        });
        glossaryEl.placeholder = t('studio_ph_glossary');
        renderBookOverview();
    }

    studioLangSelect.onchange = () => {
        const nextLang = studioLangSelect.value;
        chrome.storage.local.set({ language: nextLang });
        applyStudioLanguage(nextLang);
    };

    // Real-time sync when user changes language in the extension popup while Studio is open
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.language?.newValue) {
            applyStudioLanguage(changes.language.newValue);
        }
    });

    function renderBookOverview() {
        if (!bookData) return;
        const chapters = Array.isArray(bookData.chapters) ? bookData.chapters : [];
        const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || NovelCleaner.countWords(c.text || '')), 0);

        bookTitleEl.textContent = bookData.novelTitle || t('placeholder_title');
        if (chapters.length === 0) {
            bookStatsEl.textContent = t('studio_no_chapters');
        } else {
            const capsLabel = t('pdf_stats').toLowerCase();
            const wordsLabel = t('pdf_words').toLowerCase();
            const compactWords = NovelCleaner.formatCompactNumber(totalWords);
            bookStatsEl.textContent = `${NovelCleaner.formatCompactNumber(chapters.length)} ${capsLabel} · ${compactWords} ${wordsLabel}${bookData.novelAuthor ? ' · ' + bookData.novelAuthor : ''}`;
        }

        const syn = (bookData.novelSynopsis || '').trim();
        bookSynopsisWrap.classList.remove('hidden');
        bookSynopsisText.textContent = syn || t('studio_no_synopsis');
    }

    function sleep(ms) {
        return new Promise(r => setTimeout(r, ms));
    }

    function formatClock(totalSeconds) {
        if (totalSeconds === null || totalSeconds === undefined || !isFinite(totalSeconds)) return '--:--';
        const sec = Math.max(0, Math.floor(totalSeconds));
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        const pad = (n) => String(n).padStart(2, '0');
        return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    }

    function startElapsedClock() {
        stopElapsedClock();
        jobStartTime = Date.now();
        metricElapsed.textContent = '00:00';
        elapsedTimer = setInterval(() => {
            const elapsedSec = (Date.now() - jobStartTime) / 1000;
            metricElapsed.textContent = formatClock(elapsedSec);
        }, 1000);
    }

    function stopElapsedClock() {
        if (elapsedTimer) {
            clearInterval(elapsedTimer);
            elapsedTimer = null;
        }
    }

    async function releaseTranslator() {
        if (translator) {
            const tr = translator;
            translator = null;
            activeWorkers = 0;
            try { await tr.delete(); } catch (_) {}
        }
    }

    window.addEventListener('beforeunload', () => {
        if (translator) {
            try { translator.delete(); } catch (_) {}
            translator = null;
            activeWorkers = 0;
        }
    });

    async function getTranslator(workerCount) {
        const count = Math.min(30, Math.max(1, Number(workerCount) || 1));
        if (translator && activeWorkers === count) return translator;
        await releaseTranslator();
        activeWorkers = count;
        translator = new BatchTranslator({
            workers: count,
            batchSize: 8,
            cacheSize: 0,
            workspace: 32,
            useNativeIntGemm: false,
            registryUrl: 'https://bergamot.s3.amazonaws.com/models/index.json'
        });
        return translator;
    }

    formatEl.onchange = () => {
        pdfSettingsEl.classList.toggle('hidden', formatEl.value !== 'pdf');
    };

    function syncCloudInputsVisibility() {
        const mode = trEngineEl.value;
        const showHf = mode === 'hf' || mode === 'both';
        const showModal = mode === 'modal' || mode === 'both';
        cloudUrlsPanel.classList.toggle('hidden', !showHf && !showModal);
        hfUrlWrap.classList.toggle('hidden', !showHf);
        modalUrlWrap.classList.toggle('hidden', !showModal);
        cloudUrlsPanel.style.gridTemplateColumns = (showHf && showModal) ? '1fr 1fr' : '1fr';
    }

    langPairEl.onchange = () => {
        const pair = langPairEl.value || '';
        const needsCloud = /(?:^|-)(?:ko|ja|zh)(?:-|$)/.test(pair);
        if (needsCloud && trEngineEl.value === 'local') {
            trEngineEl.value = 'hf';
            syncCloudInputsVisibility();
        }
    };

    trEngineEl.onchange = syncCloudInputsVisibility;

    let hfSaveTimer = null;
    hfUrlEl.oninput = () => {
        clearTimeout(hfSaveTimer);
        hfSaveTimer = setTimeout(() => {
            chrome.storage.local.set({ hfSpaceUrl: hfUrlEl.value.trim() });
        }, 250);
    };

    let modalSaveTimer = null;
    modalUrlEl.oninput = () => {
        clearTimeout(modalSaveTimer);
        modalSaveTimer = setTimeout(() => {
            chrome.storage.local.set({ modalTranslatorUrl: modalUrlEl.value.trim() });
        }, 250);
    };

    function normalizeCloudUrl(raw) {
        let clean = String(raw || '').trim().replace(/\/+$/, '');
        if (!clean) return '';
        // Auto-convert "https://huggingface.co/spaces/user/space" or "user/space" -> "https://user-space.hf.space"
        const hfPage = clean.match(/^https?:\/\/(?:www\.)?huggingface\.co\/spaces\/([^/\s]+)\/([^/\s]+)/i);
        if (hfPage) {
            return `https://${hfPage[1].toLowerCase()}-${hfPage[2].toLowerCase().replace(/[^a-z0-9-]/g, '-')}.hf.space`;
        }
        const shortPair = clean.match(/^([a-z0-9_-]+)\/([a-z0-9_.-]+)$/i);
        if (shortPair) {
            return `https://${shortPair[1].toLowerCase()}-${shortPair[2].toLowerCase().replace(/[^a-z0-9-]/g, '-')}.hf.space`;
        }
        if (!/^https?:\/\//i.test(clean)) return `https://${clean}`;
        return clean;
    }

    function cloudEndpoints(baseUrl) {
        const isHfSpace = /\.hf\.space$/i.test(baseUrl);
        return {
            health: isHfSpace ? `${baseUrl}/gradio_api/nsp_health` : `${baseUrl}/health`,
            translate: isHfSpace ? `${baseUrl}/gradio_api/nsp_translate` : `${baseUrl}/translate`
        };
    }

    async function testCloudEndpoint(inputEl, btnEl, storageKey) {
        const base = normalizeCloudUrl(inputEl.value);
        if (!base) {
            btnEl.textContent = 'URL requerida';
            return;
        }
        inputEl.value = base;
        chrome.storage.local.set({ [storageKey]: base });
        btnEl.disabled = true;
        btnEl.textContent = '...';
        try {
            const ep = cloudEndpoints(base);
            const resp = await fetch(ep.health, { method: 'GET', cache: 'no-store' });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            btnEl.textContent = data?.ok ? `OK (${data.workers || 1}x)` : 'OK';
        } catch (err) {
            btnEl.textContent = 'Error';
            console.warn('[Cloud Test]', err);
        } finally {
            btnEl.disabled = false;
        }
    }

    btnTestHf.onclick = () => testCloudEndpoint(hfUrlEl, btnTestHf, 'hfSpaceUrl');
    btnTestModal.onclick = () => testCloudEndpoint(modalUrlEl, btnTestModal, 'modalTranslatorUrl');

    const DEFAULT_HF_URL = 'https://srfrederick37-bergamot-space.hf.space';
    const DEFAULT_MODAL_URL = 'https://federicogamer15--novel-scraper-cloud-api.us-east.modal.run';

    chrome.storage.local.get([
        'chapters', 'novelTitle', 'novelAuthor', 'novelCover', 'novelSynopsis',
        'exportPrefs', 'language', 'glossaryText',
        'cloudTranslatorUrl', 'hfSpaceUrl', 'modalTranslatorUrl'
    ], (data) => {
        bookData = data || {};
        const chapters = Array.isArray(data.chapters) ? data.chapters : [];

        if (data.novelCover) {
            bookCover.src = data.novelCover;
            bookCover.classList.remove('hidden');
        }

        if (typeof data.glossaryText === 'string') {
            glossaryEl.value = data.glossaryText;
        }

        const savedHf = (data.hfSpaceUrl || data.cloudTranslatorUrl || '').trim();
        hfUrlEl.value = savedHf || DEFAULT_HF_URL;
        const savedModal = (typeof data.modalTranslatorUrl === 'string' ? data.modalTranslatorUrl.trim() : '');
        modalUrlEl.value = savedModal || DEFAULT_MODAL_URL;
        syncCloudInputsVisibility();

        rangeStartEl.max = Math.max(1, chapters.length);
        rangeEndEl.max = Math.max(1, chapters.length);
        rangeEndEl.value = Math.max(1, chapters.length);

        if (data.exportPrefs) {
            if (data.exportPrefs.theme) pdfThemeEl.value = data.exportPrefs.theme;
            if (data.exportPrefs.pageSize) pdfSizeEl.value = data.exportPrefs.pageSize;
            if (data.exportPrefs.fontFamily) pdfFontEl.value = data.exportPrefs.fontFamily;
        }

        if (chapters.length === 0) {
            btnRun.disabled = true;
        }

        applyStudioLanguage(data.language || 'es');
    });

    btnPause.onclick = () => {
        isPaused = !isPaused;
        btnPause.textContent = isPaused ? 'Reanudar' : 'Pausar';
        if (isPaused) logMain.textContent = 'Traducción en pausa.';
    };

    btnCancel.onclick = async () => {
        activeJobId++;
        isPaused = false;
        if (activeAbortController) {
            try { activeAbortController.abort(); } catch (_) {}
            activeAbortController = null;
        }
        stopElapsedClock();
        await releaseTranslator();
        resetControls();
        progressTitle.textContent = t('studio_cancelled');
        logMain.textContent = 'Proceso cancelado por el usuario.';
        progressPct.textContent = '0%';
        progressFill.style.width = '0%';
        metricElapsed.textContent = '00:00';
        metricEta.textContent = '--:--';
        metricCaps.textContent = '0 / 0';
    };

    function resetControls() {
        btnRun.disabled = false;
        btnPause.classList.add('hidden');
        btnCancel.classList.add('hidden');
        btnPause.textContent = 'Pausar';
        isPaused = false;
    }

    let glossarySaveTimer = null;
    glossaryEl.oninput = () => {
        clearTimeout(glossarySaveTimer);
        glossarySaveTimer = setTimeout(() => {
            chrome.storage.local.set({ glossaryText: glossaryEl.value });
        }, 250);
    };

    btnDetectNames.onclick = () => {
        const chapters = Array.isArray(bookData?.chapters) ? bookData.chapters : [];
        const extra = `${bookData?.novelTitle || ''}\n${bookData?.novelSynopsis || ''}`;
        const detected = NovelCleaner.extractProperNames(chapters, 80, extra);
        if (!detected.length) return;
        const existingLines = glossaryEl.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        const existingKeys = new Set(existingLines.map(l => l.split('=')[0].trim()));
        const additions = detected.filter(name => !existingKeys.has(name));
        glossaryEl.value = [...existingLines, ...additions].join('\n');
        chrome.storage.local.set({ glossaryText: glossaryEl.value });
        const scannedCount = Math.max(1, Math.ceil(chapters.length / 2));
        btnDetectNames.textContent = `${t('studio_btn_detect_names')} (${detected.length} · ${scannedCount}/${chapters.length})`;
    };

    async function translateOne(tr, from, to, text, glossaryEntries) {
        const clean = String(text || '').trim();
        if (!clean) return '';
        const { text: shielded, tokens } = NovelCleaner.shieldTerms(clean, glossaryEntries);
        const res = await tr.translate({ from, to, text: shielded, html: false, qualityScores: false });
        let out = (res && res.target && res.target.text) ? res.target.text.trim() : shielded;
        out = NovelCleaner.unshieldTerms(out, tokens);
        if (to === 'es') out = NovelCleaner.polishSpanish(out);
        return out;
    }

    async function translateBatchCloud(baseUrl, from, to, texts, glossaryEntries, jobId, signal) {
        const prepared = texts.map(raw => {
            const clean = String(raw || '').trim();
            if (!clean) return { empty: true, text: '', tokens: [] };
            const { text: shielded, tokens } = NovelCleaner.shieldTerms(clean, glossaryEntries);
            return { empty: false, text: shielded, tokens };
        });

        const nonEmptyIndices = [];
        const payloadTexts = [];
        prepared.forEach((p, idx) => {
            if (!p.empty) {
                nonEmptyIndices.push(idx);
                payloadTexts.push(p.text);
            }
        });
        if (!payloadTexts.length) return texts.map(() => '');

        let lastErr = null;
        const ep = cloudEndpoints(baseUrl);
        for (let attempt = 0; attempt < 6; attempt++) {
            if (jobId !== activeJobId || signal?.aborted) return texts.map(() => '');
            try {
                const resp = await fetch(ep.translate, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ from, to, texts: payloadTexts }),
                    signal
                });
                if (jobId !== activeJobId || signal?.aborted) return texts.map(() => '');
                if (resp.status === 502 || resp.status === 503 || resp.status === 504) {
                    if (jobId === activeJobId) logMain.textContent = `${t('studio_cloud_waking')} (${attempt + 1}/6)`;
                    await sleep(8000);
                    continue;
                }
                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => '');
                    throw new Error(`Cloud HTTP ${resp.status}: ${errTxt.slice(0, 120)}`);
                }
                const data = await resp.json();
                const translated = Array.isArray(data.translations) ? data.translations : [];
                const results = texts.map(() => '');
                nonEmptyIndices.forEach((origIdx, k) => {
                    let out = (translated[k] || prepared[origIdx].text).trim();
                    out = NovelCleaner.unshieldTerms(out, prepared[origIdx].tokens);
                    if (to === 'es') out = NovelCleaner.polishSpanish(out);
                    results[origIdx] = out;
                });
                return results;
            } catch (err) {
                if (jobId !== activeJobId || signal?.aborted || err?.name === 'AbortError') {
                    return texts.map(() => '');
                }
                lastErr = err;
                if (attempt < 5 && jobId === activeJobId) {
                    logMain.textContent = `${t('studio_cloud_waking')} (${attempt + 1}/6)`;
                    await sleep(5000);
                    continue;
                }
            }
        }
        throw lastErr || new Error('Cloud translation failed');
    }

    btnRun.onclick = async () => {
        const allChapters = Array.isArray(bookData?.chapters) ? bookData.chapters : [];
        if (!allChapters.length) return;

        // Abort any leftover previous job completely and start a fresh isolated job
        if (activeAbortController) {
            try { activeAbortController.abort(); } catch (_) {}
        }
        const myJobId = ++activeJobId;
        const myAbort = new AbortController();
        activeAbortController = myAbort;
        const isStale = () => myJobId !== activeJobId || myAbort.signal.aborted;

        const startIdx = Math.max(1, Math.min(allChapters.length, parseInt(rangeStartEl.value, 10) || 1)) - 1;
        const endIdx = Math.max(startIdx + 1, Math.min(allChapters.length, parseInt(rangeEndEl.value, 10) || allChapters.length));
        const selectedChapters = allChapters.slice(startIdx, endIdx);

        const pair = langPairEl.value;
        const format = formatEl.value;
        const [fromLang, toLang] = pair === 'original' ? ['original', 'original'] : pair.split('-');

        isPaused = false;
        btnRun.disabled = true;
        btnPause.classList.remove('hidden');
        btnCancel.classList.remove('hidden');
        progressCard.classList.remove('hidden');
        progressFill.style.width = '2%';
        progressPct.textContent = '0%';
        metricEta.textContent = '--:--';
        metricCaps.textContent = `0 / ${selectedChapters.length}`;

        startElapsedClock();

        let exportPayload = {
            ...bookData,
            chapters: selectedChapters
        };

        try {
            if (pair !== 'original') {
                const engineMode = trEngineEl.value || 'local';
                const isCloud = engineMode === 'hf' || engineMode === 'modal' || engineMode === 'both';
                const cloudUrls = [];
                if (engineMode === 'hf' || engineMode === 'both') {
                    const u = normalizeCloudUrl(hfUrlEl.value);
                    if (u) {
                        hfUrlEl.value = u;
                        chrome.storage.local.set({ hfSpaceUrl: u });
                        cloudUrls.push(u);
                    }
                }
                if (engineMode === 'modal' || engineMode === 'both') {
                    const u = normalizeCloudUrl(modalUrlEl.value);
                    if (u) {
                        modalUrlEl.value = u;
                        chrome.storage.local.set({ modalTranslatorUrl: u });
                        cloudUrls.push(u);
                    }
                }
                if (isCloud && cloudUrls.length === 0) {
                    throw new Error(t('studio_cloud_missing'));
                }
                if (engineMode === 'both' && cloudUrls.length < 2) {
                    throw new Error(t('studio_cloud_missing'));
                }

                let rrCounter = 0;
                async function translateViaCloudPool(texts, glossaryEntries) {
                    const startPos = rrCounter++ % cloudUrls.length;
                    let lastErr = null;
                    for (let offset = 0; offset < cloudUrls.length; offset++) {
                        if (isStale()) return texts.map(() => '');
                        const targetUrl = cloudUrls[(startPos + offset) % cloudUrls.length];
                        try {
                            return await translateBatchCloud(targetUrl, fromLang, toLang, texts, glossaryEntries, myJobId, myAbort.signal);
                        } catch (err) {
                            if (isStale()) return texts.map(() => '');
                            lastErr = err;
                            if (offset + 1 < cloudUrls.length) {
                                console.warn(`[Dual Cloud] Failover from ${targetUrl}:`, err);
                            }
                        }
                    }
                    throw lastErr;
                }

                const parallelCount = Math.min(30, Math.max(1, parseInt(parallelEl.value, 10) || 1));
                const tr = !isCloud ? await getTranslator(parallelCount) : null;
                if (isStale()) return;

                const userGlossary = NovelCleaner.parseGlossary(glossaryEl.value);
                const userSources = new Set(userGlossary.map(g => g.source));
                const builtinExtra = (fromLang === 'en' && toLang === 'es')
                    ? NovelCleaner.BUILTIN_WEB_NOVEL_ES.filter(g => !userSources.has(g.source))
                    : [];
                const glossaryEntries = [...userGlossary, ...builtinExtra].sort((a, b) => b.source.length - a.source.length);
                const cloudTag = engineMode === 'both' ? 'HF+MODAL' : (engineMode === 'modal' ? 'MODAL' : 'HF');
                const modeLabel = isCloud ? `${cloudTag} · ${parallelCount}x` : `${parallelCount}x`;
                progressTitle.textContent = `${t('studio_loading_model')} (${fromLang.toUpperCase()} -> ${toLang.toUpperCase()} · ${modeLabel})`;
                logMain.textContent = isCloud ? t('studio_cloud_waking') : t('studio_loading_model');

                // Warm up & translate title + synopsis
                let trTitle = '';
                let trSynopsis = '';
                if (isCloud) {
                    const [tTitle, tSyn] = await translateViaCloudPool(
                        [bookData.novelTitle || '', bookData.novelSynopsis || ''],
                        glossaryEntries
                    );
                    trTitle = tTitle;
                    trSynopsis = tSyn;
                } else {
                    [trTitle, trSynopsis] = await Promise.all([
                        translateOne(tr, fromLang, toLang, bookData.novelTitle || '', glossaryEntries),
                        translateOne(tr, fromLang, toLang, bookData.novelSynopsis || '', glossaryEntries)
                    ]);
                }
                if (isStale()) return;

                const translationStart = Date.now();
                const total = selectedChapters.length;
                const translatedChapters = new Array(total);
                let nextIdx = 0;
                let completed = 0;
                progressTitle.textContent = `${t('studio_translating')} (${fromLang.toUpperCase()} -> ${toLang.toUpperCase()} · ${modeLabel})`;

                const runChapterWorker = async () => {
                    while (true) {
                        while (isPaused && !isStale()) {
                            await sleep(250);
                        }
                        if (isStale()) return;

                        const i = nextIdx++;
                        if (i >= total) return;

                        const ch = selectedChapters[i];
                        const paras = Array.isArray(ch.paragraphs) && ch.paragraphs.length
                            ? ch.paragraphs
                            : String(ch.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

                        if (!isStale()) {
                            logMain.textContent = `${t('studio_translating_cap')} ${i + 1} / ${total}: ${ch.title || (t('chapter_default') + ' ' + (startIdx + i + 1))}`;
                        }

                        let newTitle = '';
                        let newParas = [];
                        if (isCloud) {
                            const out = await translateViaCloudPool(
                                [ch.title || '', ...paras],
                                glossaryEntries
                            );
                            [newTitle, ...newParas] = out;
                        } else {
                            [newTitle, ...newParas] = await Promise.all([
                                translateOne(tr, fromLang, toLang, ch.title || '', glossaryEntries),
                                ...paras.map(p => translateOne(tr, fromLang, toLang, p, glossaryEntries))
                            ]);
                        }
                        if (isStale()) return;

                        const cleanParas = newParas.filter(Boolean);
                        const text = cleanParas.join('\n\n');
                        translatedChapters[i] = {
                            ...ch,
                            title: newTitle || ch.title,
                            paragraphs: cleanParas,
                            text,
                            wordCount: NovelCleaner.countWords(text)
                        };

                        completed++;
                        const pct = Math.round((completed / total) * 100);
                        const elapsedMs = Date.now() - translationStart;
                        const etaSec = completed < total ? Math.max(1, Math.round(((total - completed) * (elapsedMs / completed)) / 1000)) : 0;

                        if (!isStale()) {
                            progressPct.textContent = `${pct}%`;
                            progressFill.style.width = `${Math.max(2, Math.round(pct * 0.9))}%`;
                            metricCaps.textContent = `${completed} / ${total}`;
                            metricEta.textContent = formatClock(etaSec);
                        }
                    }
                };

                await Promise.all(Array.from({ length: Math.min(parallelCount, total) }, () => runChapterWorker()));
                if (isStale()) return;
                // Free all WASM worker memory immediately before PDF/EPUB packaging
                await releaseTranslator();
                if (isStale()) return;

                exportPayload = {
                    ...bookData,
                    novelTitle: trTitle || bookData.novelTitle,
                    novelSynopsis: trSynopsis || bookData.novelSynopsis,
                    chapters: translatedChapters
                };
            }

            if (isStale()) return;

            progressTitle.textContent = `${t('studio_packaging')} (${format.toUpperCase()})`;
            logMain.textContent = t('studio_packaging');
            const exportLang = toLang === 'original' ? (bookData.language || 'es') : toLang;
            const filename = NovelCleaner.buildExportFilename(exportPayload, format, { translateLang: toLang });

            if (format === 'epub') {
                const bytes = NovelExporter.buildEpubBytes(exportPayload, { lang: exportLang });
                NovelExporter.downloadBlob(new Blob([bytes], { type: 'application/epub+zip' }), filename);
            } else if (format === 'txt') {
                const txt = NovelExporter.buildTxtContent(exportPayload, { lang: exportLang });
                NovelExporter.downloadBlob(new Blob([txt], { type: 'text/plain;charset=utf-8' }), filename);
            } else {
                const doc = await NovelExporter.generatePDF(
                    exportPayload,
                    {
                        lang: exportLang,
                        theme: pdfThemeEl.value,
                        pageSize: pdfSizeEl.value,
                        fontFamily: pdfFontEl.value,
                        fontSize: (bookData.exportPrefs && bookData.exportPrefs.fontSize) || 11
                    },
                    (pct) => {
                        if (!isStale()) progressFill.style.width = `${90 + Math.round(pct * 0.1)}%`;
                    }
                );
                if (isStale()) return;
                doc.save(filename);
            }

            if (isStale()) return;
            stopElapsedClock();
            const totalElapsed = formatClock((Date.now() - jobStartTime) / 1000);
            metricElapsed.textContent = totalElapsed;
            metricEta.textContent = '00:00';
            progressFill.style.width = '100%';
            progressPct.textContent = '100%';
            progressTitle.textContent = t('studio_done');
            logMain.textContent = `${t('studio_downloaded')} ${filename} (${totalElapsed})`;
        } catch (err) {
            if (isStale()) return;
            stopElapsedClock();
            await releaseTranslator();
            console.error('Studio error:', err);
            progressTitle.textContent = 'Error';
            logMain.textContent = `${err.message || err}`;
        } finally {
            if (myJobId === activeJobId) {
                activeAbortController = null;
                resetControls();
            }
        }
    };
});
