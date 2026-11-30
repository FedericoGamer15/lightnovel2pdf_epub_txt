🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Traducteur Hors-Ligne

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg) 

**Novel Scraper Pro** est une extension Chrome, Brave et Edge permettant d'extraire, nettoyer, **traduire 100% hors-ligne** et compiler des web novels, light novels et fanfictions en **PDF**, **EPUB 3.0** (Kindle, Kobo, Apple Books) et **TXT**, entièrement dans votre navigateur sans serveur externe ni clé API.

## Fonctionnalités

- **Triple Moteur de Capture (Turbo Index + Turbo Fetch + Navigateur) :**
  1. **Turbo Index (Parallèle — Principal) :** détecte la liste des chapitres depuis la page sommaire et télécharge `2x–6x` chapitres en parallèle avec backoff adaptatif anti-Cloudflare (`500` chapitres en ~1,5 min).
  2. **Turbo Fetch :** téléchargement séquentiel en arrière-plan sans recharger l’onglet.
  3. **Navigateur (Anti-blocage) :** repli automatique sur les sites SPA ou Cloudflare stricts.
- **Studio de Traduction Neuronale Hors-Ligne :** traduit vos romans localement (`EN <-> FR / ES / PT / DE / IT`) sans limite `429` ni clé API, avec un sélecteur optionnel de **Puissance** (`1` à `30` workers parallèles avec estimation RAM).
- **Moteur de traduction hybride (Local par défaut + Cloud optionnel) :** traduisez 100 % hors ligne dans votre navigateur (par défaut) ou passez sur **Cloud : Hugging Face Space**, **Cloud : Modal.com** ou **Double Cloud (HF + Modal en parallèle avec bascule automatique)** via des serveurs communautaires préconfigurés (ou votre propre URL) sans consommer de RAM locale.
- **Glossaire / Protection des Noms :** détecte automatiquement les noms propres et prend en charge les règles `Source = Cible`.
- **Export Multi-Format :** PDF Pro (Clair/Sombre/Sépia, A4/Lettre/Mobile 6", sommaire cliquable), EPUB 3.0 natif et TXT propre.

## Installation

1. Téléchargez ce dépôt (`Code` -> `Download ZIP`) et décompressez-le.
2. Ouvrez `chrome://extensions/` (ou `brave://extensions/`).
3. Activez le **Mode développeur** et cliquez sur **Charger l'extension non empaquetée**.

## Ajouter votre langue

Vous souhaitez ajouter votre langue maternelle ? Modifiez uniquement **`locales.js`** — consultez [CONTRIBUTING.md](CONTRIBUTING.md).

## Soutenir le projet

Soutenez le développement sur [Ko-fi](https://ko-fi.com/E7D12BJECT).

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)

## Licence

Licence MIT.
