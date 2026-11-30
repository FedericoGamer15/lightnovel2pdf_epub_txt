🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Tradutor Offline

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg) 

**Novel Scraper Pro** é uma extensão para Chrome, Brave e Edge que captura, limpa, **traduz 100% offline** e compila web novels, light novels e fanfics em **PDF**, **EPUB 3.0** (Kindle, Kobo, Moon+ Reader, Apple Books) e **TXT**, tudo localmente no navegador sem servidores externos ou API keys.

## Recursos Principais

- **Motor Triplo de Captura (Turbo Índice + Turbo Fetch + Navegador):**
  1. **Turbo Índice (Paralelo — Principal):** detecta a lista de capítulos na capa/índice (inverte ordem decrescente automaticamente) e baixa `2x–6x` capítulos em paralelo com backoff adaptativo anti-Cloudflare (`500` caps em ~1,5 min).
  2. **Turbo Fetch:** download sequencial em segundo plano sem recarregar a aba.
  3. **Navegador (Anti-bloqueio):** fallback automático para sites SPA ou com Cloudflare rígido.
- **Estúdio de Tradução Neural 100% Offline:** traduz novels inteiras no seu navegador (`EN <-> ES / PT / FR / DE / IT`) sem chaves de API nem limites `429`, com seletor opcional de **Potência** (`1` a `30` instâncias em paralelo com estimativa de RAM).
- **Motor de Tradução Híbrido (Local padrão + Nuvem opcional):** traduza 100% offline no navegador (padrão) ou escolha **Nuvem: Hugging Face Space**, **Nuvem: Modal.com** ou **Nuvem Dupla (HF + Modal em paralelo com failover)** com servidores comunitários pré-configurados (ou sua própria URL) sem gastar RAM do navegador.
- **Glossário / Proteção de Nomes:** detecta nomes próprios automaticamente e aceita regras `Origem = Destino`.
- **Exportação Multi-Formato:** PDF Pro (Claro/Escuro/Sépia, A4/Carta/Celular 6", índice clicável), EPUB 3.0 nativo e TXT limpo.

## Instalação

1. Baixe este repositório (`Code` -> `Download ZIP`) e extraia.
2. Abra `chrome://extensions/` (ou `brave://extensions/`).
3. Ative o **Modo do desenvolvedor** e clique em **Carregar sem compactação**.

## Contribuir com seu idioma

Quer adicionar seu idioma nativo? Basta editar **`locales.js`** — veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Apoiar o projeto

Se esta extensão foi útil para você, apoie o projeto no [Ko-fi](https://ko-fi.com/E7D12BJECT).

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)

## Licença

Licença MIT.
