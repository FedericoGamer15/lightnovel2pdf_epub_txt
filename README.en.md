[<img src="https://images.emojiterra.com/google/android-10/512px/1f1ea-1f1f8.png" width="15"> Leer en Español](README.md)
[<img src="https://flagmatch.com/assets/flags/emojis/google/br-9a073877.png" width="15"> Leia em português](README.pt.md)

# 📖 Novel Scraper Pro — PDF & EPUB Extension

![Version](https://img.shields.io/badge/version-6.0.0-blue.svg) ![Manifest](https://img.shields.io/badge/manifest-v3-green.svg) ![License](https://img.shields.io/badge/license-MIT-orange.svg)

**Novel Scraper Pro** is a Chrome, Brave, and Edge extension built to capture, clean, and compile web novels, light novels, and fanfiction into polished **PDF**, **EPUB 3.0** (Kindle, Kobo, Moon+ Reader, Apple Books), and **TXT** ebooks — 100% locally in your browser with zero external servers.

## 🎥 Video Demo

<div align="center">
  <a href="https://www.youtube.com/watch?v=LZlrEX-9wpg">
    <img src="https://img.youtube.com/vi/LZlrEX-9wpg/maxresdefault.jpg" alt="Watch Novel Scraper Video Guide" width="100%">
  </a>
</div>

> *If the video doesn't load, [click here to watch it](https://www.youtube.com/watch?v=LZlrEX-9wpg).*

---

## 🚀 What's New in v6.0

*   **⚡ Dual Engine (Turbo Fetch + Browser Nav):** Scrapes chapters **5x–10x faster** in the background via `fetch + DOMParser` without reloading tabs, automatically falling back to Browser Nav mode on Cloudflare or JS-rendered SPA sites.
*   **🧠 Smart Auto-Detect & Site Profiles:** One-click detection for title, cover, synopsis, chapter title, chapter text, and Next button, with per-domain profile persistence.
*   **📚 Multi-Format Export Studio (PDF Pro + EPUB 3.0 + TXT):**
    *   **Native EPUB 3.0** (zero external dependencies, cover image, `nav.xhtml` + `toc.ncx` for Kindle/Kobo/Calibre).
    *   **PDF Pro** with 3 reading themes (**Light**, **Dark**, **Sepia**), 3 page sizes (**A4**, **Letter**, and **Mobile / 6" E-Reader**), **Serif / Sans** font toggle, custom font size, **clickable Table of Contents**, **PDF Bookmarks**, and page numbers.
    *   **Clean TXT** ready for TTS / audiobook apps.
*   **🧹 Smart DOM Cleaner & Deduplication:** Strips ads, scripts, share widgets, and site watermarks automatically, and deduplicates chapters by URL and content hash.
*   **🧙‍♂️ Upgraded Visual Wizard (6 steps):** Skippable optional steps, Navigate/Pause mode, local cover upload, and live selector preview.
*   **🎛️ Metadata Editor & Chapter Manager:** Edit book title, author, and synopsis or delete unwanted chapters before exporting.
*   **🪶 Zero Browsing Bloat:** `jsPDF` is no longer injected into everyday tabs — export runs directly in the extension popup.
*   **🌍 Multi-Language:** Full Spanish, English, and Portuguese UI.

---

## 🛠️ Installation

1. Download this repository (`Code` → `Download ZIP`) and extract it.
2. Go to `chrome://extensions/` (or `brave://extensions/`).
3. Enable **"Developer mode"** (top right).
4. Click **"Load unpacked"** and select the extracted folder.

## 📖 Quick Start

1. **Setup:** Open Chapter 1 (or the novel's cover page), open the extension, and click **Auto-Detect Page** (or launch the **Visual Wizard** for manual selection).
2. **Download:** Pick **Turbo Fetch** or **Browser Nav**, set an optional chapter limit, and click **Start Download**. Pause or stop anytime from the on-page floating HUD.
3. **Export:** Review metadata/chapters, choose **PDF**, **EPUB**, or **TXT**, pick your theme & page size, and download.

## 📄 License

This project is licensed under the MIT License.
