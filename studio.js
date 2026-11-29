/**
 * Novel Scraper Pro v7.1 — Bergamot C++ WASM Offline Translation Studio
 * Multi-worker IntGEMM local neural translation (~10x-20x faster than ONNX Transformers.js)
 * with live ticking Elapsed Time, ETA, Pause/Resume/Cancel, and PDF/EPUB/TXT export.
 */

import { BatchTranslator } from './lib/bergamot/translator.js';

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
    const metricElapsed = document.getElementById('metric-elapsed');
    const metricEta = document.getElementById('metric-eta');
    const metricCaps = document.getElementById('metric-caps');
    const logMain = document.getElementById('log-main');
    const previewBox = document.getElementById('preview-box');
    const previewTitle = document.getElementById('preview-title');
    const previewBody = document.getElementById('preview-body');

    let bookData = null;
    let translator = null;
    let isPaused = false;
    let isCancelled = false;
    let elapsedTimer = null;
    let jobStartTime = 0;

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

    function getTranslator() {
        if (translator) return translator;
        const cores = navigator.hardwareConcurrency || 4;
        const workerCount = Math.min(4, Math.max(2, Math.floor(cores / 2)));
        translator = new BatchTranslator({
            workers: workerCount,
            batchSize: 16,
            cacheSize: 20000,
            useNativeIntGemm: false,
            registryUrl: 'https://bergamot.s3.amazonaws.com/models/index.json',
            onerror: (err) => {
                console.error('Bergamot worker error:', err);
                logMain.textContent = `Error del worker: ${err.message || err}`;
            }
        });
        return translator;
    }

    formatEl.onchange = () => {
        pdfSettingsEl.classList.toggle('hidden', formatEl.value !== 'pdf');
    };

    chrome.storage.local.get([
        'chapters', 'novelTitle', 'novelAuthor', 'novelCover', 'novelSynopsis', 'exportPrefs', 'language'
    ], (data) => {
        bookData = data || {};
        const chapters = Array.isArray(data.chapters) ? data.chapters : [];
        const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || NovelCleaner.countWords(c.text || '')), 0);

        bookTitleEl.textContent = data.novelTitle || 'Novela sin título';
        bookStatsEl.textContent = `${chapters.length} capítulos · ${totalWords.toLocaleString()} palabras${data.novelAuthor ? ' · ' + data.novelAuthor : ''}`;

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
        btnPause.textContent = isPaused ? 'Reanudar' : 'Pausar';
        if (isPaused) logMain.textContent = 'Traducción en pausa.';
    };

    btnCancel.onclick = async () => {
        isCancelled = true;
        isPaused = false;
        stopElapsedClock();
        if (translator) {
            try { await translator.delete(); } catch (_) {}
            translator = null;
        }
        resetControls();
        progressTitle.textContent = 'Cancelado';
        logMain.textContent = 'Proceso cancelado por el usuario.';
        metricEta.textContent = '--:--';
    };

    function resetControls() {
        btnRun.disabled = false;
        btnPause.classList.add('hidden');
        btnCancel.classList.add('hidden');
        btnPause.textContent = 'Pausar';
        isPaused = false;
    }

    async function translateOne(tr, from, to, text) {
        const clean = String(text || '').trim();
        if (!clean) return '';
        const res = await tr.translate({ from, to, text: clean, html: false, qualityScores: false });
        return (res && res.target && res.target.text) ? res.target.text.trim() : clean;
    }

    btnRun.onclick = async () => {
        const allChapters = Array.isArray(bookData?.chapters) ? bookData.chapters : [];
        if (!allChapters.length) return;

        const startIdx = Math.max(1, Math.min(allChapters.length, parseInt(rangeStartEl.value, 10) || 1)) - 1;
        const endIdx = Math.max(startIdx + 1, Math.min(allChapters.length, parseInt(rangeEndEl.value, 10) || allChapters.length));
        const selectedChapters = allChapters.slice(startIdx, endIdx);

        const pair = langPairEl.value;
        const format = formatEl.value;
        const [fromLang, toLang] = pair === 'original' ? ['original', 'original'] : pair.split('-');

        isCancelled = false;
        isPaused = false;
        btnRun.disabled = true;
        btnPause.classList.remove('hidden');
        btnCancel.classList.remove('hidden');
        progressCard.classList.remove('hidden');
        previewBox.classList.add('hidden');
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
                const tr = getTranslator();
                progressTitle.textContent = `Cargando modelo Bergamot (${fromLang.toUpperCase()} -> ${toLang.toUpperCase()})...`;
                logMain.textContent = 'Descargando modelo cuantizado (~17 MB solo la primera vez) e iniciando workers WASM...';

                // Warm up & translate title + synopsis
                const [trTitle, trSynopsis] = await Promise.all([
                    translateOne(tr, fromLang, toLang, bookData.novelTitle || ''),
                    translateOne(tr, fromLang, toLang, bookData.novelSynopsis || '')
                ]);
                if (isCancelled) return;

                const translationStart = Date.now();
                const total = selectedChapters.length;
                const translatedChapters = [];
                progressTitle.textContent = `Traduciendo localmente (${fromLang.toUpperCase()} -> ${toLang.toUpperCase()})`;

                for (let i = 0; i < total; i++) {
                    while (isPaused && !isCancelled) {
                        await sleep(250);
                    }
                    if (isCancelled) return;

                    const ch = selectedChapters[i];
                    const paras = Array.isArray(ch.paragraphs) && ch.paragraphs.length
                        ? ch.paragraphs
                        : String(ch.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

                    logMain.textContent = `Traduciendo capítulo ${i + 1} de ${total}: ${ch.title || ('Capítulo ' + (startIdx + i + 1))}`;

                    // Dispatch title + all paragraphs together so Bergamot packs them into fast IntGEMM batches
                    const [newTitle, ...newParas] = await Promise.all([
                        translateOne(tr, fromLang, toLang, ch.title || ''),
                        ...paras.map(p => translateOne(tr, fromLang, toLang, p))
                    ]);
                    if (isCancelled) return;

                    const cleanParas = newParas.filter(Boolean);
                    const text = cleanParas.join('\n\n');
                    translatedChapters.push({
                        ...ch,
                        title: newTitle || ch.title,
                        paragraphs: cleanParas,
                        text,
                        wordCount: NovelCleaner.countWords(text)
                    });

                    const done = i + 1;
                    const pct = Math.round((done / total) * 100);
                    const elapsedMs = Date.now() - translationStart;
                    const etaSec = done < total ? Math.max(1, Math.round(((total - done) * (elapsedMs / done)) / 1000)) : 0;

                    progressPct.textContent = `${pct}%`;
                    progressFill.style.width = `${Math.max(2, Math.round(pct * 0.9))}%`;
                    metricCaps.textContent = `${done} / ${total}`;
                    metricEta.textContent = formatClock(etaSec);

                    previewBox.classList.remove('hidden');
                    previewTitle.textContent = newTitle || `Capítulo ${startIdx + done}`;
                    previewBody.textContent = cleanParas.slice(0, 2).join('\n\n');
                }

                exportPayload = {
                    ...bookData,
                    novelTitle: trTitle || bookData.novelTitle,
                    novelSynopsis: trSynopsis || bookData.novelSynopsis,
                    chapters: translatedChapters
                };
            }

            if (isCancelled) return;

            progressTitle.textContent = `Generando archivo ${format.toUpperCase()}...`;
            logMain.textContent = `Empaquetando ${exportPayload.chapters.length} capítulos...`;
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
                        progressFill.style.width = `${90 + Math.round(pct * 0.1)}%`;
                    }
                );
                doc.save(filename);
            }

            stopElapsedClock();
            const totalElapsed = formatClock((Date.now() - jobStartTime) / 1000);
            metricElapsed.textContent = totalElapsed;
            metricEta.textContent = '00:00';
            progressFill.style.width = '100%';
            progressPct.textContent = '100%';
            progressTitle.textContent = 'Completado';
            logMain.textContent = `Descargado: ${filename} (en ${totalElapsed})`;
        } catch (err) {
            stopElapsedClock();
            console.error('Studio error:', err);
            progressTitle.textContent = 'Error';
            logMain.textContent = `${err.message || err}`;
        } finally {
            resetControls();
        }
    };
});
