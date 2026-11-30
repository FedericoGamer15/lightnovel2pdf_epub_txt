🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Offline AI Translator

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg) 

**Novel Scraper Pro** is a Chrome, Brave, and Edge extension that scrapes, cleans, **translates 100% offline**, and compiles web novels, light novels, and fanfiction into **PDF**, **EPUB 3.0** (Kindle, Kobo, Moon+ Reader, Apple Books), and **TXT** — completely locally in your browser with zero external servers or API keys.

## Key Features

- **Triple Scraping Engine (Turbo Index + Turbo Fetch + Browser Nav):**
  1. **Turbo Index (Parallel — Primary):** auto-detects the chapter list from the novel cover/TOC page and downloads `2x–6x` chapters in parallel with adaptive anti-Cloudflare backoff (`500` chapters in ~1.5 min).
  2. **Turbo Fetch:** sequential background download without reloading the tab.
  3. **Browser Nav (Anti-block):** automatic fallback for strict Cloudflare/SPA websites.
- **100% Offline Neural Translation Studio:** Translates entire novels locally (`EN <-> ES / PT / FR / DE / IT`) with zero API keys, zero `429` limits, chapter range selection, pause/resume, live elapsed timer, and an optional **Power** selector (`1` to `30` parallel local workers with estimated RAM usage to speed up long novels).
- **Hybrid Translation Engine (Local default + Optional Cloud):** translate 100% offline in your browser (default) or switch to **Cloud: Hugging Face Space**, **Cloud: Modal.com**, or **Dual Cloud (HF + Modal in parallel with automatic failover)** using preconfigured community endpoints (or your own URL) with 0 MB browser RAM.
- **Glossary / Name Shield:** Auto-detects character names (`Peter`, `May`, `Ancient One`, etc.) and supports `Source = Target` rules for consistent translations.
- **Multi-Format Export:**
  - **PDF Pro:** Light, Dark, and Sepia themes; A4, Letter, and 6" Mobile formats; clickable Table of Contents, PDF bookmarks, and cover art.
  - **Native EPUB 3.0** compatible with Kindle, Kobo, Apple Books, and Calibre.
  - **Clean TXT** ready for TTS / audiobook readers.
- **Smart Auto-Detect + Visual Wizard + Site Profiles:** One-click detection that remembers each website automatically.

## Installation

1. Download this repository (`Code` -> `Download ZIP`) and extract it.
2. Open `chrome://extensions/` (or `brave://extensions/`).
3. Enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

## Add Your Native Language

Want to translate the UI into your language? You only need to add one block to **`locales.js`** — the extension auto-detects new languages automatically. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Support the Project

If this extension helps you enjoy your favorite web novels offline, consider supporting development on [Ko-fi](https://ko-fi.com/E7D12BJECT).

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)

## License

MIT License.
