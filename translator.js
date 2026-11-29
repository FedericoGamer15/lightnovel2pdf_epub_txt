/**
 * Novel Scraper Pro v6.1 — On-Demand Full-Novel Translator
 * Translates title, synopsis, chapter titles, and chapter paragraphs
 * in chunks using Google Translate's public endpoint (no API key required),
 * with automatic retry/backoff and graceful fallback on rate limits.
 */

const NovelTranslator = (() => {
    const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
    const MAX_CHUNK_CHARS = 3200;

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Translates a single text chunk to targetLang ('es', 'en', 'pt', 'fr', 'de', 'it', 'ja').
     */
    async function translateChunk(text, targetLang, attempt = 1) {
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
                if (attempt <= 2) {
                    await sleep(900 * attempt);
                    return translateChunk(text, targetLang, attempt + 1);
                }
                throw new Error(`HTTP ${resp.status}`);
            }

            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            if (!Array.isArray(data) || !Array.isArray(data[0])) return text;

            return data[0].map(seg => (Array.isArray(seg) && seg[0]) ? seg[0] : '').join('');
        } catch (err) {
            if (attempt <= 2) {
                await sleep(700 * attempt);
                return translateChunk(text, targetLang, attempt + 1);
            }
            // Graceful fallback: keep original text instead of crashing export
            return text;
        }
    }

    /**
     * Groups paragraphs into ~MAX_CHUNK_CHARS batches separated by a safe delimiter,
     * translates each batch, and reconstructs paragraphs cleanly.
     */
    async function translateParagraphs(paragraphs, targetLang) {
        if (!Array.isArray(paragraphs) || paragraphs.length === 0) return [];

        const result = [];
        let batch = [];
        let batchLen = 0;

        const flushBatch = async () => {
            if (!batch.length) return;
            const joined = batch.join('\n\n');
            const translated = await translateChunk(joined, targetLang);
            const split = translated.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
            if (split.length === batch.length) {
                result.push(...split);
            } else {
                // Keep all translated lines safely even if paragraph count shifted slightly
                result.push(...(split.length ? split : [translated]));
            }
            batch = [];
            batchLen = 0;
            await sleep(160);
        };

        for (const p of paragraphs) {
            const clean = String(p || '').trim();
            if (!clean) continue;
            if (batchLen + clean.length + 2 > MAX_CHUNK_CHARS && batch.length > 0) {
                await flushBatch();
            }
            batch.push(clean);
            batchLen += clean.length + 2;
        }
        await flushBatch();
        return result;
    }

    /**
     * Translates an entire bookData object (non-destructively, returns a new copy).
     * onProgress({ chapterIndex, totalChapters, percent })
     */
    async function translateBook(bookData, targetLang, onProgress = null) {
        if (!targetLang || targetLang === 'original') return bookData;

        const chapters = Array.isArray(bookData.chapters) ? bookData.chapters : [];
        const total = chapters.length;

        const novelTitle = bookData.novelTitle
            ? await translateChunk(bookData.novelTitle, targetLang)
            : '';
        const novelSynopsis = bookData.novelSynopsis
            ? await translateChunk(bookData.novelSynopsis, targetLang)
            : '';

        const translatedChapters = [];
        for (let i = 0; i < total; i++) {
            const ch = chapters[i];
            const srcParas = Array.isArray(ch.paragraphs) && ch.paragraphs.length
                ? ch.paragraphs
                : String(ch.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

            const title = ch.title ? await translateChunk(ch.title, targetLang) : '';
            const paragraphs = await translateParagraphs(srcParas, targetLang);
            const text = paragraphs.join('\n\n');

            translatedChapters.push({
                ...ch,
                title,
                paragraphs,
                text,
                wordCount: text ? (text.match(/\S+/g) || []).length : 0
            });

            if (onProgress) {
                onProgress({
                    chapterIndex: i + 1,
                    totalChapters: total,
                    percent: Math.round(((i + 1) / Math.max(1, total)) * 100)
                });
            }
        }

        return {
            ...bookData,
            novelTitle: novelTitle || bookData.novelTitle,
            novelSynopsis: novelSynopsis || bookData.novelSynopsis,
            chapters: translatedChapters
        };
    }

    return {
        translateChunk,
        translateParagraphs,
        translateBook
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NovelTranslator };
}
