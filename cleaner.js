/**
 * Novel Scraper Pro v6.0 — Smart DOM Cleaner, Selector Generator & Auto-Detector
 * Works in both browser content-script context and Node.js (for automated auditing/testing).
 */

const NovelCleaner = (() => {
    // Selectors for noise/ad elements inside chapter containers
    const NOISE_SELECTORS = [
        'script', 'style', 'noscript', 'iframe', 'ins', 'svg', 'form', 'input', 'button',
        '.ads', '.ad', '.advert', '.advertisement', '.adsbygoogle', '.google-auto-placed',
        '.sharedaddy', '.share-buttons', '.social-share', '.jp-relatedposts',
        '.chapter-nav', '.nav-links', '.post-navigation', '.wp-block-buttons',
        '.comments', '#comments', '.disqus_thread', '.patreon', '.ko-fi', '.donate',
        '[class*="ad-container"]', '[class*="banner"]', '[id*="google_ads"]',
        '[style*="display: none"]', '[style*="display:none"]', '[hidden]'
    ];

    // Common promo/watermark line patterns to strip from extracted text
    const NOISE_LINE_PATTERNS = [
        /^read\s+(latest|more)?\s*chapters?\s+(at|on)\s+/i,
        /^this\s+chapter\s+is\s+updated\s+by\s+/i,
        /^please\s+support\s+(us|the\s+author|the\s+translator)/i,
        /^prev(ious)?\s+chapter\s*\|?\s*next\s+chapter$/i,
        /^cap[ií]tulo\s+anterior\s*\|?\s*(siguiente|pr[oó]ximo)\s+cap[ií]tulo$/i,
        /^table\s+of\s+contents$/i,
        /^advertisement$/i
    ];

    // Common CSS selectors across popular web-novel & light-novel sites
    const CONTENT_CANDIDATES = [
        '#chapter-content', '#chr-content', '#chapter_content', '#chapter-container',
        '.chapter-content', '.chr-c', '.reading-content', '.text-left',
        '.entry-content', '.post-content', '.chapter-inner', '.chapter-body',
        '.novel-content', '.fr-view', 'article .content', 'article'
    ];

    const CHAPTER_TITLE_CANDIDATES = [
        '.chr-title', '.chapter-title', '#chapter-heading', '.entry-title',
        'h1.title', 'h2.chapter-title', 'article h1', 'article h2', 'h1'
    ];

    const NEXT_BTN_CANDIDATES = [
        '#next_chap', '#next-chap', '#next_chapter', '#next-chapter',
        'a[rel="next"]', 'a[data-chapter-nav="next"]', 'a[data-nav="next"]',
        'a[aria-label*="Next" i]', 'a[aria-label*="Siguiente" i]', 'a[aria-label*="Próximo" i]',
        'a.next_page', 'a.btn-next', 'a.next-chap', 'a.next-chapter',
        '.nav-next a', '.next_page a', '.chap-next a'
    ];

    const NEXT_TEXT_REGEX = /^(next|next\s*chap(ter)?|siguiente|siguiente\s*cap[ií]tulo|pr[oó]ximo|pr[oó]ximo\s*cap[ií]tulo|cap[ií]tulo\s*siguiente|seguinte|>>|»|→|›)$/i;
    const NEXT_HINT_REGEX = /\b(next|siguiente|pr[oó]ximo|seguinte)\b/i;
    const PREV_HINT_REGEX = /\b(prev|previous|anterior|atrás|voltar)\b/i;

    /**
     * Checks if an HTML id looks dynamically generated / per-chapter (e.g. post-12345, chap-99).
     */
    function isDynamicId(id) {
        if (!id) return true;
        if (/\d{2,}/.test(id)) return true; // contains 2+ consecutive digits
        if (/^(ember|react|vue|ng|uid|el|node)[-_]/i.test(id)) return true;
        return false;
    }

    /**
     * Escape CSS identifier safely (works even if CSS.escape is unavailable in tests).
     */
    function escapeCssIdent(str) {
        if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
            return CSS.escape(str);
        }
        return str.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
    }

    /**
     * Generates a resilient CSS selector that survives navigation across chapters.
     * Avoids dynamic numeric IDs (e.g., #post-8492) and extension hover classes.
     */
    function generateSelector(el, rootDoc = (typeof document !== 'undefined' ? document : null)) {
        if (!el || !el.tagName) return '';

        // 1. Prefer semantic, non-dynamic ID
        if (el.id && !isDynamicId(el.id)) {
            return '#' + escapeCssIdent(el.id);
        }

        // 2. Prefer semantic navigation attributes (distinguishes Prev vs Next even when they share classes!)
        const tag = el.tagName.toLowerCase();
        if (el.getAttribute) {
            if (el.getAttribute('rel') === 'next') {
                return `${tag}[rel="next"]`;
            }
            for (const attr of ['data-chapter-nav', 'data-nav', 'data-action', 'data-dir', 'data-direction']) {
                const val = el.getAttribute(attr);
                if (val && /^[a-zA-Z0-9_-]{1,32}$/.test(val)) {
                    return `${tag}[${attr}="${val}"]`;
                }
            }
            const aria = el.getAttribute('aria-label');
            if (aria && NEXT_HINT_REGEX.test(aria) && !PREV_HINT_REGEX.test(aria)) {
                const safeAria = aria.replace(/"/g, '\\"');
                return `${tag}[aria-label="${safeAria}"]`;
            }
        }

        // 3. Semantic classes (filter out only our own hover class and utility/random classes)
        const getCleanClasses = (node) => {
            if (!node.className || typeof node.className !== 'string') return [];
            return node.className
                .trim()
                .split(/\s+/)
                .filter(c =>
                    c.length > 1 &&
                    c !== 'novel-scraper-hover' &&
                    !c.startsWith('scraper-') &&
                    !/^(active|hover|focus|selected|current|show|open)$/i.test(c) &&
                    !/\d{3,}/.test(c)
                );
        };

        const classes = getCleanClasses(el);
        if (classes.length > 0) {
            const candidate = tag + '.' + classes.slice(0, 3).map(escapeCssIdent).join('.');
            if (!rootDoc || rootDoc.querySelectorAll(candidate).length === 1) {
                return candidate;
            }
            // Anchor with parent if ambiguous
            if (el.parentElement) {
                const pId = el.parentElement.id;
                if (pId && !isDynamicId(pId)) {
                    return `#${escapeCssIdent(pId)} > ${candidate}`;
                }
                const pClasses = getCleanClasses(el.parentElement);
                if (pClasses.length > 0) {
                    return `${el.parentElement.tagName.toLowerCase()}.${escapeCssIdent(pClasses[0])} ${candidate}`;
                }
            }
            return candidate;
        }

        // 4. Fallback: parent anchor + tag
        if (el.parentElement) {
            const pId = el.parentElement.id;
            if (pId && !isDynamicId(pId)) {
                return `#${escapeCssIdent(pId)} ${tag}`;
            }
            const pClasses = getCleanClasses(el.parentElement);
            if (pClasses.length > 0) {
                return `${el.parentElement.tagName.toLowerCase()}.${escapeCssIdent(pClasses[0])} ${tag}`;
            }
        }

        return tag;
    }

    /**
     * Cleans an extracted DOM element and returns structured paragraphs + clean plain text.
     */
    function extractCleanText(element) {
        if (!element) return { text: '', paragraphs: [], wordCount: 0 };

        const clone = element.cloneNode(true);

        // Remove known noise elements
        try {
            clone.querySelectorAll(NOISE_SELECTORS.join(',')).forEach(node => node.remove());
        } catch (e) {
            // Fallback if any selector isn't supported
            NOISE_SELECTORS.forEach(sel => {
                try { clone.querySelectorAll(sel).forEach(n => n.remove()); } catch (_) {}
            });
        }

        // Extract paragraphs cleanly: preserve <p>, <br>, <div> block breaks
        const rawParagraphs = [];
        const blockNodes = clone.querySelectorAll('p, h1, h2, h3, h4, blockquote, li');

        if (blockNodes.length >= 2) {
            blockNodes.forEach(node => {
                // Skip nested blocks to avoid duplication
                if (node.closest('blockquote') && node.tagName !== 'BLOCKQUOTE') return;
                const txt = normalizeWhitespace(node.textContent || '');
                if (txt) rawParagraphs.push(txt);
            });
        } else {
            // Convert <br> to newlines and split
            clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
            const raw = (clone.innerText !== undefined ? clone.innerText : clone.textContent) || '';
            raw.split(/\n+/).forEach(line => {
                const txt = normalizeWhitespace(line);
                if (txt) rawParagraphs.push(txt);
            });
        }

        // Filter out promo / watermark lines
        const paragraphs = rawParagraphs.filter(p => !isNoiseLine(p));
        const text = paragraphs.join('\n\n');
        const wordCount = countWords(text);

        return { text, paragraphs, wordCount };
    }

    function normalizeWhitespace(str) {
        return String(str || '')
            .replace(/\u00A0/g, ' ')           // non-breaking space
            .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width chars
            .replace(/[ \t]+/g, ' ')
            .trim();
    }

    function isNoiseLine(line) {
        if (!line || line.length < 2) return true;
        return NOISE_LINE_PATTERNS.some(rx => rx.test(line));
    }

    function countWords(text) {
        if (!text) return 0;
        const matches = text.trim().match(/\S+/g);
        return matches ? matches.length : 0;
    }

    /**
     * Formats large counts cleanly: 950 -> "950", 12500 -> "12.5k", 1229835 -> "1.2M".
     */
    function formatCompactNumber(n) {
        const num = Number(n) || 0;
        if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        return String(num);
    }

    /**
     * Sanitizes text for jsPDF standard WinAnsi fonts (Helvetica / Times)
     * so curly quotes, em-dashes, and ellipses render cleanly instead of garbled glyphs.
     */
    function sanitizeForPdf(text) {
        return String(text || '')
            .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
            .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
            .replace(/[\u2013\u2014\u2015]/g, '-')
            .replace(/\u2026/g, '...')
            .replace(/\u00A0/g, ' ')
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, ''); // Keep Latin-1 (Spanish/Portuguese/French accents)
    }

    /**
     * Sanitizes a string for safe cross-platform filenames while preserving readable spaces & hyphens.
     */
    function sanitizeFilename(name, fallback = 'novel') {
        const clean = String(name || '')
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 75);
        return clean || fallback;
    }

    /**
     * Extracts a chapter number from a chapter title (e.g. "Chapter 50: Final" -> 50), or null.
     */
    function extractChapterNumber(title) {
        if (!title) return null;
        const m = /(?:cap(?:[ií]tulo|\.)?|chap(?:ter|\.)?|ch\.?|ep(?:isodio|isode|\.)?|#)\s*(\d+(?:\.\d+)?)/i.exec(title)
            || /^\s*(\d+(?:\.\d+)?)\b/.exec(title);
        return m ? m[1] : null;
    }

    /**
     * Builds a clean, descriptive export filename including title, author, and chapter range:
     * e.g. "I'm Spider-Man (MCU) - Author - 1-50 cap.pdf"
     */
    function buildExportFilename(bookData, ext, options = {}) {
        const chapters = Array.isArray(bookData?.chapters) ? bookData.chapters : [];
        const titlePart = sanitizeFilename(bookData?.novelTitle || 'Novel', 'Novel');
        const authorPart = bookData?.novelAuthor ? sanitizeFilename(bookData.novelAuthor, '') : '';

        let rangePart = '';
        if (chapters.length > 0) {
            const firstNum = extractChapterNumber(chapters[0]?.title) || '1';
            const lastNum = extractChapterNumber(chapters[chapters.length - 1]?.title) || String(chapters.length);
            rangePart = (firstNum === lastNum) ? `${firstNum} cap` : `${firstNum}-${lastNum} cap`;
        }

        const parts = [titlePart];
        if (authorPart) parts.push(authorPart);
        if (rangePart) parts.push(rangePart);

        let base = parts.join(' - ');
        if (options.translateLang && options.translateLang !== 'original') {
            base += ` [${String(options.translateLang).toUpperCase()}]`;
        }
        return `${base}.${ext}`;
    }

    /**
     * Resolves a potentially relative URL against a base URL.
     */
    function resolveUrl(href, baseUrl) {
        if (!href) return null;
        const trimmed = href.trim();
        if (!trimmed || trimmed.startsWith('#') || /^javascript:/i.test(trimmed)) return null;
        try {
            return new URL(trimmed, baseUrl).href;
        } catch (e) {
            return null;
        }
    }

    /**
     * Checks if an element is disabled (works for both <button> and <a> tags).
     */
    function isDisabledElement(el) {
        if (!el) return true;
        if (el.disabled) return true;
        if (el.hasAttribute && (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true')) return true;
        if (el.classList && el.classList.contains('disabled')) return true;
        return false;
    }

    /**
     * Checks if an element clearly represents a "Previous Chapter" control.
     */
    function isPrevControl(el) {
        if (!el) return false;
        const attrs = el.getAttribute ? [
            el.getAttribute('rel'),
            el.getAttribute('data-chapter-nav'),
            el.getAttribute('data-nav'),
            el.getAttribute('aria-label'),
            el.getAttribute('id')
        ].filter(Boolean).join(' ') : '';
        if (PREV_HINT_REGEX.test(attrs) && !NEXT_HINT_REGEX.test(attrs)) return true;

        const txt = normalizeWhitespace(el.textContent || '');
        if (PREV_HINT_REGEX.test(txt) && !NEXT_HINT_REGEX.test(txt)) return true;
        return false;
    }

    /**
     * Checks if an element clearly represents a "Next Chapter" control.
     */
    function isNextControl(el) {
        if (!el) return false;
        const attrs = el.getAttribute ? [
            el.getAttribute('rel'),
            el.getAttribute('data-chapter-nav'),
            el.getAttribute('data-nav'),
            el.getAttribute('aria-label'),
            el.getAttribute('id')
        ].filter(Boolean).join(' ') : '';
        if (NEXT_HINT_REGEX.test(attrs) && !PREV_HINT_REGEX.test(attrs)) return true;

        const txt = normalizeWhitespace(el.textContent || '');
        if (NEXT_TEXT_REGEX.test(txt) || (NEXT_HINT_REGEX.test(txt) && !PREV_HINT_REGEX.test(txt))) return true;
        return false;
    }

    /**
     * Finds the Next Chapter anchor/button in a document using saved selector + smart fallbacks.
     * Safeguards against shared Prev/Next classes (e.g. a.btn.btn-success.js-chapter-nav)
     * by inspecting all matches, rejecting disabled/Prev controls, and preferring Next controls.
     */
    function findNextButton(doc, savedSelector) {
        if (savedSelector) {
            try {
                const matches = Array.from(doc.querySelectorAll(savedSelector)).filter(el => !isDisabledElement(el));
                if (matches.length > 0) {
                    // 1. Prefer an element that explicitly looks like "Next"
                    const explicitNext = matches.find(el => isNextControl(el));
                    if (explicitNext) return explicitNext;

                    // 2. Otherwise pick the first non-Prev match
                    const nonPrev = matches.find(el => !isPrevControl(el));
                    if (nonPrev) return nonPrev;
                }
            } catch (_) {}
        }

        for (const sel of NEXT_BTN_CANDIDATES) {
            try {
                const matches = Array.from(doc.querySelectorAll(sel)).filter(el => !isDisabledElement(el) && !isPrevControl(el));
                if (matches.length > 0) return matches[0];
            } catch (_) {}
        }

        // Heuristic text scan on links/buttons
        const links = Array.from(doc.querySelectorAll('a, button'));
        for (const el of links) {
            if (isDisabledElement(el) || isPrevControl(el)) continue;
            const txt = normalizeWhitespace(el.textContent || '');
            if (NEXT_TEXT_REGEX.test(txt)) {
                return el;
            }
        }
        return null;
    }

    /**
     * Smart Auto-Detector: analyzes the current DOM and detects selectors + metadata automatically.
     */
    function autoDetectPage(doc) {
        const result = {
            selectors: {},
            novelTitle: '',
            novelAuthor: '',
            novelSynopsis: '',
            coverUrl: '',
            confidence: 0
        };

        // 1. Detect chapter content container
        let bestContent = null;
        for (const sel of CONTENT_CANDIDATES) {
            try {
                const el = doc.querySelector(sel);
                if (el) {
                    const { wordCount } = extractCleanText(el);
                    if (wordCount >= 80) {
                        bestContent = { el, sel, wordCount };
                        break;
                    }
                }
            } catch (_) {}
        }

        // Fallback heuristic: find div/section/article with highest paragraph text density
        if (!bestContent) {
            let topScore = 0;
            doc.querySelectorAll('div, section, article, main').forEach(el => {
                if (el.id && el.id.startsWith('scraper-')) return;
                const pCount = el.querySelectorAll(':scope > p').length;
                if (pCount < 3) return;
                const { wordCount } = extractCleanText(el);
                const score = wordCount + (pCount * 15);
                if (wordCount >= 100 && score > topScore) {
                    topScore = score;
                    bestContent = { el, sel: generateSelector(el, doc), wordCount };
                }
            });
        }

        if (bestContent) {
            result.selectors.content = bestContent.sel;
            result.confidence += 45;
        }

        // 2. Detect Next button
        const nextEl = findNextButton(doc, null);
        if (nextEl) {
            result.selectors.nextBtn = generateSelector(nextEl, doc);
            result.confidence += 35;
        }

        // 3. Detect Chapter Title
        for (const sel of CHAPTER_TITLE_CANDIDATES) {
            try {
                const el = doc.querySelector(sel);
                const txt = normalizeWhitespace(el?.textContent || '');
                if (txt && txt.length >= 2 && txt.length <= 160) {
                    result.selectors.chapterTitle = sel;
                    result.confidence += 10;
                    break;
                }
            } catch (_) {}
        }

        // 4. Detect Novel Title & Author & Cover from meta tags or page
        const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
        const pageTitle = doc.title || '';
        const h1 = doc.querySelector('h1')?.textContent || '';
        result.novelTitle = normalizeWhitespace(
            (ogTitle || h1 || pageTitle).split(/\s*[-|–—]\s*/)[0]
        );

        const authorMeta = doc.querySelector('meta[name="author"]')?.getAttribute('content');
        if (authorMeta) result.novelAuthor = normalizeWhitespace(authorMeta);

        const ogDesc = doc.querySelector('meta[property="og:description"], meta[name="description"]')?.getAttribute('content');
        if (ogDesc) result.novelSynopsis = normalizeWhitespace(ogDesc);

        const ogImg = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
        if (ogImg) {
            result.coverUrl = ogImg;
            result.confidence += 10;
        }

        return result;
    }

    /**
     * Computes a lightweight content fingerprint for duplicate detection.
     */
    function contentHash(text) {
        const sample = normalizeWhitespace(text).slice(0, 400);
        let hash = 5381;
        for (let i = 0; i < sample.length; i++) {
            hash = ((hash << 5) + hash) ^ sample.charCodeAt(i);
        }
        return (hash >>> 0).toString(16);
    }

    // =========================================================================
    // PROPER-NAME AUTO-DETECTION & GLOSSARY PLACEHOLDER SHIELDING (v7.2)
    // =========================================================================
    const NAME_STOPWORDS = new Set([
        'I', 'The', 'A', 'An', 'In', 'On', 'At', 'To', 'For', 'Of', 'By', 'With', 'From',
        'And', 'Or', 'But', 'Nor', 'So', 'Yet', 'If', 'Then', 'Else', 'When', 'While',
        'He', 'She', 'It', 'They', 'We', 'You', 'His', 'Her', 'Their', 'Our', 'My', 'Your',
        'This', 'That', 'These', 'Those', 'There', 'Here', 'Where', 'Who', 'What', 'Which', 'Why', 'How',
        'Yes', 'No', 'Not', 'Well', 'Oh', 'Ah', 'Huh', 'Hmm', 'Hey', 'Okay', 'Ok', 'Sure', 'Yeah',
        'Chapter', 'Chapters', 'Part', 'Volume', 'Prologue', 'Epilogue', 'Author', 'Note', 'Notes',
        'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
        'January', 'February', 'March', 'April', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
        'English', 'Spanish', 'Chinese', 'Japanese', 'Korean', 'American', 'God', 'Lord', 'Sir', 'Mr', 'Mrs', 'Ms', 'Dr',
        'El', 'La', 'Los', 'Las', 'Un', 'Una', 'Pero', 'Porque', 'Como', 'Cuando', 'Donde', 'Capítulo'
    ]);

    /**
     * Scans the first half of the novel's chapters (plus title/synopsis) and auto-detects
     * frequent proper names (character names, places, hero aliases) occurring mid-sentence.
     */
    function extractProperNames(chapters, maxNames = 80, extraText = '') {
        if (!Array.isArray(chapters) || chapters.length === 0) return [];
        const halfCount = Math.max(1, Math.ceil(chapters.length / 2));
        const sampleChapters = chapters.slice(0, halfCount);
        const counts = new Map();

        // Match capitalized 1-2 word tokens (including hyphenated like Spider-Man) that appear
        // AFTER a lowercase word or comma (mid-sentence) to avoid sentence-start false positives.
        const midSentenceRx = /(?:[a-z,;:])\s+([A-Z][a-zA-Z'-]{1,20}(?:\s+[A-Z][a-zA-Z'-]{1,20})?)/g;

        const scanText = (txt) => {
            midSentenceRx.lastIndex = 0;
            let m;
            while ((m = midSentenceRx.exec(txt)) !== null) {
                const candidate = m[1].replace(/['’]s$/i, '').trim();
                if (candidate.length < 2) continue;
                const parts = candidate.split(/\s+/);
                if (parts.every(p => NAME_STOPWORDS.has(p))) continue;
                if (parts.length === 2 && (NAME_STOPWORDS.has(parts[0]) || NAME_STOPWORDS.has(parts[1]))) {
                    const keep = NAME_STOPWORDS.has(parts[0]) ? parts[1] : parts[0];
                    if (keep.length >= 2 && !NAME_STOPWORDS.has(keep)) {
                        counts.set(keep, (counts.get(keep) || 0) + 1);
                    }
                    continue;
                }
                counts.set(candidate, (counts.get(candidate) || 0) + 1);
            }
        };

        if (extraText) scanText(String(extraText));
        for (const ch of sampleChapters) {
            scanText(String(ch?.text || ''));
        }

        const minFreq = sampleChapters.length > 50 ? 4 : (sampleChapters.length <= 3 ? 2 : 3);
        return Array.from(counts.entries())
            .filter(([, c]) => c >= minFreq)
            .sort((a, b) => b[1] - a[1])
            .slice(0, maxNames)
            .map(([name]) => name);
    }

    /**
     * Parses glossary text (one entry per line: "Peter" or "Ancient One = La Anciana").
     * Sorted longest-first so multi-word terms shield before single-word substrings.
     */
    function parseGlossary(rawText) {
        const entries = [];
        const seen = new Set();
        for (const line of String(rawText || '').split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) continue;
            const eqIdx = trimmed.indexOf('=');
            const source = (eqIdx >= 0 ? trimmed.slice(0, eqIdx) : trimmed).trim();
            const target = (eqIdx >= 0 ? trimmed.slice(eqIdx + 1) : source).trim();
            if (!source || seen.has(source)) continue;
            seen.add(source);
            entries.push({ source, target: target || source });
        }
        return entries.sort((a, b) => b.source.length - a.source.length);
    }

    /**
     * Built-in web-novel / fanfic metadata terms for EN -> ES that lightweight NMT
     * models frequently mangle (e.g., "Male Lead" -> "Lídida masculina").
     */
    const BUILTIN_WEB_NOVEL_ES = [
        { source: 'Male Lead', target: 'Protagonista masculino' },
        { source: 'Female Lead', target: 'Protagonista femenina' },
        { source: 'Main Character', target: 'Protagonista' },
        { source: 'Love Interest', target: 'Interés amoroso' },
        { source: "Author's Note", target: 'Nota del autor' }
    ];

    /**
     * Fixes missing spaces after punctuation/parentheses in poorly-formatted web novel
     * synopses (e.g. "Spider-Man.Male", "(Tom Holland)Female", "5'8.(A/N:") before translation.
     */
    function preCleanForTranslation(text) {
        return String(text || '')
            .replace(/([a-z0-9\)])\.([A-Z\(])/g, '$1. $2')
            .replace(/([a-z0-9])\)([A-Z])/g, '$1) $2');
    }

    function escapeRegex(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    /**
     * Replaces glossary terms with opaque uppercase tokens (ZXQ001, ZXQ002...)
     * case-sensitively so "May" (name) is shielded while lowercase "may" (verb) is translated.
     */
    function shieldTerms(text, glossaryEntries) {
        let out = preCleanForTranslation(text);
        if (!Array.isArray(glossaryEntries) || glossaryEntries.length === 0) {
            return { text: out, tokens: [] };
        }
        const tokens = [];
        for (let i = 0; i < glossaryEntries.length; i++) {
            const { source, target } = glossaryEntries[i];
            const rx = new RegExp(`(?<![A-Za-zÀ-ÿ0-9_-])${escapeRegex(source)}(?![A-Za-zÀ-ÿ0-9_-])`, 'g');
            if (rx.test(out)) {
                const token = `ZXQ${String(tokens.length + 1).padStart(3, '0')}`;
                out = out.replace(rx, token);
                tokens.push({ token, target });
            }
        }
        return { text: out, tokens };
    }

    /**
     * Restores opaque tokens back to their target glossary terms (tolerant to
     * occasional spaces or suffixes inserted by NMT, e.g. "ZXQ 001" or "ZXQ001s").
     */
    function unshieldTerms(text, tokens) {
        let out = String(text || '');
        if (!Array.isArray(tokens) || tokens.length === 0) return out;
        for (const { token, target } of tokens) {
            const num = token.slice(3);
            out = out.replace(new RegExp(`ZXQ\\s*${num}`, 'gi'), target);
        }
        return out;
    }

    /**
     * Restores missing Spanish opening question marks (¿) when NMT omits them,
     * placing ¿ cleanly AFTER any leading dash/quote (e.g. "- ¿Qué hora es?").
     */
    function polishSpanish(text) {
        return String(text || '').replace(
            /(?<=^|[.!?\n"'«»—-])([\s—-]*)([^¿¡.!?\n"'«»—-][^¿¡.!?\n"'«»]*?\?)/g,
            (match, lead, question) => {
                if (question.includes('¿')) return match;
                return `${lead}¿${question}`;
            }
        );
    }

    return {
        isDynamicId,
        escapeCssIdent,
        generateSelector,
        extractCleanText,
        normalizeWhitespace,
        isNoiseLine,
        countWords,
        formatCompactNumber,
        sanitizeForPdf,
        sanitizeFilename,
        extractChapterNumber,
        buildExportFilename,
        resolveUrl,
        isDisabledElement,
        isPrevControl,
        isNextControl,
        findNextButton,
        autoDetectPage,
        contentHash,
        extractProperNames,
        parseGlossary,
        BUILTIN_WEB_NOVEL_ES,
        preCleanForTranslation,
        shieldTerms,
        unshieldTerms,
        polishSpanish
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NovelCleaner };
}
