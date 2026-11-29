/**
 * Novel Scraper Pro v6.2.0 — Multi-AI Failover Full-Novel Translator
 *
 * Automatic Failover Cascade:
 *   Tier 1 (Free-tier Literary LLMs — BYOK keys stored locally):
 *     1. Groq       (llama-3.3-70b-versatile — ultra-fast, free tier)
 *     2. Gemini     (gemini-2.5-flash-lite  — literary quality, free tier)
 *     3. OpenRouter (meta-llama/llama-3.3-70b-instruct:free — free aggregator)
 *   Tier 2 (Zero-Key Free Fallbacks — works out of the box with no keys):
 *     4. Google Translate (translate.googleapis.com — 4,500-char batches)
 *     5. MyMemory         (api.mymemory.translated.net — automatic backup on 429)
 *
 * When any provider returns HTTP 429 / 401 / 403 / 5xx / timeout, it enters a
 * cooldown window and the engine immediately fails over to the next provider.
 */

const NovelTranslator = (() => {
    const LANG_NAMES = {
        es: 'Spanish',
        en: 'English',
        pt: 'Portuguese',
        fr: 'French',
        de: 'German',
        it: 'Italian',
        ja: 'Japanese'
    };

    const AI_CHUNK_CHARS = 4200;       // Safe for Groq/Gemini free-tier TPM & fast responses
    const CLOUD_CHUNK_CHARS = 4200;    // Google Translate safe batch size
    const MYMEMORY_CHUNK_CHARS = 450;  // MyMemory GET limit (~500 bytes)
    const COOLDOWN_MS = 25000;         // Cooldown after 429 before retrying provider
    const REQ_TIMEOUT_MS = 20000;      // Hard 20s timeout so a stalled API never hangs export

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function fetchWithTimeout(url, opts = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQ_TIMEOUT_MS);
        return fetch(url, { ...opts, signal: controller.signal }).finally(() => clearTimeout(timer));
    }

    function buildSystemPrompt(targetLang) {
        const langName = LANG_NAMES[targetLang] || targetLang;
        return `You are a professional light-novel translator. Translate the user's text into natural, fluent ${langName}. Preserve exact paragraph breaks (blank lines between paragraphs), dialogue style, and character names. Output ONLY the translated text with zero explanations, headers, or markdown wrappers.`;
    }

    // =========================================================================
    // INDIVIDUAL PROVIDER IMPLEMENTATIONS
    // =========================================================================

    async function callGroq(text, targetLang, apiKey) {
        const resp = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant',
                temperature: 0.25,
                messages: [
                    { role: 'system', content: buildSystemPrompt(targetLang) },
                    { role: 'user', content: text }
                ]
            })
        });
        if (!resp.ok) {
            const err = new Error(`Groq ${resp.status}`);
            err.status = resp.status;
            throw err;
        }
        const data = await resp.json();
        const out = data?.choices?.[0]?.message?.content?.trim();
        if (!out) throw new Error('Groq empty');
        return out;
    }

    async function callGemini(text, targetLang, apiKey) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        const resp = await fetchWithTimeout(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: buildSystemPrompt(targetLang) }] },
                contents: [{ role: 'user', parts: [{ text }] }],
                generationConfig: { temperature: 0.25 }
            })
        });
        if (!resp.ok) {
            const err = new Error(`Gemini ${resp.status}`);
            err.status = resp.status;
            throw err;
        }
        const data = await resp.json();
        const out = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
        if (!out) throw new Error('Gemini empty');
        return out;
    }

    async function callOpenRouter(text, targetLang, apiKey) {
        const resp = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'X-Title': 'Novel Scraper Pro'
            },
            body: JSON.stringify({
                model: 'google/gemma-3-27b-it:free',
                temperature: 0.25,
                messages: [
                    { role: 'system', content: buildSystemPrompt(targetLang) },
                    { role: 'user', content: text }
                ]
            })
        });
        if (!resp.ok) {
            const err = new Error(`OpenRouter ${resp.status}`);
            err.status = resp.status;
            throw err;
        }
        const data = await resp.json();
        const out = data?.choices?.[0]?.message?.content?.trim();
        if (!out) throw new Error('OpenRouter empty');
        return out;
    }

    async function callGoogleFree(text, targetLang) {
        const params = new URLSearchParams({
            client: 'gtx',
            sl: 'auto',
            tl: targetLang,
            dt: 't'
        });
        const resp = await fetchWithTimeout(`https://translate.googleapis.com/translate_a/single?${params.toString()}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: new URLSearchParams({ q: text }).toString()
        });
        if (!resp.ok) {
            const err = new Error(`Google ${resp.status}`);
            err.status = resp.status;
            throw err;
        }
        const data = await resp.json();
        if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error('Google bad payload');
        return data[0].map(seg => (Array.isArray(seg) && seg[0]) ? seg[0] : '').join('');
    }

    function guessSourceForMyMemory(text, targetLang) {
        if (/[áéíóúñ¿¡]/i.test(text)) return targetLang === 'es' ? 'en' : 'es';
        if (/[ãõç]/i.test(text)) return targetLang === 'pt' ? 'en' : 'pt';
        return targetLang === 'en' ? 'es' : 'en';
    }

    async function callMyMemory(text, targetLang) {
        const src = guessSourceForMyMemory(text, targetLang);
        // Split into <=450 char sub-chunks because MyMemory GET has a 500-byte limit
        const subChunks = buildChunks(text.split(/\n{2,}/), MYMEMORY_CHUNK_CHARS);
        const outParts = [];
        for (const sub of subChunks) {
            const q = sub.join('\n\n');
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${src}|${targetLang}`;
            const resp = await fetch(url);
            if (!resp.ok) {
                const err = new Error(`MyMemory HTTP ${resp.status}`);
                err.status = resp.status;
                throw err;
            }
            const data = await resp.json();
            if (data?.quotaFinished || data?.responseStatus === 429) {
                const err = new Error('MyMemory quota finished');
                err.status = 429;
                throw err;
            }
            outParts.push(data?.responseData?.translatedText || q);
            await sleep(120);
        }
        return outParts.join('\n\n');
    }

    // =========================================================================
    // FAILOVER POOL MANAGER
    // =========================================================================

    function buildProviderPool(apiKeys = {}) {
        const pool = [];
        if (apiKeys.groq && apiKeys.groq.trim()) {
            pool.push({
                id: 'groq',
                label: 'Groq AI',
                maxChars: AI_CHUNK_CHARS,
                delayMs: 180,
                disabledUntil: 0,
                permanentFail: false,
                fn: (text, tl) => callGroq(text, tl, apiKeys.groq.trim())
            });
        }
        if (apiKeys.gemini && apiKeys.gemini.trim()) {
            pool.push({
                id: 'gemini',
                label: 'Gemini AI',
                maxChars: AI_CHUNK_CHARS,
                delayMs: 220,
                disabledUntil: 0,
                permanentFail: false,
                fn: (text, tl) => callGemini(text, tl, apiKeys.gemini.trim())
            });
        }
        if (apiKeys.openrouter && apiKeys.openrouter.trim()) {
            pool.push({
                id: 'openrouter',
                label: 'OpenRouter AI',
                maxChars: AI_CHUNK_CHARS,
                delayMs: 250,
                disabledUntil: 0,
                permanentFail: false,
                fn: (text, tl) => callOpenRouter(text, tl, apiKeys.openrouter.trim())
            });
        }
        // Always append zero-key fallbacks at the end of the cascade
        pool.push({
            id: 'google',
            label: 'Google Free',
            maxChars: CLOUD_CHUNK_CHARS,
            delayMs: 260,
            disabledUntil: 0,
            permanentFail: false,
            fn: (text, tl) => callGoogleFree(text, tl)
        });
        pool.push({
            id: 'mymemory',
            label: 'MyMemory Free',
            maxChars: CLOUD_CHUNK_CHARS,
            delayMs: 200,
            disabledUntil: 0,
            permanentFail: false,
            fn: (text, tl) => callMyMemory(text, tl)
        });
        return pool;
    }

    function buildChunks(items, maxChars) {
        const chunks = [];
        let current = [];
        let len = 0;
        for (const raw of items) {
            const clean = String(raw || '').trim();
            if (!clean) continue;
            if (len + clean.length + 2 > maxChars && current.length > 0) {
                chunks.push(current);
                current = [];
                len = 0;
            }
            current.push(clean);
            len += clean.length + 2;
        }
        if (current.length > 0) chunks.push(current);
        return chunks;
    }

    /**
     * Translates a single text block using the first healthy provider in the pool.
     * If all non-permanent-failed providers are in temporary 429 cooldown, waits
     * (updating live countdown via onWait) instead of skipping chapters untranslated!
     */
    async function translateWithFailover(text, targetLang, pool, stats, onWait = null) {
        if (!text || !text.trim()) return { text, provider: pool[0]?.label || 'None' };

        for (let round = 0; round < 4; round++) {
            const now = Date.now();
            let triedAny = false;

            for (const provider of pool) {
                if (provider.permanentFail) continue;
                if (provider.disabledUntil > now) continue;

                triedAny = true;
                try {
                    const translated = await provider.fn(text, targetLang);
                    stats.lastProvider = provider.label;
                    await sleep(provider.delayMs);
                    return { text: translated, provider: provider.label };
                } catch (err) {
                    stats.failovers++;
                    stats.lastError = err.name === 'AbortError'
                        ? `${provider.label} timeout`
                        : (err.message || `${provider.label} err`);
                    if (err.status === 401 || err.status === 403 || err.status === 404) {
                        provider.permanentFail = true;
                    } else {
                        provider.disabledUntil = Date.now() + COOLDOWN_MS;
                    }
                }
            }

            // Check if any non-permanent providers are simply waiting for cooldown
            const cooling = pool.filter(p => !p.permanentFail && p.disabledUntil > Date.now());
            if (cooling.length === 0) break; // Every provider permanently failed

            const waitMs = Math.max(1000, Math.min(...cooling.map(p => p.disabledUntil - Date.now())) + 300);
            const totalWaitSec = Math.ceil(waitMs / 1000);
            for (let sec = totalWaitSec; sec > 0; sec--) {
                if (onWait) onWait(sec, stats.lastError);
                await sleep(1000);
            }
        }

        // Only after multiple full cooldown cycles still fail, fallback to original text
        stats.untranslatedChunks++;
        return { text, provider: 'Original (fallback)' };
    }

    function getActiveMaxChars(pool) {
        const now = Date.now();
        const active = pool.find(p => !p.permanentFail && p.disabledUntil <= now);
        return active ? active.maxChars : CLOUD_CHUNK_CHARS;
    }

    /**
     * Translates an entire bookData object using the Multi-AI Failover Pool.
     * options: { apiKeys: { groq, gemini, openrouter } }
     * onProgress({ chapterIndex, totalChapters, percent, etaSeconds, provider, failovers })
     */
    async function translateBook(bookData, targetLang, onProgress = null, options = {}) {
        if (!targetLang || targetLang === 'original') return bookData;

        const chapters = Array.isArray(bookData.chapters) ? bookData.chapters : [];
        const total = chapters.length;
        const pool = buildProviderPool(options.apiKeys || {});
        const stats = { lastProvider: pool[0].label, failovers: 0, lastError: '', untranslatedChunks: 0 };
        const startTime = Date.now();

        const reportWait = (chapterIdx) => (waitSec, lastError) => {
            if (onProgress) {
                onProgress({
                    chapterIndex: chapterIdx,
                    totalChapters: total,
                    percent: Math.round((chapterIdx / Math.max(1, total)) * 100),
                    etaSeconds: null,
                    provider: stats.lastProvider,
                    failovers: stats.failovers,
                    lastError,
                    waitingSec: waitSec
                });
            }
        };

        if (onProgress) {
            onProgress({
                chapterIndex: 0,
                totalChapters: total,
                percent: 0,
                etaSeconds: null,
                provider: stats.lastProvider,
                failovers: 0,
                waitingSec: 0
            });
        }

        const titleRes = bookData.novelTitle
            ? await translateWithFailover(bookData.novelTitle, targetLang, pool, stats, reportWait(0))
            : { text: '' };
        const synRes = bookData.novelSynopsis
            ? await translateWithFailover(bookData.novelSynopsis, targetLang, pool, stats, reportWait(0))
            : { text: '' };

        const translatedChapters = new Array(total);

        for (let idx = 0; idx < total; idx++) {
            const ch = chapters[idx];
            const srcParas = Array.isArray(ch.paragraphs) && ch.paragraphs.length
                ? ch.paragraphs
                : String(ch.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

            const hasTitle = Boolean(ch.title && ch.title.trim());
            const combined = hasTitle ? [ch.title.trim(), ...srcParas] : [...srcParas];
            const chunks = buildChunks(combined, getActiveMaxChars(pool));

            const outItems = [];
            for (const batch of chunks) {
                const joined = batch.join('\n\n');
                const res = await translateWithFailover(joined, targetLang, pool, stats, reportWait(idx));
                const parts = res.text.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
                if (parts.length > 0) outItems.push(...parts);
                else outItems.push(res.text);
            }

            const translatedTitle = hasTitle ? (outItems.shift() || ch.title) : '';
            const paragraphs = outItems;
            const text = paragraphs.join('\n\n');

            translatedChapters[idx] = {
                ...ch,
                title: translatedTitle,
                paragraphs,
                text,
                wordCount: text ? (text.match(/\S+/g) || []).length : 0
            };

            const completed = idx + 1;
            if (onProgress) {
                const elapsedMs = Date.now() - startTime;
                const msPerChap = elapsedMs / completed;
                const remaining = total - completed;
                const etaSeconds = remaining > 0
                    ? Math.max(1, Math.round((remaining * msPerChap) / 1000))
                    : 0;
                onProgress({
                    chapterIndex: completed,
                    totalChapters: total,
                    percent: Math.round((completed / Math.max(1, total)) * 100),
                    etaSeconds,
                    provider: stats.lastProvider,
                    failovers: stats.failovers,
                    lastError: stats.lastError
                });
            }
        }

        return {
            ...bookData,
            novelTitle: titleRes.text || bookData.novelTitle,
            novelSynopsis: synRes.text || bookData.novelSynopsis,
            chapters: translatedChapters
        };
    }

    async function translateChunk(text, targetLang, apiKeys = {}) {
        const pool = buildProviderPool(apiKeys);
        const stats = { lastProvider: pool[0].label, failovers: 0, lastError: '' };
        const res = await translateWithFailover(text, targetLang, pool, stats);
        return res.text;
    }

    return {
        buildProviderPool,
        translateChunk,
        translateBook
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NovelTranslator };
}
