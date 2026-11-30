🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Offline AI Translator

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg)

**Novel Scraper Pro** は Chrome・Brave・Edge 向けの無料オープンソース拡張機能です。Web小説やライトノベルを取得・整形し、**100%オフラインまたはクラウド**で翻訳して **PDF Pro**、**EPUB 3.0**（Kindle / Kobo / Apple Books / Moon+ Reader）、**TXT** に出力できます。

## 主な機能

- **トリプル取得エンジン（Turbo 目次 + Turbo Fetch + ブラウザ）:**
  1. **Turbo 目次（並列・推奨）:** 目次ページから全話リンクを自動検出（降順リストの自動反転・`第1話`/`Chapter 1`対応）し、`2x–6x` 並列ダウンロード（Cloudflare `429` 自動バックオフ付き・500話約1.5分）。
  2. **Turbo Fetch:** タブを再読み込みせずにバックグラウンドで順次取得。
  3. **ブラウザ（ブロック対策）:** 厳格な Cloudflare や SPA サイト向けの自動フォールバック。
- **オフライン＆ハイブリッド翻訳スタジオ:**
  - **ローカル（既定・100%オフライン）:** Bergamot C++ WASM により API キー不要でブラウザ内翻訳（`1`–`30 Max` 並列パワー選択）。
  - **クラウド（任意・日本語・韓国語・中国語対応）:** **Hugging Face Space**、**Modal.com**、または **デュアルクラウド（HF + Modal）** によりブラウザ RAM 0 MB で `JA / KO / ZH <-> EN` 等を高速翻訳。
- **用語集 / 固有名詞保護:** キャラクター名を自動検出し `原文 = 訳文` ルールで表記を統一。
- **マルチ形式出力:** PDF Pro（ライト/ダーク/セピア、A4/Letter/モバイル6"、クリック可能な目次）、ネイティブ EPUB 3.0、クリーン TXT。

## インストールとガイド

1. [Releases](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) から最新の `novel-scraper-pro-v*.zip` をダウンロードして解凍します。
2. `chrome://extensions`（または `brave://extensions` / `edge://extensions`）で **デベロッパーモード** を有効にし、**パッケージ化されていない拡張機能を読み込む** から解凍フォルダを選択します。
3. 詳しい手順は [日本語 Wiki](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/wiki/Home-JA) をご覧ください。

## サポート

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)
