🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Offline-Übersetzer

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg)

**Novel Scraper Pro** ist eine Browser-Erweiterung für Chrome, Brave und Edge, um Web-Novels, Light Novels und Fanfictions zu erfassen, zu bereinigen, **100% offline zu übersetzen** und als **PDF**, **EPUB 3.0** (Kindle, Kobo, Apple Books) oder **TXT** zu exportieren — komplett lokal im Browser ohne API-Keys.

## Hauptfunktionen

- **Triple-Scraping-Engine (Turbo Index + Turbo Fetch + Browser):**
  1. **Turbo Index (Parallel — Hauptmodus):** erkennt die Kapitelliste auf der Übersichtsseite und lädt `2x–6x` Kapitel parallel mit adaptivem Anti-Cloudflare-Backoff (`500` Kapitel in ~1,5 Min.).
  2. **Turbo Fetch:** sequenzieller Hintergrund-Download ohne Tab-Reload.
  3. **Browser (Anti-Block):** automatischer Fallback für strenge Cloudflare-/SPA-Seiten.
- **100% Offline-Übersetzungsstudio:** Übersetzt ganze Romane lokal (`EN <-> DE / ES / PT / FR / IT`) ohne API-Schlüssel oder `429`-Limits, mit optionalem **Leistungs**-Regler (`1` bis `30` parallele Worker inkl. RAM-Anzeige).
- **Hybride Übersetzungs-Engine (Lokal Standard + optionale Cloud):** übersetze 100 % offline im Browser (Standard) oder wechsle zu **Cloud: Hugging Face Space**, **Cloud: Modal.com** oder **Dual-Cloud (HF + Modal parallel mit Failover)** über vorkonfigurierte Community-Endpunkte (oder deine eigene URL) ohne Browser-RAM zu belegen.
- **Glossar / Namensschutz:** Erkennt Eigennamen automatisch und unterstützt `Quelle = Ziel`-Regeln.
- **Multi-Format-Export:** PDF Pro (Hell/Dunkel/Sepia, A4/Letter/Mobil 6", klickbares Inhaltsverzeichnis), natives EPUB 3.0 und sauberes TXT.

## Installation

1. Repository herunterladen (`Code` -> `Download ZIP`) und entpacken.
2. `chrome://extensions/` (oder `brave://extensions/`) öffnen.
3. **Entwicklermodus** aktivieren und auf **Entpackte Erweiterung laden** klicken.

## Eigene Sprache hinzufügen

Möchtest du deine Muttersprache hinzufügen? Bearbeite einfach **`locales.js`** — siehe [CONTRIBUTING.md](CONTRIBUTING.md).

## Projekt unterstützen

Unterstütze die Entwicklung auf [Ko-fi](https://ko-fi.com/E7D12BJECT).

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)

## Lizenz

MIT-Lizenz.
