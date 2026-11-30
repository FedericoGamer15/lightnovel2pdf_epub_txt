🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Traduttore Offline

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg) 

**Novel Scraper Pro** è un'estensione per Chrome, Brave ed Edge per scaricare, pulire, **tradurre 100% offline** e compilare web novel, light novel e fanfiction in **PDF**, **EPUB 3.0** (Kindle, Kobo, Apple Books) e **TXT**, interamente nel browser senza server esterni né API key.

## Funzionalità Principali

- **Triplo Motore di Cattura (Turbo Indice + Turbo Fetch + Browser):**
  1. **Turbo Indice (Parallelo — Principale):** rileva l'elenco capitoli dalla pagina indice/copertina (inverte automaticamente l'ordine decrescente) e scarica `2x–6x` capitoli in parallelo con backoff adattivo anti-Cloudflare (`500` capitoli in ~1,5 min).
  2. **Turbo Fetch:** download sequenziale in background senza ricaricare la scheda.
  3. **Browser (Anti-blocco):** fallback automatico per siti SPA o con Cloudflare restrittivo.
- **Studio di Traduzione Neurale Offline:** traduce interi romanzi in locale (`EN <-> IT / ES / PT / FR / DE`) senza limiti `429` né API key, con selettore opzionale di **Potenza** (`1` a `30` worker paralleli con stima RAM).
- **Motore di Traduzione Ibrido (Locale predefinito + Cloud opzionale):** traduci 100% offline nel browser (predefinito) oppure scegli **Cloud: Hugging Face Space**, **Cloud: Modal.com** o **Dual Cloud (HF + Modal in parallelo con failover)** con endpoint comunitari preconfigurati (o il tuo URL) usando 0 MB di RAM nel browser.
- **Glossario / Protezione Nomi:** rileva automaticamente i nomi propri e supporta regole `Origine = Destinazione`.
- **Esportazione Multi-Formato:** PDF Pro (Chiaro/Scuro/Seppia, A4/Letter/Mobile 6", indice cliccabile), EPUB 3.0 nativo e TXT pulito.

## Installazione

1. Scarica questo repository (`Code` -> `Download ZIP`) ed estrailo.
2. Apri `chrome://extensions/` (o `brave://extensions/`).
3. Attiva la **Modalità sviluppatore** e clicca su **Carica estensione non pacchettizzata**.

## Aggiungi la tua lingua

Vuoi aggiungere la tua lingua madre? Modifica solo **`locales.js`** — leggi [CONTRIBUTING.md](CONTRIBUTING.md).

## Supporta il progetto

Supporta lo sviluppo su [Ko-fi](https://ko-fi.com/E7D12BJECT).

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)

## Licenza

Licenza MIT.
