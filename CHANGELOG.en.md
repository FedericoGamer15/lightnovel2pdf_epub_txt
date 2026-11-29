[<img src="https://images.emojiterra.com/google/android-10/512px/1f1ea-1f1f8.png" width="15"> Leer en Español](CHANGELOG.md)
[<img src="https://flagmatch.com/assets/flags/emojis/google/br-9a073877.png" width="15"> Leia em português](CHANGELOG.pt.md)

# Changelog

All notable changes to this project will be documented in this file.

## [6.0.0] - Pro Edition (PDF Pro + EPUB 3.0 + Turbo Engine)
### Added
- **Native EPUB 3.0 export** (zero external dependencies, embedded cover, `nav.xhtml` + `toc.ncx` for Kindle/Kobo/Apple Books/Calibre) and **clean TXT export**.
- **PDF Pro:** **Sepia** theme, **Mobile / 6" E-Reader** page format (plus A4 & Letter), **Serif / Sans** font selector, adjustable font size, **clickable Table of Contents**, **PDF Outline Bookmarks**, headers, and page numbers.
- **Dual Scraping Engine:** New **Turbo Fetch** mode (`fetch + DOMParser`, no tab reloads) with configurable delay and automatic fallback to **Browser Nav** mode for Cloudflare/SPA sites.
- **Smart Auto-Detect & Site Profiles:** One-click page detection and automatic per-domain selector memory.
- **Smart DOM Cleaner (`cleaner.js`):** Strips ads, scripts, share buttons, and watermarks; captures real chapter titles and deduplicates by URL + content hash.
- **Metadata Editor & Chapter Manager:** Edit title, author, synopsis, or delete individual chapters before exporting.
- **Interactive Floating HUD:** On-page progress bar with **Pause/Resume** and **Stop** buttons.

### Fixed & Optimized
- **Performance:** Removed `jspdf.min.js` from global `<all_urls>` content scripts; export now runs cleanly inside the popup.
- **Cover images (PNG/WebP):** Automatic format detection/conversion and aspect-ratio capping to prevent silent failures or Page 1 overflow.
- **Resilient CSS Selectors:** Avoids dynamic numeric IDs (`#post-12345`) and no longer strips legitimate classes like `.novel-content`.
- **Popup stability:** Fixed `window.close()` race condition when launching the wizard, inline `display:flex` overriding `.hidden`, and unhandled `chrome.runtime.lastError`.

## [5.0.0] - Release
- Light/Dark PDF themes, local cover upload, and UI polish.
