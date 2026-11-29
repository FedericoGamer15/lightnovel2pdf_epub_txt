/**
 * Novel Scraper Pro v7.0 — Offline Neural Translation Web Worker
 * Runs quantized MarianMT (Xenova/opus-mt-*) locally via Transformers.js + ONNX WASM.
 * Zero API keys, zero HTTP 429 limits, 100% local in Brave / Chrome / Edge.
 */

import { pipeline, env } from './lib/transformers.web.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./lib/', import.meta.url).href;

const MODEL_MAP = {
    'en-es': { repo: 'Xenova/opus-mt-en-es',      prefix: '' },
    'en-pt': { repo: 'Xenova/opus-mt-en-ROMANCE', prefix: '>>pt<< ' },
    'en-fr': { repo: 'Xenova/opus-mt-en-fr',      prefix: '' },
    'en-de': { repo: 'Xenova/opus-mt-en-de',      prefix: '' },
    'en-it': { repo: 'Xenova/opus-mt-en-it',      prefix: '' },
    'es-en': { repo: 'Xenova/opus-mt-es-en',      prefix: '' },
    'pt-en': { repo: 'Xenova/opus-mt-ROMANCE-en', prefix: '' },
    'fr-en': { repo: 'Xenova/opus-mt-fr-en',      prefix: '' },
    'de-en': { repo: 'Xenova/opus-mt-de-en',      prefix: '' },
    'it-en': { repo: 'Xenova/opus-mt-it-en',      prefix: '' }
};

let activePair = null;
let translatorPipe = null;

async function ensureModel(pair) {
    const cfg = MODEL_MAP[pair];
    if (!cfg) throw new Error(`Unsupported language pair: ${pair}`);

    if (activePair === pair && translatorPipe) {
        return { pipe: translatorPipe, prefix: cfg.prefix };
    }

    translatorPipe = null;
    activePair = null;

    self.postMessage({ type: 'model-status', status: 'loading', repo: cfg.repo });

    translatorPipe = await pipeline('translation', cfg.repo, {
        dtype: 'q8',
        progress_callback: (info) => {
            if (info && (info.status === 'progress' || info.status === 'done' || info.status === 'initiate')) {
                self.postMessage({
                    type: 'model-progress',
                    status: info.status,
                    file: info.file || '',
                    progress: typeof info.progress === 'number' ? Math.round(info.progress) : 0
                });
            }
        }
    });

    activePair = pair;
    self.postMessage({ type: 'model-status', status: 'ready', repo: cfg.repo });
    return { pipe: translatorPipe, prefix: cfg.prefix };
}

/**
 * Splits a long paragraph into <=360-char sentence chunks so MarianMT (512-token limit)
 * never truncates text.
 */
function splitIntoSafeSegments(text, maxChars = 360) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    if (clean.length <= maxChars) return [clean];

    const sentences = clean.split(/(?<=[.!?…»"])\s+/);
    const chunks = [];
    let buf = '';

    for (const sent of sentences) {
        if (!sent) continue;
        if (buf && (buf.length + sent.length + 1) > maxChars) {
            chunks.push(buf.trim());
            buf = sent;
        } else {
            buf = buf ? `${buf} ${sent}` : sent;
        }
        // Hard wrap if a single sentence has no punctuation and exceeds maxChars
        while (buf.length > maxChars) {
            let cut = buf.lastIndexOf(' ', maxChars);
            if (cut < 80) cut = maxChars;
            chunks.push(buf.slice(0, cut).trim());
            buf = buf.slice(cut).trim();
        }
    }
    if (buf.trim()) chunks.push(buf.trim());
    return chunks;
}

async function translateText(pipe, prefix, text) {
    const segments = splitIntoSafeSegments(text);
    if (!segments.length) return '';

    const out = [];
    for (const seg of segments) {
        const res = await pipe(prefix + seg, { max_new_tokens: 256 });
        const translated = Array.isArray(res) && res[0]?.translation_text
            ? res[0].translation_text.trim()
            : seg;
        out.push(translated);
    }
    return out.join(' ');
}

self.onmessage = async (event) => {
    const msg = event.data || {};

    try {
        if (msg.type === 'init') {
            await ensureModel(msg.pair);
            self.postMessage({ type: 'init-done', id: msg.id });
            return;
        }

        if (msg.type === 'translate-text') {
            const { pipe, prefix } = await ensureModel(msg.pair);
            const text = await translateText(pipe, prefix, msg.text || '');
            self.postMessage({ type: 'text-done', id: msg.id, text });
            return;
        }

        if (msg.type === 'translate-chapter') {
            const { pipe, prefix } = await ensureModel(msg.pair);
            const title = msg.title ? await translateText(pipe, prefix, msg.title) : '';
            const paragraphs = [];
            for (const p of (msg.paragraphs || [])) {
                const tr = await translateText(pipe, prefix, p);
                if (tr) paragraphs.push(tr);
            }
            self.postMessage({
                type: 'chapter-done',
                id: msg.id,
                title,
                paragraphs
            });
        }
    } catch (err) {
        self.postMessage({
            type: 'error',
            id: msg.id,
            error: err?.message || String(err)
        });
    }
};
