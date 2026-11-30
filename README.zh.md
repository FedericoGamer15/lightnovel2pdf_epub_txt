🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Offline AI Translator

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg)

**Novel Scraper Pro** 是一款适用于 Chrome、Brave 和 Edge 的免费开源扩展程序，可抓取并整理网络小说/轻小说，支持 **100% 离线或云端神经网络翻译**，并直接导出为 **PDF Pro**、**EPUB 3.0**（Kindle、Kobo、Apple Books、Moon+ Reader）和 **TXT**。

## 核心特性

- **三重抓取引擎（Turbo 目录 + Turbo Fetch + 浏览器）:**
  1. **Turbo 目录（并行 — 推荐主模式）:** 在小说主页/目录页自动识别完整章节列表（自动反转倒序目录，支持 `第1章`/`Chapter 1`），以 `2x–6x` 并行下载并内置 Cloudflare `429` 自适应退避（500 章约 1.5 分钟）。
  2. **Turbo Fetch:** 后台顺序抓取，无需刷新标签页。
  3. **浏览器（防拦截）:** 针对严格 Cloudflare 或 SPA 动态站点的自动回退模式。
- **离线与混合神经网络翻译工作室:**
  - **本地（默认，100% 离线）:** 基于 Bergamot C++ WASM 本地翻译，无需 API Key，支持 `1`–`30 Max` 并发强度。
  - **云端（可选，支持中/日/韩）:** 支持 **Hugging Face Space**、**Modal.com** 与 **双云端（HF + Modal 并行容灾）**，零浏览器内存占用，支持 `ZH / JA / KO <-> EN` 等多语言。
- **术语表 / 人名保护:** 自动识别角色名称并支持 `原文 = 译文` 替换规则。
- **多格式导出:** PDF Pro（浅色/深色/护眼棕，A4/信纸/手机 6"，可点击目录）、原生 EPUB 3.0 与纯净 TXT。

## 安装与使用

1. 前往 [Releases](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) 下载最新的 `novel-scraper-pro-v*.zip` 并解压。
2. 打开 `chrome://extensions`（或 `brave://extensions` / `edge://extensions`），开启 **开发者模式**，点击 **加载已解压的扩展程序** 并选择解压后的文件夹。
3. 完整图文教程请查看 [中文 Wiki](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/wiki/Home-ZH)。

## 支持项目

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)
