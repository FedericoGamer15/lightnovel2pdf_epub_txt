/**
 * Novel Scraper Pro v6.0 — Popup Controller
 * Handles UI state, Auto-Detect, Wizard launch, Dual-Engine controls,
 * Metadata editing, Chapter Manager, and direct PDF/EPUB/TXT export.
 */

document.addEventListener('DOMContentLoaded', () => {
    const langSelect = document.getElementById('lang-select');
    const profilePill = document.getElementById('profile-pill');
    const btnAutoDetect = document.getElementById('btn-autodetect');
    const btnWizard = document.getElementById('btn-wizard');
    const panelAction = document.getElementById('panel-action');
    const panelExport = document.getElementById('panel-export');
    const scraperOptions = document.getElementById('scraper-options');
    const chaptersCountEl = document.getElementById('chapters-count');
    const wordsCountEl = document.getElementById('words-count');
    const engineSelect = document.getElementById('engine-select');
    const delayInput = document.getElementById('delay-input');
    const tocOptionsRow = document.getElementById('toc-options-row');
    const tocConcurrency = document.getElementById('toc-concurrency');
    const tocCountDisplay = document.getElementById('toc-count-display');
    const inputTotal = document.getElementById('total-chapters-input');
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnStop = document.getElementById('btn-stop');
    const formatTabs = document.querySelectorAll('.format-tab');
    const pdfOptions = document.getElementById('pdf-options');
    const pdfTheme = document.getElementById('pdf-theme');
    const pdfSize = document.getElementById('pdf-size');
    const pdfFont = document.getElementById('pdf-font');
    const pdfFontSize = document.getElementById('pdf-fontsize');
    const fontSizeVal = document.getElementById('fontsize-val');
    const btnExport = document.getElementById('btn-export');
    const btnOpenStudio = document.getElementById('btn-open-studio');
    const exportProgressWrap = document.getElementById('export-progress-wrap');
    const exportProgressFill = document.getElementById('export-progress-fill');
    const exportLog = document.getElementById('export-log');
    const coverThumb = document.getElementById('cover-thumb');
    const coverStatus = document.getElementById('cover-status');
    const btnCoverUpload = document.getElementById('btn-cover-upload');
    const btnCoverRemove = document.getElementById('btn-cover-remove');
    const popupCoverInput = document.getElementById('popup-cover-input');
    const metaTitle = document.getElementById('meta-title');
    const metaAuthor = document.getElementById('meta-author');
    const metaSynopsis = document.getElementById('meta-synopsis');
    const detailsChapters = document.getElementById('details-chapters');
    const chapterListEl = document.getElementById('chapter-list');
    const btnClearChapters = document.getElementById('btn-clear-chapters');
    const btnClear = document.getElementById('btn-clear');
    const statusText = document.getElementById('status-text');

    let currentLang = 'es';
    let selectedFormat = 'pdf';
    let metaSaveTimer = null;
    let lastStatusKey = '';
    let lastStatusSuffix = '';
    let lastStatusType = '';

    function t(key) {
        return (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) || key;
    }

    function setStatus(msgOrKey, type = '', suffix = '') {
        if (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][msgOrKey]) {
            lastStatusKey = msgOrKey;
            lastStatusSuffix = suffix;
            lastStatusType = type;
            statusText.textContent = t(msgOrKey) + suffix;
        } else {
            lastStatusKey = '';
            lastStatusSuffix = '';
            lastStatusType = type;
            statusText.textContent = msgOrKey;
        }
        statusText.className = type;
    }

    function populateLanguages() {
        langSelect.innerHTML = '';
        Object.keys(TRANSLATIONS).forEach(code => {
            const opt = document.createElement('option');
            opt.value = code;
            opt.textContent = TRANSLATIONS[code].lang_code || code.toUpperCase();
            langSelect.appendChild(opt);
        });
    }
    populateLanguages();

    function applyTranslations(lang) {
        currentLang = TRANSLATIONS[lang] ? lang : 'es';
        langSelect.value = currentLang;

        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (TRANSLATIONS[currentLang][key]) {
                el.textContent = TRANSLATIONS[currentLang][key];
            }
        });

        inputTotal.placeholder = t('placeholder_caps');
        metaTitle.placeholder = t('placeholder_title');
        metaAuthor.placeholder = t('placeholder_author');
        metaSynopsis.placeholder = t('placeholder_synopsis');
        if (btnClearChapters) btnClearChapters.title = t('tip_clear_chapters');
        if (lastStatusKey) {
            statusText.textContent = t(lastStatusKey) + lastStatusSuffix;
            statusText.className = lastStatusType;
        }
        updateExportButtonLabel();
        updateUI();
    }

    function updateExportButtonLabel() {
        const key = selectedFormat === 'epub'
            ? 'btn_export_epub'
            : (selectedFormat === 'txt' ? 'btn_export_txt' : 'btn_export_pdf');
        btnExport.textContent = t(key);
    }

    /**
     * Safely sends a message to the active tab without uncaught runtime errors.
     */
    function sendToActiveTab(payload) {
        return new Promise((resolve) => {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                const tabId = tabs[0]?.id;
                if (!tabId) {
                    resolve({ error: 'no_tab' });
                    return;
                }
                chrome.tabs.sendMessage(tabId, payload, (response) => {
                    if (chrome.runtime.lastError) {
                        resolve({ error: chrome.runtime.lastError.message });
                    } else {
                        resolve(response || { ok: true });
                    }
                });
            });
        });
    }

    /**
     * Checks if the active tab's hostname already has a saved site profile and loads it.
     */
    async function tryLoadDomainProfile() {
        const ping = await sendToActiveTab({ action: 'ping' });
        if (!ping || ping.error || !ping.hostname) return;

        chrome.storage.local.get(['selectors', 'siteProfiles'], (res) => {
            const hasConfig = res.selectors && res.selectors.content && res.selectors.nextBtn;
            const profile = res.siteProfiles?.[ping.hostname];
            if (!hasConfig && profile?.selectors?.content && profile?.selectors?.nextBtn) {
                chrome.storage.local.set({ selectors: profile.selectors }, () => {
                    profilePill.classList.remove('hidden');
                    updateUI();
                });
            } else if (profile?.selectors) {
                profilePill.classList.remove('hidden');
            }
        });
    }

    function formatWordCount(n) {
        return NovelCleaner.formatCompactNumber(n);
    }

    function renderChapterList(chapters) {
        chapterListEl.innerHTML = '';
        if (!chapters.length) {
            detailsChapters.classList.add('hidden');
            return;
        }
        detailsChapters.classList.remove('hidden');

        chapters.forEach((ch, idx) => {
            const row = document.createElement('div');
            row.className = 'chapter-item';

            const titleSpan = document.createElement('span');
            titleSpan.className = 'chapter-item-title';
            titleSpan.textContent = `${idx + 1}. ${ch.title || (t('chapter_default') + ' ' + (idx + 1))}`;

            const wordsSpan = document.createElement('span');
            wordsSpan.className = 'chapter-item-words';
            const wc = ch.wordCount || NovelCleaner.countWords(ch.text || '');
            wordsSpan.textContent = `${wc}w`;

            const delBtn = document.createElement('button');
            delBtn.className = 'chapter-del-btn';
            delBtn.textContent = '✕';
            delBtn.onclick = () => removeChapterAt(idx);

            row.append(titleSpan, wordsSpan, delBtn);
            chapterListEl.appendChild(row);
        });
    }

    function removeChapterAt(index) {
        chrome.storage.local.get(['chapters'], (res) => {
            const chapters = Array.isArray(res.chapters) ? res.chapters : [];
            chapters.splice(index, 1);
            chrome.storage.local.set({ chapters }, updateUI);
        });
    }

    function updateUI() {
        chrome.storage.local.get([
            'isScraping', 'isPaused', 'chapters', 'selectors', 'totalChaptersTarget',
            'engine', 'delayMs', 'novelTitle', 'novelAuthor', 'novelSynopsis', 'novelCover',
            'exportPrefs', 'tocLinks', 'tocConcurrency'
        ], (data) => {
            const chapters = Array.isArray(data.chapters) ? data.chapters : [];
            const tocLinks = Array.isArray(data.tocLinks) ? data.tocLinks : [];
            const count = chapters.length;
            const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || NovelCleaner.countWords(c.text || '')), 0);
            const hasConfig = Boolean(data.selectors && data.selectors.content && (data.selectors.nextBtn || tocLinks.length >= 3));

            chaptersCountEl.textContent = count;
            wordsCountEl.textContent = formatWordCount(totalWords);
            if (tocCountDisplay) tocCountDisplay.textContent = `${tocLinks.length} ${t('hud_caps').toLowerCase()}`;
            if (data.tocConcurrency && tocConcurrency) tocConcurrency.value = String(data.tocConcurrency);

            // Cover preview state
            if (data.novelCover) {
                coverThumb.src = data.novelCover;
                coverThumb.classList.remove('hidden');
                coverStatus.textContent = '✓ OK';
                coverStatus.style.color = '#86efac';
                btnCoverRemove.classList.remove('hidden');
            } else {
                coverThumb.removeAttribute('src');
                coverThumb.classList.add('hidden');
                coverStatus.textContent = t('cover_none');
                coverStatus.style.color = '';
                btnCoverRemove.classList.add('hidden');
            }

            if (data.totalChaptersTarget !== undefined) inputTotal.value = data.totalChaptersTarget || '';
            if (data.engine) {
                engineSelect.value = data.engine;
            } else {
                engineSelect.value = tocLinks.length >= 3 ? 'toc' : 'turbo';
            }
            if (tocOptionsRow) tocOptionsRow.classList.toggle('hidden', engineSelect.value !== 'toc');
            if (data.delayMs) delayInput.value = data.delayMs;

            if (document.activeElement !== metaTitle) metaTitle.value = data.novelTitle || '';
            if (document.activeElement !== metaAuthor) metaAuthor.value = data.novelAuthor || '';
            if (document.activeElement !== metaSynopsis) metaSynopsis.value = data.novelSynopsis || '';

            if (data.exportPrefs) {
                if (data.exportPrefs.theme) pdfTheme.value = data.exportPrefs.theme;
                if (data.exportPrefs.pageSize) pdfSize.value = data.exportPrefs.pageSize;
                if (data.exportPrefs.fontFamily) pdfFont.value = data.exportPrefs.fontFamily;
                if (data.exportPrefs.fontSize) {
                    pdfFontSize.value = data.exportPrefs.fontSize;
                    fontSizeVal.textContent = data.exportPrefs.fontSize;
                }
            }

            renderChapterList(chapters);

            if (data.isScraping) {
                panelAction.classList.remove('hidden');
                scraperOptions.classList.add('hidden');
                btnStart.classList.add('hidden');
                btnPause.classList.remove('hidden');
                btnStop.classList.remove('hidden');
                btnPause.textContent = data.isPaused ? t('btn_resume') : t('btn_pause');
                panelExport.classList.add('hidden');
                setStatus(data.isPaused ? 'status_paused' : 'status_recording');
            } else {
                btnPause.classList.add('hidden');
                btnStop.classList.add('hidden');
                if (hasConfig || count > 0) {
                    panelAction.classList.remove('hidden');
                    scraperOptions.classList.remove('hidden');
                    btnStart.classList.toggle('hidden', !hasConfig);
                } else {
                    panelAction.classList.add('hidden');
                }

                if (count > 0) {
                    panelExport.classList.remove('hidden');
                } else {
                    panelExport.classList.add('hidden');
                }

                if (!statusText.textContent || lastStatusKey === 'status_ready' || lastStatusKey === 'status_setup') {
                    setStatus(hasConfig ? 'status_ready' : 'status_setup');
                }
            }
        });
    }

    // =========================================================================
    // EVENT LISTENERS
    // =========================================================================
    langSelect.onchange = () => {
        chrome.storage.local.set({ language: langSelect.value });
        applyTranslations(langSelect.value);
    };

    engineSelect.onchange = () => {
        if (tocOptionsRow) tocOptionsRow.classList.toggle('hidden', engineSelect.value !== 'toc');
        chrome.storage.local.set({ engine: engineSelect.value });
    };

    if (tocConcurrency) {
        tocConcurrency.onchange = () => {
            chrome.storage.local.set({ tocConcurrency: parseInt(tocConcurrency.value, 10) || 3 });
        };
    }

    btnAutoDetect.onclick = async () => {
        btnAutoDetect.disabled = true;
        const res = await sendToActiveTab({ action: 'autoDetect', lang: currentLang });
        btnAutoDetect.disabled = false;

        if (res.error) {
            setStatus('status_tab_error', 'err');
            return;
        }
        if (res.ok) {
            if (res.tocCount >= 3) {
                setStatus('status_toc_detected', 'ok', ` (${res.tocCount} ${t('hud_caps').toLowerCase()})`);
                engineSelect.value = 'toc';
                chrome.storage.local.set({ engine: 'toc' });
            } else {
                setStatus('status_autodetect_ok', 'ok');
                if (engineSelect.value === 'toc') {
                    engineSelect.value = 'turbo';
                    chrome.storage.local.set({ engine: 'turbo' });
                }
            }
            profilePill.classList.remove('hidden');
        } else if (res.partial) {
            setStatus('status_autodetect_partial', 'err');
        } else {
            setStatus('status_autodetect_fail', 'err');
        }
        updateUI();
    };

    btnWizard.onclick = async () => {
        const res = await sendToActiveTab({ action: 'startWizard', lang: currentLang });
        if (res.error) {
            setStatus(t('status_tab_error'), 'err');
            return;
        }
        window.close();
    };

    btnStart.onclick = () => {
        const total = Math.max(0, parseInt(inputTotal.value, 10) || 0);
        const engine = engineSelect.value || 'turbo';
        const delayMs = Math.max(100, parseInt(delayInput.value, 10) || 250);
        const concurrency = tocConcurrency ? (parseInt(tocConcurrency.value, 10) || 3) : 3;
        const currentCount = parseInt(chaptersCountEl.textContent, 10) || 0;

        chrome.storage.local.set({
            isScraping: true,
            isPaused: false,
            engine,
            delayMs,
            tocConcurrency: concurrency,
            totalChaptersTarget: total,
            startTime: Date.now(),
            startChapterCount: currentCount
        }, async () => {
            const res = await sendToActiveTab({ action: 'startScraping', lang: currentLang, engine });
            if (res.error) {
                chrome.storage.local.set({ isScraping: false });
                setStatus(t('status_tab_error'), 'err');
                return;
            }
            window.close();
        });
    };

    btnPause.onclick = () => {
        chrome.storage.local.get(['isPaused', 'engine'], (res) => {
            const nextPaused = !res.isPaused;
            chrome.storage.local.set({ isPaused: nextPaused }, () => {
                if (!nextPaused && res.engine === 'nav') {
                    sendToActiveTab({ action: 'startScraping', lang: currentLang, engine: 'nav' });
                }
                updateUI();
            });
        });
    };

    btnStop.onclick = async () => {
        await sendToActiveTab({ action: 'stopScraping' });
        chrome.storage.local.set({ isScraping: false, isPaused: false }, () => {
            setStatus(t('status_ready'));
            updateUI();
        });
    };

    // Format tab switching
    formatTabs.forEach(tab => {
        tab.onclick = () => {
            formatTabs.forEach(tb => tb.classList.remove('active'));
            tab.classList.add('active');
            selectedFormat = tab.getAttribute('data-format');
            pdfOptions.classList.toggle('hidden', selectedFormat !== 'pdf');
            updateExportButtonLabel();
        };
    });

    function saveExportPrefs() {
        chrome.storage.local.set({
            exportPrefs: {
                theme: pdfTheme.value,
                pageSize: pdfSize.value,
                fontFamily: pdfFont.value,
                fontSize: parseInt(pdfFontSize.value, 10)
            }
        });
    }

    pdfTheme.onchange = saveExportPrefs;
    pdfSize.onchange = saveExportPrefs;
    pdfFont.onchange = saveExportPrefs;
    pdfFontSize.oninput = () => {
        fontSizeVal.textContent = pdfFontSize.value;
        saveExportPrefs();
    };

    // Auto-save metadata edits
    function scheduleMetaSave() {
        clearTimeout(metaSaveTimer);
        metaSaveTimer = setTimeout(() => {
            chrome.storage.local.set({
                novelTitle: metaTitle.value.trim(),
                novelAuthor: metaAuthor.value.trim(),
                novelSynopsis: metaSynopsis.value.trim()
            });
        }, 250);
    }
    metaTitle.oninput = scheduleMetaSave;
    metaAuthor.oninput = scheduleMetaSave;
    metaSynopsis.oninput = scheduleMetaSave;

    // Open full-page Offline AI Translation Studio tab
    btnOpenStudio.onclick = () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('studio.html') });
        window.close();
    };

    // Cover Upload / Remove directly from Popup
    btnCoverUpload.onclick = () => popupCoverInput.click();
    popupCoverInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            chrome.storage.local.set({ novelCover: ev.target.result }, updateUI);
        };
        reader.readAsDataURL(file);
        popupCoverInput.value = '';
    };
    btnCoverRemove.onclick = () => {
        chrome.storage.local.remove('novelCover', updateUI);
    };

    function formatEta(sec) {
        if (sec === null || sec === undefined) return t('status_calculating');
        if (sec <= 0) return '0s';
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return m > 0 ? `${m}m ${s}s` : `${s}s`;
    }

    function setExportLog(mainLine, etaLine = '') {
        exportLog.classList.remove('hidden');
        exportLog.textContent = '';
        const mainDiv = document.createElement('div');
        mainDiv.textContent = mainLine;
        exportLog.appendChild(mainDiv);
        if (etaLine) {
            const etaSpan = document.createElement('span');
            etaSpan.className = 'log-eta';
            etaSpan.textContent = etaLine;
            exportLog.appendChild(etaSpan);
        }
    }

    // Direct Export Handler (fast untranslated export right from popup)
    btnExport.onclick = () => {
        btnExport.disabled = true;
        setStatus(t('status_generating'));
        exportProgressWrap.classList.remove('hidden');
        exportProgressFill.style.width = '10%';
        setExportLog(t('status_generating'));

        chrome.storage.local.get(['chapters', 'novelTitle', 'novelAuthor', 'novelCover', 'novelSynopsis'], async (data) => {
            try {
                if (selectedFormat === 'epub') {
                    const bytes = NovelExporter.buildEpubBytes(data, { lang: currentLang });
                    exportProgressFill.style.width = '100%';
                    NovelExporter.downloadBlob(
                        new Blob([bytes], { type: 'application/epub+zip' }),
                        NovelCleaner.buildExportFilename(data, 'epub')
                    );
                } else if (selectedFormat === 'txt') {
                    const txt = NovelExporter.buildTxtContent(data, { lang: currentLang });
                    exportProgressFill.style.width = '100%';
                    NovelExporter.downloadBlob(
                        new Blob([txt], { type: 'text/plain;charset=utf-8' }),
                        NovelCleaner.buildExportFilename(data, 'txt')
                    );
                } else {
                    const doc = await NovelExporter.generatePDF(
                        data,
                        {
                            lang: currentLang,
                            theme: pdfTheme.value,
                            pageSize: pdfSize.value,
                            fontFamily: pdfFont.value,
                            fontSize: parseInt(pdfFontSize.value, 10)
                        },
                        (pct) => {
                            exportProgressFill.style.width = `${pct}%`;
                            setExportLog(`${t('status_generating')} (${pct}%)`);
                        }
                    );
                    doc.save(NovelCleaner.buildExportFilename(data, 'pdf'));
                }
                setStatus(t('status_exported'), 'ok');
                setExportLog(t('status_exported'));
            } catch (err) {
                console.error('Export failed:', err);
                setStatus(t('status_export_error'), 'err');
                setExportLog(t('status_export_error'));
            } finally {
                btnExport.disabled = false;
                setTimeout(() => exportProgressWrap.classList.add('hidden'), 1500);
            }
        });
    };

    if (btnClearChapters) {
        btnClearChapters.onclick = () => {
            if (!confirm(t('confirm_clear_chapters'))) return;
            chrome.storage.local.set({
                chapters: [],
                scrapedUrls: [],
                scrapedHashes: []
            }, () => {
                setStatus('status_ready');
                updateUI();
            });
        };
    }

    btnClear.onclick = () => {
        if (!confirm(t('confirm_clear'))) return;
        chrome.storage.local.get(['language', 'siteProfiles'], (res) => {
            chrome.storage.local.clear(() => {
                chrome.storage.local.set({
                    language: res.language || currentLang,
                    siteProfiles: res.siteProfiles || {}
                }, () => {
                    setStatus('status_setup');
                    updateUI();
                });
            });
        });
    };

    // Init
    chrome.storage.local.get(['language'], (res) => {
        applyTranslations(res.language || 'es');
        tryLoadDomainProfile();
    });
});
