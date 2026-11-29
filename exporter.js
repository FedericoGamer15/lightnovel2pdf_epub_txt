/**
 * Novel Scraper Pro v6.0 — Multi-Format Book Exporter (PDF Pro, EPUB 3.0, TXT)
 * Zero external dependencies for EPUB/TXT; uses bundled jsPDF 2.5.1 for PDF.
 * Works in browser (popup/extension) and Node.js (for automated verification).
 */

const NovelExporter = (() => {
    const PDF_THEMES = {
        light: { bg: '#FAFAFA', text: '#242424', title: '#111111', muted: '#666666', accent: '#1982C4', rule: '#DDDDDD' },
        dark:  { bg: '#1D1E22', text: '#C9CDD4', title: '#F2F4F8', muted: '#8B92A0', accent: '#4CC9F0', rule: '#32353E' },
        sepia: { bg: '#F4ECD8', text: '#433422', title: '#2B1E10', muted: '#7A654D', accent: '#9C5A25', rule: '#D9CBB0' }
    };

    const PAGE_FORMATS = {
        a4:     { format: 'a4',          margin: 20, coverMaxW: 95,  coverMaxH: 120 },
        letter: { format: 'letter',      margin: 20, coverMaxW: 95,  coverMaxH: 115 },
        mobile: { format: [105, 148],    margin: 9,  coverMaxW: 56,  coverMaxH: 68  }
    };

    // =========================================================================
    // 1. PURE-JS ZIP WRITER (CRC32 + Store) FOR ZERO-DEPENDENCY EPUB 3.0
    // =========================================================================
    const CRC_TABLE = (() => {
        const table = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[n] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
            crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function strToUtf8(str) {
        return new TextEncoder().encode(String(str));
    }

    /**
     * Builds a standards-compliant ZIP archive (Method 0 / Store) from [{ name, data }].
     * EPUB requires `mimetype` to be the first entry and stored uncompressed.
     */
    function buildZip(files) {
        const localParts = [];
        const centralParts = [];
        let offset = 0;

        for (const file of files) {
            const nameBytes = strToUtf8(file.name);
            const dataBytes = (file.data instanceof Uint8Array) ? file.data : strToUtf8(file.data);
            const crc = crc32(dataBytes);
            const size = dataBytes.length;

            // Local file header (30 bytes + name)
            const localHeader = new Uint8Array(30 + nameBytes.length);
            const lv = new DataView(localHeader.buffer);
            lv.setUint32(0, 0x04034B50, true); // signature
            lv.setUint16(4, 20, true);         // version needed (2.0)
            lv.setUint16(6, 0x0800, true);     // UTF-8 flag
            lv.setUint16(8, 0, true);          // compression: 0 (store)
            lv.setUint16(10, 0, true);         // mod time
            lv.setUint16(12, 0x5421, true);    // mod date
            lv.setUint32(14, crc, true);
            lv.setUint32(18, size, true);      // compressed size
            lv.setUint32(22, size, true);      // uncompressed size
            lv.setUint16(26, nameBytes.length, true);
            lv.setUint16(28, 0, true);         // extra len
            localHeader.set(nameBytes, 30);

            localParts.push(localHeader, dataBytes);

            // Central directory header (46 bytes + name)
            const centralHeader = new Uint8Array(46 + nameBytes.length);
            const cv = new DataView(centralHeader.buffer);
            cv.setUint32(0, 0x02014B50, true); // signature
            cv.setUint16(4, 20, true);         // version made by
            cv.setUint16(6, 20, true);         // version needed
            cv.setUint16(8, 0x0800, true);     // UTF-8 flag
            cv.setUint16(10, 0, true);         // compression: store
            cv.setUint16(12, 0, true);         // mod time
            cv.setUint16(14, 0x5421, true);    // mod date
            cv.setUint32(16, crc, true);
            cv.setUint32(20, size, true);
            cv.setUint32(24, size, true);
            cv.setUint16(28, nameBytes.length, true);
            cv.setUint16(30, 0, true);         // extra len
            cv.setUint16(32, 0, true);         // comment len
            cv.setUint16(34, 0, true);         // disk start
            cv.setUint16(36, 0, true);         // internal attrs
            cv.setUint32(38, 0, true);         // external attrs
            cv.setUint32(42, offset, true);    // local header offset
            centralHeader.set(nameBytes, 46);

            centralParts.push(centralHeader);
            offset += localHeader.length + dataBytes.length;
        }

        const centralOffset = offset;
        let centralSize = 0;
        for (const c of centralParts) centralSize += c.length;

        // End of Central Directory (22 bytes)
        const eocd = new Uint8Array(22);
        const ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054B50, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, files.length, true);
        ev.setUint16(10, files.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, centralOffset, true);
        ev.setUint16(20, 0, true);

        const totalSize = centralOffset + centralSize + eocd.length;
        const output = new Uint8Array(totalSize);
        let pos = 0;
        for (const p of localParts) { output.set(p, pos); pos += p.length; }
        for (const c of centralParts) { output.set(c, pos); pos += c.length; }
        output.set(eocd, pos);
        return output;
    }

    function escapeXml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function decodeDataUrl(dataUrl) {
        const match = /^data:([^;]+);base64,(.+)$/i.exec(String(dataUrl || ''));
        if (!match) return null;
        const mime = match[1].toLowerCase();
        const b64 = match[2];
        const binStr = (typeof atob === 'function')
            ? atob(b64)
            : Buffer.from(b64, 'base64').toString('binary');
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const ext = mime.includes('png') ? 'png' : (mime.includes('webp') ? 'webp' : 'jpg');
        return { mime, ext, bytes };
    }

    /**
     * Converts any data URL image (e.g., WebP/PNG) to JPEG/PNG compatible with jsPDF.
     */
    async function normalizeCoverForPdf(dataUrl) {
        if (!dataUrl) return null;
        const match = /^data:image\/(jpeg|jpg|png)/i.exec(dataUrl);
        if (match) {
            return { dataUrl, format: match[1].toUpperCase() === 'PNG' ? 'PNG' : 'JPEG' };
        }
        // In browser, convert WebP/GIF/AVIF via canvas to JPEG
        if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
            try {
                const img = await new Promise((resolve, reject) => {
                    const el = new Image();
                    el.onload = () => resolve(el);
                    el.onerror = reject;
                    el.src = dataUrl;
                });
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth || img.width;
                canvas.height = img.naturalHeight || img.height;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
                return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), format: 'JPEG' };
            } catch (_) {
                return null;
            }
        }
        return null;
    }

    function getChapterTitle(chapter, index, defaultLabel) {
        if (chapter && chapter.title && chapter.title.trim()) {
            return chapter.title.trim();
        }
        return `${defaultLabel || 'Capítulo'} ${index + 1}`;
    }

    function splitParagraphs(chapter) {
        if (Array.isArray(chapter.paragraphs) && chapter.paragraphs.length > 0) {
            return chapter.paragraphs;
        }
        return String(chapter.text || '')
            .split(/\n{2,}|\r\n\r\n/)
            .map(p => p.replace(/\s+/g, ' ').trim())
            .filter(Boolean);
    }

    // =========================================================================
    // 2. EPUB 3.0 GENERATOR
    // =========================================================================
    function buildEpubBytes(bookData, options = {}) {
        const chapters = bookData.chapters || [];
        const lang = options.lang || 'es';
        const t = (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[lang]) ? TRANSLATIONS[lang] : {
            chapter_default: 'Capítulo',
            pdf_toc: 'Índice',
            pdf_synopsis: 'SINOPSIS',
            pdf_stats: 'Capítulos',
            pdf_words: 'Palabras',
            pdf_by: 'Por'
        };

        const title = bookData.novelTitle || 'Novel';
        const author = bookData.novelAuthor || 'Unknown';
        const synopsis = bookData.novelSynopsis || '';
        const bookId = `urn:uuid:nsp-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const modifiedIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        const coverInfo = bookData.novelCover ? decodeDataUrl(bookData.novelCover) : null;

        const files = [];
        // 1. mimetype (MUST be first and uncompressed)
        files.push({ name: 'mimetype', data: 'application/epub+zip' });

        // 2. META-INF/container.xml
        files.push({
            name: 'META-INF/container.xml',
            data: `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
        });

        // 3. OEBPS/style.css
        files.push({
            name: 'OEBPS/style.css',
            data: `body { font-family: Georgia, "Times New Roman", serif; line-height: 1.65; margin: 5%; color: inherit; }
h1, h2 { text-align: center; line-height: 1.3; margin-bottom: 1em; page-break-after: avoid; }
h1.book-title { font-size: 2em; margin-top: 1em; }
p { text-indent: 1.2em; margin: 0.6em 0; text-align: justify; }
p.no-indent { text-indent: 0; }
.cover-wrap { text-align: center; margin: 1.5em 0; }
.cover-wrap img { max-width: 85%; max-height: 60vh; border-radius: 4px; }
.meta { text-align: center; opacity: 0.8; font-style: italic; margin-bottom: 1.5em; }
.synopsis { border-top: 1px solid #999; padding-top: 1em; margin-top: 1.5em; }
nav ol { list-style-type: none; padding-left: 0; }
nav li { margin: 0.4em 0; }`
        });

        // 4. Cover binary if available
        if (coverInfo) {
            files.push({ name: `OEBPS/cover.${coverInfo.ext}`, data: coverInfo.bytes });
        }

        // 5. Title & Synopsis page
        const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || (c.text ? c.text.split(/\s+/).length : 0)), 0);
        const titlePageHtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(lang)}">
<head>
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <h1 class="book-title">${escapeXml(title)}</h1>
  ${author ? `<p class="meta no-indent">${escapeXml(t.pdf_by)} ${escapeXml(author)}</p>` : ''}
  ${coverInfo ? `<div class="cover-wrap"><img src="cover.${coverInfo.ext}" alt="Cover"/></div>` : ''}
  <p class="meta no-indent">${escapeXml(t.pdf_stats)}: ${chapters.length} &#8226; ${escapeXml(t.pdf_words)}: ${totalWords.toLocaleString()}</p>
  ${synopsis ? `<div class="synopsis"><h2>${escapeXml(t.pdf_synopsis)}</h2><p class="no-indent">${escapeXml(synopsis).replace(/\n+/g, '</p><p class="no-indent">')}</p></div>` : ''}
</body>
</html>`;
        files.push({ name: 'OEBPS/title.xhtml', data: titlePageHtml });

        // 6. Chapters XHTML + manifest/spine/nav lists
        const manifestItems = [
            `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
            `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
            `<item id="css" href="style.css" media-type="text/css"/>`,
            `<item id="titlepage" href="title.xhtml" media-type="application/xhtml+xml"/>`
        ];
        if (coverInfo) {
            manifestItems.push(`<item id="cover-image" href="cover.${coverInfo.ext}" media-type="${escapeXml(coverInfo.mime)}" properties="cover-image"/>`);
        }

        const spineItems = [`<itemref idref="titlepage"/>`];
        const navLinks = [];
        const ncxPoints = [];

        chapters.forEach((ch, idx) => {
            const num = String(idx + 1).padStart(4, '0');
            const filename = `ch${num}.xhtml`;
            const chapTitle = getChapterTitle(ch, idx, t.chapter_default);
            const paras = splitParagraphs(ch);
            const bodyParas = paras.map(p => `  <p>${escapeXml(p)}</p>`).join('\n');

            const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(lang)}">
<head>
  <title>${escapeXml(chapTitle)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <h2>${escapeXml(chapTitle)}</h2>
${bodyParas}
</body>
</html>`;
            files.push({ name: `OEBPS/${filename}`, data: xhtml });
            manifestItems.push(`<item id="ch${num}" href="${filename}" media-type="application/xhtml+xml"/>`);
            spineItems.push(`<itemref idref="ch${num}"/>`);
            navLinks.push(`      <li><a href="${filename}">${escapeXml(chapTitle)}</a></li>`);
            ncxPoints.push(`    <navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeXml(chapTitle)}</text></navLabel>
      <content src="${filename}"/>
    </navPoint>`);
        });

        // 7. OEBPS/nav.xhtml (EPUB 3 navigation)
        files.push({
            name: 'OEBPS/nav.xhtml',
            data: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(lang)}">
<head>
  <title>${escapeXml(t.pdf_toc)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>${escapeXml(t.pdf_toc)}</h1>
    <ol>
${navLinks.join('\n')}
    </ol>
  </nav>
</body>
</html>`
        });

        // 8. OEBPS/toc.ncx (EPUB 2 / Kindle compatibility)
        files.push({
            name: 'OEBPS/toc.ncx',
            data: `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(bookId)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(title)}</text></docTitle>
  <navMap>
${ncxPoints.join('\n')}
  </navMap>
</ncx>`
        });

        // 9. OEBPS/content.opf
        files.push({
            name: 'OEBPS/content.opf',
            data: `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escapeXml(bookId)}</dc:identifier>
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <dc:language>${escapeXml(lang)}</dc:language>
    ${synopsis ? `<dc:description>${escapeXml(synopsis)}</dc:description>` : ''}
    <meta property="dcterms:modified">${modifiedIso}</meta>
    ${coverInfo ? `<meta name="cover" content="cover-image"/>` : ''}
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`
        });

        return buildZip(files);
    }

    // =========================================================================
    // 3. TXT GENERATOR
    // =========================================================================
    function buildTxtContent(bookData, options = {}) {
        const chapters = bookData.chapters || [];
        const lang = options.lang || 'es';
        const t = (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[lang]) ? TRANSLATIONS[lang] : { chapter_default: 'Capítulo', pdf_by: 'Por' };
        const lines = [];
        lines.push((bookData.novelTitle || 'Novel').toUpperCase());
        if (bookData.novelAuthor) lines.push(`${t.pdf_by}: ${bookData.novelAuthor}`);
        lines.push('='.repeat(60));
        if (bookData.novelSynopsis) {
            lines.push('');
            lines.push(bookData.novelSynopsis);
            lines.push('');
            lines.push('='.repeat(60));
        }
        chapters.forEach((ch, idx) => {
            lines.push('');
            lines.push('');
            lines.push(`--- ${getChapterTitle(ch, idx, t.chapter_default)} ---`);
            lines.push('');
            lines.push(splitParagraphs(ch).join('\n\n'));
        });
        return lines.join('\n');
    }

    // =========================================================================
    // 4. PDF PRO GENERATOR (Light/Dark/Sepia, A4/Letter/Mobile 6", TOC + Outline)
    // =========================================================================
    async function generatePDF(bookData, options = {}, onProgress = null) {
        const jsPDFCtor = (typeof window !== 'undefined' && window.jspdf && window.jspdf.jsPDF)
            ? window.jspdf.jsPDF
            : (options.jsPDF || null);
        if (!jsPDFCtor) throw new Error('jsPDF library not loaded');

        const chapters = bookData.chapters || [];
        if (!chapters.length) throw new Error('No chapters to export');

        const themeKey = PDF_THEMES[options.theme] ? options.theme : 'light';
        const theme = PDF_THEMES[themeKey];
        const sizeKey = PAGE_FORMATS[options.pageSize] ? options.pageSize : 'a4';
        const sizeCfg = PAGE_FORMATS[sizeKey];
        const fontFamily = options.fontFamily === 'sans' ? 'helvetica' : 'times';
        const fontSize = Math.min(16, Math.max(8, Number(options.fontSize) || (sizeKey === 'mobile' ? 10 : 11)));
        const lang = options.lang || 'es';
        const t = (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[lang]) ? TRANSLATIONS[lang] : {
            chapter_default: 'Capítulo',
            pdf_synopsis: 'SINOPSIS',
            pdf_stats: 'Capítulos',
            pdf_words: 'Palabras',
            pdf_toc: 'Índice de Contenidos',
            pdf_by: 'Por'
        };

        const sanitize = (typeof NovelCleaner !== 'undefined')
            ? NovelCleaner.sanitizeForPdf
            : (s) => String(s || '');

        const doc = new jsPDFCtor({
            orientation: 'portrait',
            unit: 'mm',
            format: sizeCfg.format
        });

        const W = doc.internal.pageSize.getWidth();
        const H = doc.internal.pageSize.getHeight();
        const M = sizeCfg.margin;
        const maxTextW = W - (M * 2);
        const lineHeight = fontSize * 0.48;
        const headerY = sizeKey === 'mobile' ? 7 : 11;
        const footerY = H - (sizeKey === 'mobile' ? 5.5 : 9);
        const topStartY = sizeKey === 'mobile' ? 13 : 20;
        const bottomLimitY = H - (sizeKey === 'mobile' ? 11 : 17);

        const paintBg = () => {
            doc.setFillColor(theme.bg);
            doc.rect(0, 0, W, H, 'F');
        };

        const addStyledPage = () => {
            doc.addPage();
            paintBg();
        };

        // --- PAGE 1: COVER & METADATA ---
        paintBg();
        let y = sizeKey === 'mobile' ? 16 : 28;
        const cleanTitle = sanitize(bookData.novelTitle || 'Novel');
        const cleanAuthor = sanitize(bookData.novelAuthor || '');
        const cleanSynopsis = sanitize(bookData.novelSynopsis || '');

        doc.setFont(fontFamily, 'bold');
        doc.setFontSize(sizeKey === 'mobile' ? 15 : 22);
        doc.setTextColor(theme.title);
        const titleLines = doc.splitTextToSize(cleanTitle, maxTextW);
        doc.text(titleLines, W / 2, y, { align: 'center' });
        y += titleLines.length * (sizeKey === 'mobile' ? 6.5 : 9.5) + 3;

        if (cleanAuthor) {
            doc.setFont(fontFamily, 'italic');
            doc.setFontSize(sizeKey === 'mobile' ? 9.5 : 12);
            doc.setTextColor(theme.muted);
            doc.text(`${sanitize(t.pdf_by)} ${cleanAuthor}`, W / 2, y, { align: 'center' });
            y += sizeKey === 'mobile' ? 7 : 10;
        }

        // Cover image (aspect-ratio safe, WebP/PNG/JPEG supported)
        let coverFailed = false;
        const cover = await normalizeCoverForPdf(bookData.novelCover);
        if (cover) {
            try {
                const props = doc.getImageProperties(cover.dataUrl);
                let iW = sizeCfg.coverMaxW;
                let iH = (props.height * iW) / props.width;
                if (iH > sizeCfg.coverMaxH) {
                    iH = sizeCfg.coverMaxH;
                    iW = (props.width * iH) / props.height;
                }
                doc.addImage(cover.dataUrl, cover.format, (W - iW) / 2, y, iW, iH);
                y += iH + (sizeKey === 'mobile' ? 6 : 10);
            } catch (_) {
                coverFailed = true;
            }
        } else if (bookData.novelCover) {
            coverFailed = true;
        }

        if (coverFailed) {
            const boxW = Math.min(maxTextW, sizeKey === 'mobile' ? 74 : 110);
            const boxH = sizeKey === 'mobile' ? 16 : 20;
            const boxX = (W - boxW) / 2;
            doc.setDrawColor(theme.rule);
            doc.rect(boxX, y, boxW, boxH);
            doc.setFont(fontFamily, 'italic');
            doc.setFontSize(sizeKey === 'mobile' ? 7.5 : 9);
            doc.setTextColor(theme.muted);
            const warnMsg = sanitize(t.pdf_cover_failed || 'Cover image could not be embedded.');
            doc.text(doc.splitTextToSize(warnMsg, boxW - 6), W / 2, y + (boxH / 2) + 1, { align: 'center' });
            y += boxH + (sizeKey === 'mobile' ? 6 : 10);
        } else if (!cover) {
            y += 6;
        }

        // Stats line
        const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || (c.text ? c.text.split(/\s+/).length : 0)), 0);
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(sizeKey === 'mobile' ? 8.5 : 10.5);
        doc.setTextColor(theme.muted);
        doc.text(`${sanitize(t.pdf_stats)}: ${chapters.length}   |   ${sanitize(t.pdf_words)}: ${totalWords.toLocaleString()}`, W / 2, y, { align: 'center' });
        y += sizeKey === 'mobile' ? 7 : 11;

        // Synopsis (wraps cleanly across page break if needed)
        if (cleanSynopsis) {
            doc.setDrawColor(theme.rule);
            doc.line(M, y - 3, W - M, y - 3);
            doc.setFont(fontFamily, 'bold');
            doc.setFontSize(sizeKey === 'mobile' ? 9 : 11);
            doc.setTextColor(theme.title);
            doc.text(sanitize(t.pdf_synopsis), M, y + 2);
            y += sizeKey === 'mobile' ? 6.5 : 8;

            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(sizeKey === 'mobile' ? 8.5 : 10);
            doc.setTextColor(theme.text);
            const synLines = doc.splitTextToSize(cleanSynopsis, maxTextW);
            for (const line of synLines) {
                if (y > bottomLimitY) {
                    addStyledPage();
                    y = topStartY;
                    doc.setFont(fontFamily, 'normal');
                    doc.setFontSize(sizeKey === 'mobile' ? 8.5 : 10);
                    doc.setTextColor(theme.text);
                }
                doc.text(line, M, y);
                y += sizeKey === 'mobile' ? 4 : 4.8;
            }
        }

        // --- RESERVE TOC PAGES ---
        const tocEntriesPerPage = sizeKey === 'mobile' ? 22 : 34;
        const tocPageCount = Math.max(1, Math.ceil(chapters.length / tocEntriesPerPage));
        const tocStartPage = doc.getNumberOfPages() + 1;
        for (let p = 0; p < tocPageCount; p++) {
            addStyledPage();
        }

        // --- RENDER CHAPTERS ---
        const chapterLocations = []; // { title, page }
        const canOutline = doc.outline && typeof doc.outline.add === 'function';

        for (let i = 0; i < chapters.length; i++) {
            const ch = chapters[i];
            const chapTitle = sanitize(getChapterTitle(ch, i, t.chapter_default));

            // Start each chapter on a fresh page for clean book feel
            addStyledPage();
            const chapPage = doc.getNumberOfPages();
            chapterLocations.push({ title: chapTitle, page: chapPage });

            if (canOutline) {
                try { doc.outline.add(null, chapTitle, { pageNumber: chapPage }); } catch (_) {}
            }

            let pageY = topStartY + 2;

            // Chapter heading
            doc.setFont(fontFamily, 'bold');
            doc.setFontSize(fontSize + (sizeKey === 'mobile' ? 2.5 : 4));
            doc.setTextColor(theme.title);
            const headingLines = doc.splitTextToSize(chapTitle, maxTextW);
            doc.text(headingLines, M, pageY);
            pageY += headingLines.length * (lineHeight * 1.25) + 2;

            // Subtle divider
            doc.setDrawColor(theme.rule);
            doc.line(M, pageY, W - M, pageY);
            pageY += lineHeight * 1.3;

            // Paragraphs
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(fontSize);
            doc.setTextColor(theme.text);

            const paras = splitParagraphs(ch);
            for (const rawPara of paras) {
                const para = sanitize(rawPara);
                if (!para) continue;
                const wrapped = doc.splitTextToSize(para, maxTextW);
                for (const line of wrapped) {
                    if (pageY > bottomLimitY) {
                        addStyledPage();
                        pageY = topStartY;
                        doc.setFont(fontFamily, 'normal');
                        doc.setFontSize(fontSize);
                        doc.setTextColor(theme.text);
                    }
                    doc.text(line, M, pageY);
                    pageY += lineHeight;
                }
                pageY += lineHeight * 0.55; // paragraph spacing
            }

            if (onProgress && (i % 5 === 0 || i === chapters.length - 1)) {
                onProgress(Math.round(((i + 1) / chapters.length) * 90));
            }
        }

        // --- FILL CLICKABLE TABLE OF CONTENTS ---
        for (let p = 0; p < tocPageCount; p++) {
            doc.setPage(tocStartPage + p);
            let ty = topStartY;
            if (p === 0) {
                doc.setFont(fontFamily, 'bold');
                doc.setFontSize(sizeKey === 'mobile' ? 12 : 16);
                doc.setTextColor(theme.title);
                doc.text(sanitize(t.pdf_toc), M, ty);
                ty += sizeKey === 'mobile' ? 7 : 10;
            }

            const slice = chapterLocations.slice(p * tocEntriesPerPage, (p + 1) * tocEntriesPerPage);
            const tocFontSize = sizeKey === 'mobile' ? 8.2 : 10;
            const rowH = sizeKey === 'mobile' ? 5.2 : 6.6;

            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(tocFontSize);

            for (const entry of slice) {
                const label = entry.title.length > 58 ? entry.title.slice(0, 55) + '...' : entry.title;
                const pageStr = String(entry.page);
                doc.setTextColor(theme.accent);
                doc.text(label, M, ty);
                doc.setTextColor(theme.muted);
                doc.text(pageStr, W - M, ty, { align: 'right' });
                if (typeof doc.link === 'function') {
                    doc.link(M, ty - rowH + 1.5, maxTextW, rowH, { pageNumber: entry.page });
                }
                ty += rowH;
            }
        }

        // --- PAGE HEADERS & FOOTERS (skip Cover page 1) ---
        const totalPages = doc.getNumberOfPages();
        const shortHeader = cleanTitle.length > 45 ? cleanTitle.slice(0, 42) + '...' : cleanTitle;
        for (let p = 2; p <= totalPages; p++) {
            doc.setPage(p);
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(sizeKey === 'mobile' ? 7 : 8.5);
            doc.setTextColor(theme.muted);
            doc.text(shortHeader, W / 2, headerY, { align: 'center' });
            doc.text(`${p} / ${totalPages}`, W / 2, footerY, { align: 'center' });
        }

        if (onProgress) onProgress(100);
        return doc;
    }

    /**
     * Triggers a browser file download for a Blob.
     */
    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            a.remove();
            URL.revokeObjectURL(url);
        }, 1500);
    }

    return {
        PDF_THEMES,
        PAGE_FORMATS,
        buildZip,
        buildEpubBytes,
        buildTxtContent,
        generatePDF,
        downloadBlob
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NovelExporter };
}
