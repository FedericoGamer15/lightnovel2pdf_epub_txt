/**
 * Novel Scraper Pro v6.1.1 — Hybrid High-Speed Full-Novel Translator
 *
 * Engine 1 (Local On-Device AI): Uses Chrome's built-in `self.Translator` API when
 *   available (zero network latency, zero rate limits).
 * Engine 2 (Turbo Parallel Cloud): Batches chapter title + paragraphs together into
 *   4,500-char chunks with a 4-worker concurrent pool and adaptive 429 backoff
 *   (~4x–6x faster than sequential translation, works in Brave/Chrome/Edge).
 */

const NovelTranslator = (() => {
    const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
    const MAX_CHUNK_CHARS = 4500;
    const DEFAULT_CONCURRENCY = 4;

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Quick heuristic to guess source language for Chrome's Local Translator API.
     */
    function guessSourceLang(sampleText, targetLang) {
        const s = String(sampleText || '').slice(0, 1000);
        if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(s)) return 'ja';
        if (/[\uAC00-\uD7AF]/.test(s)) return 'ko';
        if (/\b(el|la|los|las|que|una|por|para|pero|como)\b/i.test(s) && /[áéíóúñ¿¡]/i.test(s)) return 'es';
        if (/\b(não|você|está|para|uma|com|isso|mais)\b/i.test(s) && /[ãõçáéíóú]/i.test(s)) return 'pt';
        return targetLang === 'en' ? 'es' : 'en';
    }

    /**
     * Attempts to create Chrome's built-in on-device Translator instance if supported and ready.
     */
    async function tryCreateLocalTranslator(sampleText, targetLang) {
        if (typeof self === 'undefined' || !('Translator' in self)) return null;
        try {
            const sourceLanguage = guessSourceLang(sampleText, targetLang);
            if (sourceLanguage === targetLang) return null;
            const avail = await self.Translator.availability({ sourceLanguage, targetLanguage: targetLang });
            if (avail === 'available' || avail === 'downloadable') {
                return await self.Translator.create({ sourceLanguage, targetLanguage: targetLang });
            }
        } catch (_) {
            // Brave or unsupported device -> seamlessly fallback to Turbo Cloud
        }
        return null;
    }

    /**
     * Translates a single text chunk via Google Translate public endpoint (POST).
     */
    async function translateChunkCloud(text, targetLang, rateState, attempt = 1) {
        if (!text || !text.trim()) return text;

        const params = new URLSearchParams({
            client: 'gtx',
            sl: 'auto',
            tl: targetLang,
            dt: 't'
        });

        try {
            const resp = await fetch(`${ENDPOINT}?${params.toString()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                body: new URLSearchParams({ q: text }).toString()
            });

            if (resp.status === 429 || resp.status >= 500) {
                if (rateState) rateState.throttled = true;
                if (attempt <= 3) {
                    await sleep(1000 * attempt);
                    return translateChunkCloud(text, targetLang, rateState, attempt + 1);
                }
                throw new Error(`HTTP ${resp.status}`);
            }

            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            if (!Array.isArray(data) || !Array.isArray(data[0])) return text;

            return data[0].map(seg => (Array.isArray(seg) && seg[0]) ? seg[0] : '').join('');
        } catch (_) {
            if (attempt <= 2) {
                await sleep(700 * attempt);
                return translateChunkCloud(text, targetLang, rateState, attempt + 1);
            }
            return text; // Graceful fallback
        }
    }

    /**
     * Splits paragraphs into <= MAX_CHUNK_CHARS batches so each HTTP/AI call does maximum work.
     */
    function buildBatches(paragraphs) {
        const batches = [];
        let current = [];
        let len = 0;

        for (const raw of paragraphs) {
            const clean = String(raw || '').trim();
            if (!clean) continue;
            if (len + clean.length + 2 > MAX_CHUNK_CHARS && current.length > 0) {
                batches.push(current);
                current = [];
                len = 0;
            }
            current.push(clean);
            len += clean.length + 2;
        }
        if (current.length > 0) batches.push(current);
        return batches;
    }

    /**
     * Translates one chapter (combines chapter title with first batch to save 1 request per chapter!).
     */
    async function translateSingleChapter(ch, targetLang, localTranslator, rateState) {
        const srcParas = Array.isArray(ch.paragraphs) && ch.paragraphs.length
            ? ch.paragraphs
            : String(ch.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

        const hasTitle = Boolean(ch.title && ch.title.trim());
        const combinedInput = hasTitle ? [ch.title.trim(), ...srcParas] : [...srcParas];
        const batches = buildBatches(combinedInput);

        const outItems = [];
        for (const batch of batches) {
            const joined = batch.join('\n\n');
            const translated = localTranslator
                ? await localTranslator.translate(joined).catch(() => joined)
                : await translateChunkCloud(joined, targetLang, rateState);

            const parts = translated.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
            if (parts.length === batch.length) {
                outItems.push(...parts);
            } else if (parts.length > 0) {
                outItems.push(...parts);
            } else {
                outItems.push(translated);
            }

            if (!localTranslator && rateState.throttled) {
                await sleep(250);
            }
        }

        const translatedTitle = hasTitle ? (outItems.shift() || ch.title) : '';
        const paragraphs = outItems;
        const text = paragraphs.join('\n\n');

        return {
            ...ch,
            title: translatedTitle,
            paragraphs,
            text,
            wordCount: text ? (text.match(/\S+/g) || []).length : 0
        };
    }

    /**
     * Translates an entire bookData object (non-destructively) with live progress & ETA.
     * onProgress({ chapterIndex, totalChapters, percent, etaSeconds, engine })
     */
    async function translateBook(bookData, targetLang, onProgress = null) {
        if (!targetLang || targetLang === 'original') return bookData;

        const chapters = Array.isArray(bookData.chapters) ? bookData.chapters : [];
        const total = chapters.length;
        const sample = (bookData.novelTitle || '') + ' ' + (chapters[0]?.text || '').slice(0, 600);

        const localTranslator = await tryCreateLocalTranslator(sample, targetLang);
        const engine = localTranslator ? 'local' : 'cloud';
        const rateState = { throttled: false };
        const startTime = Date.now();

        if (onProgress) {
            onProgress({ chapterIndex: 0, totalChapters: total, percent: 0, etaSeconds: null, engine });
        }

        const translateOneText = async (txt) => {
            if (!txt) return '';
            if (localTranslator) return localTranslator.translate(txt).catch(() => txt);
            return translateChunkCloud(txt, targetLang, rateState);
        };

        const [novelTitle, novelSynopsis] = await Promise.all([
            translateOneText(bookData.novelTitle),
            translateOneText(bookData.novelSynopsis)
        ]);

        const translatedChapters = new Array(total);
        let completed = 0;
        let nextIndex = 0;

        // Parallel worker pool (1 worker for local AI to avoid contention, 4 workers for Turbo Cloud)
        const workerCount = localTranslator ? 1 : Math.min(DEFAULT_CONCURRENCY, Math.max(1, total));

        const worker = async () => {
            while (true) {
                const idx = nextIndex++;
                if (idx >= total) break;

                translatedChapters[idx] = await translateSingleChapter(
                    chapters[idx],
                    targetLang,
                    localTranslator,
                    rateState
                );

                completed++;
                if (onProgress) {
                    const elapsedMs = Date.now() - startTime;
                    const msPerChap = elapsedMs / completed;
                    const remainingChaps = total - completed;
                    const etaSeconds = remainingChaps > 0
                        ? Math.max(1, Math.round((remainingChaps * msPerChap) / 1000))
                        : 0;
                    onProgress({
                        chapterIndex: completed,
                        totalChapters: total,
                        percent: Math.round((completed / Math.max(1, total)) * 100),
                        etaSeconds,
                        engine
                    });
                }

                // If cloud started rate-limiting, add a gentle pause
                if (!localTranslator && rateState.throttled) {
                    await sleep(300);
                }
            }
        };

        await Promise.all(Array.from({ length: workerCount }, () => worker()));

        if (localTranslator && typeof localTranslator.destroy === 'function') {
            try { localTranslator.destroy(); } catch (_) {}
        }

        return {
            ...bookData,
            novelTitle: novelTitle || bookData.novelTitle,
            novelSynopsis: novelSynopsis || bookData.novelSynopsis,
            chapters: translatedChapters
        };
    }

    // Backwards-compatible helper for unit tests
    async function translateChunk(text, targetLang) {
        return translateChunkCloud(text, targetLang, { throttled: false });
    }

    return {
        translateChunk,
        translateBook
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NovelTranslator };
}
