/**
 * Novel Scraper Pro v7.0 — Offline AI Translation & Export Studio
 * Runs in its own dedicated extension tab so long translations (500–1000 chapters)
 * never terminate when switching tabs or clicking outside the popup.
 */

document.addEventListener('DOMContentLoaded', () => {
    const bookCover = document.getElementById('book-cover');
    const bookTitleEl = document.getElementById('book-title');
    const bookStatsEl = document.getElementById('book-stats');
    const langPairEl = document.getElementById('lang-pair');
    const formatEl = document.getElementById('export-format');
    const rangeStartEl = document.getElementById('range-start');
    const rangeEndEl = document.getElementById('range-end');
    const pdfSettingsEl = document.getElementById('pdf-settings');
    const pdfThemeEl = document.getElementById('pdf-theme');
    const pdfSizeEl = document.getElementById('pdf-size');
    const pdfFontEl = document.getElementById('pdf-font');
    const btnRun = document.getElementById('btn-run');
    const btnPause = document.getElementById('btn-pause');
    const btnCancel = document.getElementById('btn-cancel');
    const progressCard = document.getElementById('progress-card');
    const progressTitle = document.getElementById('progress-title');
    const progressPct = document.getElementById('progress-pct');
    const progressFill = document.getElementById('progress-fill');
    const logMain = document.getElementById('log-main');
    const logEta = document.getElementById('log-eta');
    const previewBox = document.getElementById('preview-box');
    const previewTitle = document.getElementById('preview-title');
    const previewBody = document.getElementById('preview-body');

    let bookData = null;
    let worker = null;
    let isPaused = false;
    let isCancelled = false;
    let reqCounter = 0;
    const pendingRequests = new Map();

    function sleep(ms) {
        return new Promise(r => setTimeout(r, ms));
    }

    function formatEta(sec) {
        if (sec === null || sec === undefined) return 'Calculando...';
        if (sec <= 0) return '0s';
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        if (h > 0) return `${h}h ${m}m ${s}s`;
        if (m > 0) return `${m}m ${s}s`;
        return `${s}s`;
    }

    function ensureWorker() {
        if (worker) return worker;
        worker = new Worker(chrome.runtime.getURL('local_worker.js'), { type: 'module' });
        worker.onmessage = (e) => {
            const msg = e.data || {};
            if (msg.type === 'model-status') {
                if (msg.status === 'loading') {
                    progressTitle.textContent = `Cargando modelo neuronal local (${msg.repo})...`;
                    logMain.textContent = 'Descargando / verificando caché del modelo local (~45 MB solo la primera vez)...';
                } else if (msg.status === 'ready') {
                    progressTitle.textContent = 'Modelo local listo — Traduciendo...';
                }
                return;
            }
            if (msg.type === 'model-progress') {
                const pct = msg.progress || 0;
                progressPct.textContent = `${pct}%`;
                progressFill.style.width = `${pct}%`;
                logMain.textContent = `Descargando modelo local: ${msg.file} (${pct}%)`;
                return;
            }
            const handler = pendingRequests.get(msg.id);
            if (!handler) return;
            pendingRequests.delete(msg.id);
            if (msg.type === 'error') {
                handler.reject(new Error(msg.error));
            } else {
                handler.resolve(msg);
            }
        };
        worker.onerror = (err) => {
            const detail = err?.message || `${err?.filename || 'local_worker.js'}:${err?.lineno || '?'}`;
            console.error('Worker onerror:', err);
            for (const [, h] of pendingRequests) {
                h.reject(new Error(`Worker error (${detail})`));
            }
            pendingRequests.clear();
        };
        return worker;
    }

    function workerCall(payload) {
        return new Promise((resolve, reject) => {
            const id = ++reqCounter;
            pendingRequests.set(id, { resolve, reject });
            ensureWorker().postMessage({ ...payload, id });
        });
    }

    formatEl.onchange = () => {
        pdfSettingsEl.classList.toggle('hidden', formatEl.value !== 'pdf');
    };

    // Load saved novel & user export preferences
    chrome.storage.local.get([
        'chapters', 'novelTitle', 'novelAuthor', 'novelCover', 'novelSynopsis', 'exportPrefs', 'language'
    ], (data) => {
        bookData = data || {};
        const chapters = Array.isArray(data.chapters) ? data.chapters : [];
        const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || NovelCleaner.countWords(c.text || '')), 0);

        bookTitleEl.textContent = data.novelTitle || 'Novela sin título';
        bookStatsEl.textContent = `${chapters.length} capítulos • ${totalWords.toLocaleString()} palabras${data.novelAuthor ? ' • ' + data.novelAuthor : ''}`;

        if (data.novelCover) {
            bookCover.src = data.novelCover;
            bookCover.classList.remove('hidden');
        }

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
            bookStatsEl.textContent = 'No hay capítulos descargados todavía. Usa la extensión en una novela primero.';
        }
    });

    btnPause.onclick = () => {
        isPaused = !isPaused;
        btnPause.textContent = isPaused ? '▶ Reanudar' : '⏸ Pausar';
        if (isPaused) logEta.textContent = '⏸ Traducción en pausa...';
    };

    btnCancel.onclick = () => {
        isCancelled = true;
        isPaused = false;
        if (worker) {
            worker.terminate();
            worker = null;
        }
        pendingRequests.clear();
        resetControls();
        logMain.textContent = '⏹ Proceso cancelado por el usuario.';
        logEta.textContent = '';
    };

    function resetControls() {
        btnRun.disabled = false;
        btnPause.classList.add('hidden');
        btnCancel.classList.add('hidden');
        btnPause.textContent = '⏸ Pausar';
        isPaused = false;
    }

    btnRun.onclick = async () => {
        const allChapters = Array.isArray(bookData?.chapters) ? bookData.chapters : [];
        if (!allChapters.length) return;

        const startIdx = Math.max(1, Math.min(allChapters.length, parseInt(rangeStartEl.value, 10) || 1)) - 1;
        const endIdx = Math.max(startIdx + 1, Math.min(allChapters.length, parseInt(rangeEndEl.value, 10) || allChapters.length));
        const selectedChapters = allChapters.slice(startIdx, endIdx);

        const pair = langPairEl.value;
        const format = formatEl.value;
        const targetLang = pair === 'original' ? 'original' : pair.split('-')[1];

        isCancelled = false;
        isPaused = false;
        btnRun.disabled = true;
        btnPause.classList.remove('hidden');
        btnCancel.classList.remove('hidden');
        progressCard.classList.remove('hidden');
        previewBox.classList.add('hidden');
        progressFill.style.width = '2%';
        progressPct.textContent = '0%';
        logEta.textContent = '';

        let exportPayload = {
            ...bookData,
            chapters: selectedChapters
        };

        try {
            if (pair !== 'original') {
                await workerCall({ type: 'init', pair });
                if (isCancelled) return;

                const startTime = Date.now();
                const total = selectedChapters.length;
                progressTitle.textContent = `Traduciendo localmente (${pair.toUpperCase()})...`;

                // Translate title & synopsis
                const trTitle = bookData.novelTitle
                    ? (await workerCall({ type: 'translate-text', pair, text: bookData.novelTitle })).text
                    : '';
                const trSynopsis = bookData.novelSynopsis
                    ? (await workerCall({ type: 'translate-text', pair, text: bookData.novelSynopsis })).text
                    : '';

                const translatedChapters = [];

                for (let i = 0; i < total; i++) {
                    while (isPaused && !isCancelled) {
                        await sleep(300);
                    }
                    if (isCancelled) return;

                    const ch = selectedChapters[i];
                    const paras = Array.isArray(ch.paragraphs) && ch.paragraphs.length
                        ? ch.paragraphs
                        : String(ch.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

                    logMain.textContent = `🧠 Traduciendo capítulo ${i + 1} / ${total}: ${ch.title || ('Cap ' + (startIdx + i + 1))}`;

                    const res = await workerCall({
                        type: 'translate-chapter',
                        pair,
                        title: ch.title || '',
                        paragraphs: paras
                    });
                    if (isCancelled) return;

                    const text = res.paragraphs.join('\n\n');
                    translatedChapters.push({
                        ...ch,
                        title: res.title || ch.title,
                        paragraphs: res.paragraphs,
                        text,
                        wordCount: NovelCleaner.countWords(text)
                    });

                    const done = i + 1;
                    const pct = Math.round((done / total) * 100);
                    const elapsedMs = Date.now() - startTime;
                    const etaSec = done < total ? Math.max(1, Math.round(((total - done) * (elapsedMs / done)) / 1000)) : 0;

                    progressPct.textContent = `${pct}%`;
                    progressFill.style.width = `${Math.max(2, Math.round(pct * 0.9))}%`;
                    logEta.textContent = `⏱ Restante aprox: ${formatEta(etaSec)} (${done} / ${total} caps)`;

                    previewBox.classList.remove('hidden');
                    previewTitle.textContent = res.title || `Capítulo ${startIdx + done}`;
                    previewBody.textContent = res.paragraphs.slice(0, 2).join('\n\n');
                }

                exportPayload = {
                    ...bookData,
                    novelTitle: trTitle || bookData.novelTitle,
                    novelSynopsis: trSynopsis || bookData.novelSynopsis,
                    chapters: translatedChapters
                };
            }

            if (isCancelled) return;

            // Export file
            progressTitle.textContent = `Generando archivo ${format.toUpperCase()}...`;
            logMain.textContent = `📦 Empaquetando ${exportPayload.chapters.length} capítulos...`;
            const exportLang = targetLang === 'original' ? (bookData.language || 'es') : targetLang;
            const filename = NovelCleaner.buildExportFilename(exportPayload, format, { translateLang: targetLang });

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
                        progressFill.style.width = `${90 + Math.round(pct * 0.1)}%`;
                    }
                );
                doc.save(filename);
            }

            progressFill.style.width = '100%';
            progressPct.textContent = '100%';
            progressTitle.textContent = '¡Completado!';
            logMain.textContent = `✓ Descargado: ${filename}`;
            logEta.textContent = '';
        } catch (err) {
            console.error('Studio error:', err);
            progressTitle.textContent = 'Error';
            logMain.textContent = `✕ ${err.message || err}`;
            logEta.textContent = '';
        } finally {
            resetControls();
        }
    };
});
