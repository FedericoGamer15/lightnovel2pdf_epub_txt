/**
 * Novel Scraper Pro v6.0 — Content Script
 * Features:
 *  - Smart Auto-Detect & 6-Step Skippable Visual Wizard with live element preview
 *  - Domain Site Profiles (remembers selectors per website)
 *  - Dual Scraping Engine: Turbo Fetch (DOMParser) + Browser Nav (SPA & Cloudflare fallback)
 *  - URL & Content-Hash Deduplication
 *  - Interactive Floating HUD with Pause/Resume & Stop controls
 */

(() => {
    let currentLang = 'es';
    let isNavMode = false;
    let turboActive = false;
    let navScraperTimer = null;
    let spaWatcher = null;

    const WIZARD_KEYS = ['title', 'cover', 'synopsis', 'chapterTitle', 'content', 'nextBtn'];
    const SKIPPABLE_STEPS = new Set([1, 2, 3, 4]);

    function getTrans(key) {
        return (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) || key;
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function storageGet(keys) {
        return new Promise(resolve => chrome.storage.local.get(keys, resolve));
    }

    function storageSet(obj) {
        return new Promise(resolve => chrome.storage.local.set(obj, resolve));
    }

    function storageRemove(keys) {
        return new Promise(resolve => chrome.storage.local.remove(keys, resolve));
    }

    // =========================================================================
    // INIT & DOMAIN PROFILE CHECK
    // =========================================================================
    (async () => {
        const res = await storageGet(['language', 'wizardStep', 'isScraping', 'engine']);
        if (res.language) currentLang = res.language;
        if (res.wizardStep && res.wizardStep >= 1 && res.wizardStep <= WIZARD_KEYS.length) {
            showWizardBar(res.wizardStep);
        }
        if (res.isScraping && res.engine === 'nav') {
            runBrowserNavScraper();
        }
    })();

    // =========================================================================
    // 1. VISUAL WIZARD UI (6 Steps, Skippable, Live Preview)
    // =========================================================================
    function showWizardBar(stepIndex) {
        document.getElementById('scraper-wizard-bar')?.remove();
        const bar = document.createElement('div');
        bar.id = 'scraper-wizard-bar';

        const canSkip = SKIPPABLE_STEPS.has(stepIndex);
        let html = `
            <div class="scraper-wiz-left">
                <span id="scraper-wizard-text"></span>
                <span id="scraper-wizard-preview"></span>
            </div>
            <div class="scraper-wiz-actions">
                <button id="scraper-btn-nav" class="wizard-btn-action">${getTrans('wiz_btn_nav')}</button>
        `;

        if (stepIndex === 2) {
            html += `<button id="scraper-btn-upload" class="wizard-btn-upload">${getTrans('wiz_btn_upload')}</button>`;
            html += `<input type="file" id="scraper-file-input" accept="image/*" style="display:none;">`;
        }
        if (canSkip) {
            html += `<button id="scraper-btn-skip" class="wizard-btn-skip">${getTrans('wiz_btn_skip')}</button>`;
        }
        html += `<button id="scraper-wizard-cancel" class="wizard-btn-cancel">✕</button></div>`;

        bar.innerHTML = html;
        document.documentElement.appendChild(bar);

        document.getElementById('scraper-wizard-cancel').onclick = (e) => {
            e.stopPropagation();
            stopWizard();
        };
        document.getElementById('scraper-btn-nav').onclick = (e) => {
            e.stopPropagation();
            toggleNavMode();
        };

        if (canSkip) {
            document.getElementById('scraper-btn-skip').onclick = (e) => {
                e.stopPropagation();
                saveStepData(WIZARD_KEYS[stepIndex - 1], null, {});
            };
        }

        if (stepIndex === 2) {
            const btnUp = document.getElementById('scraper-btn-upload');
            const fileIn = document.getElementById('scraper-file-input');
            btnUp.onclick = (e) => {
                e.stopPropagation();
                fileIn.click();
            };
            fileIn.onchange = handleFileUpload;
        }

        updateBarText(stepIndex);
    }

    function handleFileUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            saveStepData('cover', null, { novelCover: event.target.result });
        };
        reader.readAsDataURL(file);
    }

    function updateBarText(stepIndex) {
        const textSpan = document.getElementById('scraper-wizard-text');
        if (!textSpan) return;
        if (isNavMode) {
            textSpan.innerText = getTrans('wiz_nav_mode_on');
            textSpan.style.color = '#fbbf24';
        } else {
            textSpan.innerText = getTrans(`wiz_step_${stepIndex}`);
            textSpan.style.color = '#ffffff';
        }
    }

    function toggleNavMode() {
        isNavMode = !isNavMode;
        const btn = document.getElementById('scraper-btn-nav');
        if (btn) {
            if (isNavMode) {
                btn.innerText = getTrans('wiz_btn_pick');
                btn.style.backgroundColor = '#16a34a';
                clearHoverHighlights();
            } else {
                btn.innerText = getTrans('wiz_btn_nav');
                btn.style.backgroundColor = '#2563eb';
            }
        }
        storageGet(['wizardStep']).then(res => updateBarText(res.wizardStep || 1));
    }

    function clearHoverHighlights() {
        document.querySelectorAll('.novel-scraper-hover').forEach(el => el.classList.remove('novel-scraper-hover'));
    }

    function stopWizard() {
        isNavMode = false;
        storageRemove('wizardStep');
        document.getElementById('scraper-wizard-bar')?.remove();
        clearHoverHighlights();
    }

    // Cancel wizard on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && document.getElementById('scraper-wizard-bar')) {
            stopWizard();
        }
    });

    // =========================================================================
    // 2. WIZARD ELEMENT PICKER
    // =========================================================================
    document.addEventListener('mouseover', (e) => {
        if (isNavMode || !document.getElementById('scraper-wizard-bar')) return;
        if (e.target.closest('#scraper-wizard-bar') || e.target.closest('#nsp-cover-modal')) return;
        e.preventDefault();
        e.stopPropagation();

        const t = e.target;
        if (!t.classList.contains('novel-scraper-hover')) {
            clearHoverHighlights();
            t.classList.add('novel-scraper-hover');
            const preview = document.getElementById('scraper-wizard-preview');
            if (preview) {
                const sel = NovelCleaner.generateSelector(t, document);
                const sample = NovelCleaner.normalizeWhitespace(t.innerText || t.alt || '').slice(0, 35);
                preview.textContent = sample ? `${sel} — "${sample}"` : sel;
            }
        }
    }, true);

    document.addEventListener('click', async (e) => {
        if (!document.getElementById('scraper-wizard-bar')) return;
        if (e.target.closest('#scraper-wizard-bar') || e.target.closest('#nsp-cover-modal')) return;
        if (isNavMode) return;
        e.preventDefault();
        e.stopPropagation();

        const res = await storageGet(['wizardStep']);
        const step = res.wizardStep || 1;
        const currentKey = WIZARD_KEYS[step - 1];
        let element = e.target;

        // If user clicked an icon/span inside an <a> for nextBtn, climb to the <a>
        if (currentKey === 'nextBtn' && element.tagName !== 'A' && element.closest('a, button')) {
            element = element.closest('a, button');
        }

        const selector = NovelCleaner.generateSelector(element, document);
        const extraData = {};

        if (currentKey === 'title') {
            extraData.novelTitle = NovelCleaner.normalizeWhitespace(element.innerText || '');
        } else if (currentKey === 'cover') {
            let src = element.currentSrc || element.src || element.getAttribute('data-src') || '';
            if (!src) {
                const imgInside = element.querySelector('img');
                if (imgInside) src = imgInside.currentSrc || imgInside.src || imgInside.getAttribute('data-src') || '';
            }
            if (!src) {
                const bg = window.getComputedStyle(element).backgroundImage;
                if (bg && bg !== 'none') {
                    const m = /url\(["']?([^"')]+)["']?\)/.exec(bg);
                    if (m) src = m[1];
                }
            }
            let base64 = '';
            if (src) {
                try {
                    base64 = await urlToBase64(src);
                } catch (_) {
                    base64 = '';
                }
            }
            showCoverConfirmModal(base64, selector);
            return;
        } else if (currentKey === 'synopsis') {
            extraData.novelSynopsis = NovelCleaner.normalizeWhitespace(element.innerText || '');
        }

        await saveStepData(currentKey, selector, extraData);
    }, true);

    async function saveStepData(key, selector, extraData) {
        const res = await storageGet(['selectors', 'wizardStep', 'siteProfiles']);
        const selectors = res.selectors || {};
        if (selector) selectors[key] = selector;

        const currentStep = res.wizardStep || 1;
        const nextStep = currentStep + 1;
        const update = {
            selectors,
            wizardStep: nextStep,
            ...extraData
        };

        // When wizard completes, persist domain profile for future visits
        if (nextStep > WIZARD_KEYS.length) {
            const profiles = res.siteProfiles || {};
            profiles[window.location.hostname] = {
                selectors,
                updatedAt: Date.now()
            };
            update.siteProfiles = profiles;
        }

        await storageSet(update);

        if (nextStep <= WIZARD_KEYS.length) {
            showWizardBar(nextStep);
        } else {
            stopWizard();
            alert(getTrans('wiz_done'));
        }
    }

    function showCoverConfirmModal(base64, selector) {
        document.getElementById('nsp-cover-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'nsp-cover-modal';

        const previewHtml = base64
            ? `<img src="${base64}" alt="Cover preview">`
            : `<div class="nsp-cover-modal-err">${getTrans('cover_preview_fail')}</div>`;

        modal.innerHTML = `
            <div class="nsp-cover-modal-card">
                <h3>${getTrans('cover_preview_title')}</h3>
                ${previewHtml}
                <div class="nsp-cover-modal-btns">
                    ${base64 ? `<button id="nsp-cover-ok" style="background:#e63b2e !important; border-color:#e63b2e !important; color:#fff !important;">${getTrans('cover_btn_confirm')}</button>` : ''}
                    <button id="nsp-cover-upload-alt">${getTrans('wiz_btn_upload')}</button>
                    <button id="nsp-cover-retry" style="color:#f87171 !important;">${getTrans('cover_btn_retry')}</button>
                </div>
            </div>
        `;
        document.documentElement.appendChild(modal);

        modal.addEventListener('click', (ev) => ev.stopPropagation(), true);

        const okBtn = document.getElementById('nsp-cover-ok');
        if (okBtn) {
            okBtn.onclick = async () => {
                modal.remove();
                await saveStepData('cover', selector, { novelCover: base64 });
            };
        }
        document.getElementById('nsp-cover-upload-alt').onclick = () => {
            modal.remove();
            document.getElementById('scraper-file-input')?.click();
        };
        document.getElementById('nsp-cover-retry').onclick = () => {
            modal.remove();
        };
    }

    async function urlToBase64(url) {
        const resolved = NovelCleaner.resolveUrl(url, window.location.href) || url;
        const res = await fetch(resolved);
        const blob = await res.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    // =========================================================================
    // 3. SMART AUTO-DETECT
    // =========================================================================
    async function runAutoDetect() {
        const detected = NovelCleaner.autoDetectPage(document);
        const res = await storageGet(['selectors', 'siteProfiles', 'novelTitle', 'novelAuthor', 'novelSynopsis', 'novelCover']);
        const host = window.location.hostname;

        // Merge with existing site profile if available
        const existingProfile = res.siteProfiles?.[host]?.selectors || {};
        const mergedSelectors = { ...existingProfile, ...detected.selectors };

        let coverBase64 = res.novelCover || '';
        if (!coverBase64 && detected.coverUrl) {
            try {
                coverBase64 = await urlToBase64(detected.coverUrl);
            } catch (_) {}
        }

        const hasCore = Boolean(mergedSelectors.content && mergedSelectors.nextBtn);
        const profiles = res.siteProfiles || {};
        if (hasCore) {
            profiles[host] = { selectors: mergedSelectors, updatedAt: Date.now() };
        }

        await storageSet({
            selectors: mergedSelectors,
            siteProfiles: profiles,
            novelTitle: res.novelTitle || detected.novelTitle || '',
            novelAuthor: res.novelAuthor || detected.novelAuthor || '',
            novelSynopsis: res.novelSynopsis || detected.novelSynopsis || '',
            novelCover: coverBase64
        });

        return {
            ok: hasCore,
            partial: !hasCore && Boolean(mergedSelectors.content || mergedSelectors.nextBtn),
            selectors: mergedSelectors,
            novelTitle: res.novelTitle || detected.novelTitle || ''
        };
    }

    // =========================================================================
    // 4. FLOATING HUD (WITH PAUSE / RESUME / STOP & TWO-LINE AUTO-FIT LAYOUT)
    // =========================================================================
    function showStatusPanel({ count, target, mode, chapterLabel, etaText, subtext, isPaused }) {
        let p = document.getElementById('scraper-status-panel');
        if (!p) {
            p = document.createElement('div');
            p.id = 'scraper-status-panel';
            document.documentElement.appendChild(p);
        }

        const pct = (target > 0) ? Math.min(100, Math.round((count / target) * 100)) : 100;
        const countLabel = target > 0 ? `${count} / ${target} ${getTrans('hud_caps')}` : `${count} ${getTrans('hud_caps')}`;
        const pauseLabel = isPaused ? getTrans('hud_resume') : getTrans('hud_pause');
        const etaLine = etaText || subtext || '';

        p.innerHTML = `
            <div class="nsp-hud-header">
                <span class="nsp-hud-count">${countLabel}</span>
                <span class="nsp-hud-mode">${mode === 'turbo' ? 'TURBO' : 'NAV'}</span>
            </div>
            ${chapterLabel ? `<div class="nsp-hud-chapter"></div>` : ''}
            <div class="nsp-hud-eta"></div>
            <div class="nsp-hud-progress-track">
                <div class="nsp-hud-progress-bar" style="width:${target > 0 ? pct : 100}%; ${target === 0 ? 'opacity:0.55;' : ''}"></div>
            </div>
            <div class="nsp-hud-controls">
                <button id="nsp-hud-pause" class="nsp-hud-btn nsp-hud-btn-pause">${pauseLabel}</button>
                <button id="nsp-hud-stop" class="nsp-hud-btn nsp-hud-btn-stop">${getTrans('hud_stop')}</button>
            </div>
        `;

        if (chapterLabel) {
            p.querySelector('.nsp-hud-chapter').textContent = chapterLabel;
        }
        p.querySelector('.nsp-hud-eta').textContent = etaLine;

        document.getElementById('nsp-hud-pause').onclick = async () => {
            const st = await storageGet(['isPaused']);
            const nextPaused = !st.isPaused;
            await storageSet({ isPaused: nextPaused });
            showStatusPanel({
                count, target, mode, chapterLabel,
                etaText: nextPaused ? getTrans('status_paused') : etaLine,
                isPaused: nextPaused
            });
            if (!nextPaused && mode === 'nav') {
                runBrowserNavScraper();
            }
        };

        document.getElementById('nsp-hud-stop').onclick = async () => {
            turboActive = false;
            if (navScraperTimer) { clearInterval(navScraperTimer); navScraperTimer = null; }
            if (spaWatcher) { spaWatcher.disconnect(); spaWatcher = null; }
            await storageSet({ isScraping: false, isPaused: false });
            removeStatusPanel();
        };
    }

    function removeStatusPanel() {
        document.getElementById('scraper-status-panel')?.remove();
    }

    function computeEta(currentCount, target, startTime, startChapterCount) {
        if (target > 0 && startTime && currentCount > startChapterCount) {
            const elapsed = Date.now() - startTime;
            const done = currentCount - startChapterCount;
            const msPerCap = elapsed / done;
            const left = target - currentCount;
            if (left > 0) {
                const sec = Math.max(1, Math.floor((left * msPerCap) / 1000));
                const mins = Math.floor(sec / 60);
                return `${getTrans('status_time_left')} ${mins > 0 ? mins + 'm ' : ''}${sec % 60}s`;
            }
            return getTrans('status_done');
        }
        return getTrans('status_calculating');
    }

    // =========================================================================
    // 5. CHAPTER EXTRACTION HELPER
    // =========================================================================
    function extractChapterFromDoc(doc, selectors, pageUrl) {
        let contentEl = null;
        if (selectors.content) {
            try { contentEl = doc.querySelector(selectors.content); } catch (_) {}
        }
        if (!contentEl) {
            // Fallback to auto-detect content on this page
            const auto = NovelCleaner.autoDetectPage(doc);
            if (auto.selectors.content) {
                try { contentEl = doc.querySelector(auto.selectors.content); } catch (_) {}
            }
        }
        if (!contentEl) return null;

        const { text, paragraphs, wordCount } = NovelCleaner.extractCleanText(contentEl);
        if (text.length < 30) return null;

        let chapterTitle = '';
        if (selectors.chapterTitle) {
            try {
                const titleEl = doc.querySelector(selectors.chapterTitle);
                if (titleEl) chapterTitle = NovelCleaner.normalizeWhitespace(titleEl.textContent || '');
            } catch (_) {}
        }
        if (!chapterTitle) {
            const h = doc.querySelector('.chr-title, .chapter-title, #chapter-heading, article h1, h1, h2');
            if (h) {
                const candidate = NovelCleaner.normalizeWhitespace(h.textContent || '');
                if (candidate.length >= 2 && candidate.length <= 160) chapterTitle = candidate;
            }
        }

        const nextBtn = NovelCleaner.findNextButton(doc, selectors.nextBtn);
        const nextHref = nextBtn ? (
            nextBtn.getAttribute('href') ||
            nextBtn.getAttribute('data-chapter-url') ||
            nextBtn.closest('a')?.getAttribute('href') ||
            nextBtn.closest('a')?.getAttribute('data-chapter-url')
        ) : null;
        const nextUrl = NovelCleaner.resolveUrl(nextHref, pageUrl);

        return {
            title: chapterTitle,
            text,
            paragraphs,
            wordCount,
            url: pageUrl,
            hash: NovelCleaner.contentHash(text),
            nextBtn,
            nextUrl
        };
    }

    // =========================================================================
    // 6. ENGINE A: TURBO FETCH SCRAPER (No page reloads, auto-fallback to Nav)
    // =========================================================================
    async function runTurboScraper() {
        if (turboActive) return;
        turboActive = true;

        let state = await storageGet([
            'isScraping', 'isPaused', 'selectors', 'chapters', 'scrapedUrls', 'scrapedHashes',
            'totalChaptersTarget', 'startTime', 'startChapterCount', 'delayMs'
        ]);
        if (!state.isScraping || !state.selectors?.content) {
            turboActive = false;
            return;
        }

        const selectors = state.selectors;
        const target = state.totalChaptersTarget || 0;
        const delayMs = Math.max(100, Number(state.delayMs) || 250);
        const startTime = state.startTime || Date.now();
        const startChapterCount = state.startChapterCount || 0;

        let chapters = Array.isArray(state.chapters) ? state.chapters : [];
        let scrapedUrls = new Set(Array.isArray(state.scrapedUrls) ? state.scrapedUrls : []);
        let scrapedHashes = new Set(Array.isArray(state.scrapedHashes) ? state.scrapedHashes : []);

        // Step 1: Extract current live DOM chapter first
        let currentDoc = document;
        let currentUrl = window.location.href;
        let consecutiveFailures = 0;

        while (turboActive) {
            // Refresh control flags from storage
            const ctrl = await storageGet(['isScraping', 'isPaused']);
            if (!ctrl.isScraping) {
                turboActive = false;
                removeStatusPanel();
                return;
            }
            while (ctrl.isPaused) {
                showStatusPanel({
                    count: chapters.length,
                    target,
                    mode: 'turbo',
                    subtext: getTrans('status_paused'),
                    isPaused: true
                });
                await sleep(400);
                const recheck = await storageGet(['isScraping', 'isPaused']);
                if (!recheck.isScraping) {
                    turboActive = false;
                    removeStatusPanel();
                    return;
                }
                ctrl.isPaused = recheck.isPaused;
            }

            const extracted = extractChapterFromDoc(currentDoc, selectors, currentUrl);
            if (!extracted) {
                consecutiveFailures++;
                // If fetch-parsed page failed (e.g. JS-rendered site), fallback to Browser Nav
                if (currentDoc !== document && currentUrl) {
                    showStatusPanel({
                        count: chapters.length,
                        target,
                        mode: 'nav',
                        subtext: getTrans('status_fallback_nav'),
                        isPaused: false
                    });
                    turboActive = false;
                    await storageSet({ engine: 'nav' });
                    window.location.href = currentUrl;
                    return;
                }
                if (consecutiveFailures >= 2) break;
            } else {
                consecutiveFailures = 0;

                // Deduplicate by URL & content hash
                if (!scrapedUrls.has(extracted.url) && !scrapedHashes.has(extracted.hash)) {
                    chapters.push({
                        title: extracted.title,
                        text: extracted.text,
                        paragraphs: extracted.paragraphs,
                        wordCount: extracted.wordCount,
                        url: extracted.url
                    });
                    scrapedUrls.add(extracted.url);
                    scrapedHashes.add(extracted.hash);

                    await storageSet({
                        chapters,
                        scrapedUrls: Array.from(scrapedUrls),
                        scrapedHashes: Array.from(scrapedHashes)
                    });
                }

                const eta = computeEta(chapters.length, target, startTime, startChapterCount);
                showStatusPanel({
                    count: chapters.length,
                    target,
                    mode: 'turbo',
                    chapterLabel: extracted.title || '',
                    etaText: eta,
                    isPaused: false
                });

                if (target > 0 && chapters.length >= target) {
                    await storageSet({ isScraping: false, isPaused: false });
                    turboActive = false;
                    removeStatusPanel();
                    alert(`${getTrans('status_done')} (${chapters.length} ${getTrans('hud_caps')})`);
                    return;
                }

                // Determine next URL
                const nextUrl = extracted.nextUrl;
                if (!nextUrl || nextUrl === currentUrl || scrapedUrls.has(nextUrl)) {
                    // If nextBtn exists but has no static href (JS-only SPA button), switch to nav
                    if (extracted.nextBtn && !nextUrl && currentDoc === document) {
                        turboActive = false;
                        await storageSet({ engine: 'nav' });
                        extracted.nextBtn.click();
                        watchSpaAndContinue();
                        return;
                    }
                    break;
                }

                // Wait configured delay before fetching next chapter
                await sleep(delayMs);

                // Fetch next chapter HTML in background (same-origin cookies preserved)
                try {
                    const resp = await fetch(nextUrl, { credentials: 'same-origin' });
                    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                    const html = await resp.text();
                    const parser = new DOMParser();
                    currentDoc = parser.parseFromString(html, 'text/html');
                    currentUrl = resp.url || nextUrl;
                } catch (_) {
                    // Cloudflare / CORS / network block -> graceful fallback to Browser Nav
                    showStatusPanel({
                        count: chapters.length,
                        target,
                        mode: 'nav',
                        subtext: getTrans('status_fallback_nav'),
                        isPaused: false
                    });
                    turboActive = false;
                    await storageSet({ engine: 'nav' });
                    window.location.href = nextUrl;
                    return;
                }
            }
        }

        // Finished naturally (no more next chapter)
        turboActive = false;
        await storageSet({ isScraping: false, isPaused: false });
        removeStatusPanel();
        alert(`${getTrans('status_done')} (${chapters.length} ${getTrans('hud_caps')})`);
    }

    // =========================================================================
    // 7. ENGINE B: BROWSER NAV SCRAPER (Anti-Block / Cloudflare / SPA)
    // =========================================================================
    async function runBrowserNavScraper() {
        const data = await storageGet([
            'isScraping', 'isPaused', 'selectors', 'chapters', 'scrapedUrls', 'scrapedHashes',
            'totalChaptersTarget', 'startTime', 'startChapterCount', 'delayMs'
        ]);
        if (!data.isScraping || !data.selectors?.content) return;

        const chapters = Array.isArray(data.chapters) ? data.chapters : [];
        const scrapedUrls = new Set(Array.isArray(data.scrapedUrls) ? data.scrapedUrls : []);
        const scrapedHashes = new Set(Array.isArray(data.scrapedHashes) ? data.scrapedHashes : []);
        const target = data.totalChaptersTarget || 0;
        const delayMs = Math.max(150, Number(data.delayMs) || 350);

        const eta = computeEta(chapters.length, target, data.startTime, data.startChapterCount || 0);
        showStatusPanel({
            count: chapters.length,
            target,
            mode: 'nav',
            subtext: data.isPaused ? getTrans('status_paused') : eta,
            isPaused: Boolean(data.isPaused)
        });

        if (data.isPaused) return;

        let attempts = 0;
        if (navScraperTimer) clearInterval(navScraperTimer);

        navScraperTimer = setInterval(async () => {
            attempts++;
            const extracted = extractChapterFromDoc(document, data.selectors, window.location.href);

            if (extracted) {
                clearInterval(navScraperTimer);
                navScraperTimer = null;

                // Re-check scraping flag before saving
                const ctrl = await storageGet(['isScraping', 'isPaused']);
                if (!ctrl.isScraping || ctrl.isPaused) return;

                if (!scrapedUrls.has(extracted.url) && !scrapedHashes.has(extracted.hash)) {
                    chapters.push({
                        title: extracted.title,
                        text: extracted.text,
                        paragraphs: extracted.paragraphs,
                        wordCount: extracted.wordCount,
                        url: extracted.url
                    });
                    scrapedUrls.add(extracted.url);
                    scrapedHashes.add(extracted.hash);
                    await storageSet({
                        chapters,
                        scrapedUrls: Array.from(scrapedUrls),
                        scrapedHashes: Array.from(scrapedHashes)
                    });
                }

                if (target > 0 && chapters.length >= target) {
                    await storageSet({ isScraping: false, isPaused: false });
                    removeStatusPanel();
                    alert(`${getTrans('status_done')} (${chapters.length} ${getTrans('hud_caps')})`);
                    return;
                }

                await sleep(delayMs);

                if (extracted.nextUrl && extracted.nextUrl !== window.location.href && !scrapedUrls.has(extracted.nextUrl)) {
                    window.location.href = extracted.nextUrl;
                } else if (extracted.nextBtn && !extracted.nextUrl) {
                    // SPA button click
                    extracted.nextBtn.click();
                    watchSpaAndContinue();
                } else {
                    await storageSet({ isScraping: false, isPaused: false });
                    removeStatusPanel();
                    alert(`${getTrans('status_done')} (${chapters.length} ${getTrans('hud_caps')})`);
                }
            } else if (attempts >= 100) {
                clearInterval(navScraperTimer);
                navScraperTimer = null;
                await storageSet({ isScraping: false, isPaused: false });
                removeStatusPanel();
            }
        }, 120);
    }

    function watchSpaAndContinue() {
        const prevUrl = window.location.href;
        let ticks = 0;
        const checker = setInterval(async () => {
            ticks++;
            const ctrl = await storageGet(['isScraping', 'isPaused']);
            if (!ctrl.isScraping || ctrl.isPaused || ticks > 50) {
                clearInterval(checker);
                return;
            }
            if (window.location.href !== prevUrl) {
                clearInterval(checker);
                runBrowserNavScraper();
            }
        }, 200);
    }

    // =========================================================================
    // 8. MESSAGE LISTENER
    // =========================================================================
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (msg.lang) currentLang = msg.lang;

        if (msg.action === 'ping') {
            sendResponse({ ok: true, hostname: window.location.hostname });
            return true;
        }

        if (msg.action === 'startWizard') {
            storageSet({ wizardStep: 1 }).then(() => {
                showWizardBar(1);
                sendResponse({ ok: true });
            });
            return true;
        }

        if (msg.action === 'autoDetect') {
            runAutoDetect().then(sendResponse);
            return true;
        }

        if (msg.action === 'startScraping') {
            const engine = msg.engine || 'turbo';
            if (engine === 'turbo') {
                runTurboScraper();
            } else {
                runBrowserNavScraper();
            }
            sendResponse({ ok: true });
            return true;
        }

        if (msg.action === 'stopScraping') {
            turboActive = false;
            if (navScraperTimer) { clearInterval(navScraperTimer); navScraperTimer = null; }
            removeStatusPanel();
            sendResponse({ ok: true });
            return true;
        }

        return false;
    });
})();
