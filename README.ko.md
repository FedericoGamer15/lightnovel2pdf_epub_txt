🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Offline AI Translator

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg)

**Novel Scraper Pro**는 Chrome, Brave, Edge용 무료 오픈소스 확장 프로그램으로, 웹소설과 라이트노벨을 수집·정리하고 **100% 오프라인 또는 클라우드**로 번역하여 **PDF Pro**, **EPUB 3.0**(Kindle, Kobo, Moon+ Reader, Apple Books), **TXT**로 변환합니다.

## 주요 기능

- **트리플 수집 엔진 (Turbo 목차 + Turbo Fetch + 브라우저):**
  1. **Turbo 목차 (병렬 — 기본 추천):** 표지/목차 페이지에서 전체 챕터 목록을 자동 감지(역순 목록 자동 정렬, `제1화`/`Chapter 1` 지원)하고 `2x–6x` 병렬로 다운로드합니다(Cloudflare `429` 자동 백오프 포함, 500화 약 1.5분).
  2. **Turbo Fetch:** 탭을 새로고침하지 않고 백그라운드에서 순차 다운로드.
  3. **브라우저 (차단 방지):** 엄격한 Cloudflare 또는 SPA 사이트용 자동 폴백.
- **오프라인 & 하이브리드 신경망 번역 스튜디오:**
  - **로컬 (기본, 100% 오프라인):** Bergamot C++ WASM으로 브라우저에서 직접 번역(API 키 불필요, `1`–`30 Max` 병렬 성능 선택).
  - **클라우드 (선택, 한국어·일본어·중국어 지원):** **Hugging Face Space**, **Modal.com** 또는 **듀얼 클라우드 (HF + Modal)**로 브라우저 RAM 0 MB 사용하며 `KO / JA / ZH <-> EN` 및 유럽어 번역 지원.
- **용어집 / 고유명사 보호:** 등장인물 이름을 자동 감지하고 `원문 = 번역` 규칙을 지원합니다.
- **멀티 포맷 내보내기:** PDF Pro(라이트/다크/세피아, A4/Letter/모바일 6", 클릭 가능한 목차), 네이티브 EPUB 3.0, 깔끔한 TXT.

## 설치 및 가이드

1. [Releases](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest)에서 최신 `novel-scraper-pro-v*.zip` 파일을 받아 압축을 해제합니다.
2. `chrome://extensions`(또는 `brave://extensions` / `edge://extensions`)에서 **개발자 모드**를 켜고 **압축해제된 확장 프로그램을 로드합니다**로 폴더를 선택합니다.
3. 전체 단계별 가이드는 [한국어 Wiki](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/wiki/Home-KO)를 참고하세요.

## 프로젝트 후원

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)
