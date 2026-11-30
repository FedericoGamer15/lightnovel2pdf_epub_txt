🇪🇸 [Español](README.md) · 🇺🇸 [English](README.en.md) · 🇧🇷 [Português](README.pt.md) · 🇫🇷 [Français](README.fr.md) · 🇩🇪 [Deutsch](README.de.md) · 🇮🇹 [Italiano](README.it.md) · 🇰🇷 [한국어](README.ko.md) · 🇯🇵 [日本語](README.ja.md) · 🇨🇳 [中文](README.zh.md)

# Novel Scraper Pro — PDF, EPUB & Offline AI Translator

[![Version](https://img.shields.io/github/v/release/FedericoGamer15/lightnovel2pdf_epub_txt?label=version&color=e63b2e)](https://github.com/FedericoGamer15/lightnovel2pdf_epub_txt/releases/latest) ![Manifest](https://img.shields.io/badge/manifest-v3-141413.svg) ![License](https://img.shields.io/badge/license-MIT-52524e.svg) 

**Novel Scraper Pro** es una extensión para Chrome, Brave y Edge que captura, limpia, **traduce 100% offline** y compila novelas web, novelas ligeras y fanfics en **PDF**, **EPUB 3.0** (Kindle, Kobo, Moon+ Reader, Apple Books) y **TXT**, todo localmente en tu navegador sin servidores externos ni API keys.

## Características Principales

- **Triple Motor de Captura (Turbo Índice + Turbo Fetch + Navegador):**
  1. **Turbo Índice (Paralelo — Principal):** detecta la lista de capítulos desde la portada/índice y descarga `2x–6x` capítulos en paralelo con frenado adaptativo anti-Cloudflare (`500` caps en ~1.5 min).
  2. **Turbo Fetch:** descarga secuencial en segundo plano sin recargar la pestaña.
  3. **Navegador (Anti-bloqueo):** fallback automático para sitios SPA o con protección Cloudflare estricta.
- **Traductor Neuronal 100% Offline (Estudio):** traduce novelas completas en tu navegador (`EN <-> ES / PT / FR / DE / IT`) sin API keys ni límites `429`, con rango de capítulos, pausa, cronómetro en vivo y selector opcional de **Potencia** (`1` a `30` hilos en paralelo con consumo estimado de RAM para acelerar novelas largas).
- **Motor de Traducción Híbrido (Local por defecto + Nube opcional):** traduce 100% offline en tu navegador (predeterminado) o elige **Nube: Hugging Face Space**, **Nube: Modal.com** o **Nube Dual (HF + Modal en paralelo con failover)** con servidores comunitarios preconfigurados (o pega tu propia URL) para traducir sin usar RAM de tu PC.
- **Glosario / Escudo de Nombres:** auto-detecta nombres propios (`Peter`, `May`, `Ancient One`, etc.) y permite reglas `Origen = Destino` para mantener coherencia total al traducir.
- **Exportación Multi-Formato:**
  - **PDF Pro:** temas Claro, Oscuro y Sepia; tamaños A4, Carta y Móvil 6"; índice clicable, marcadores y portada.
  - **EPUB 3.0 nativo** compatible con Kindle, Kobo, Apple Books y Calibre.
  - **TXT limpio** ideal para lectura en voz alta (TTS).
- **Auto-Detección + Asistente Visual + Perfiles por Sitio:** detecta selectores con un clic y recuerda cada web automáticamente.

## Instalación

1. Descarga este repositorio (`Code` -> `Download ZIP`) y descomprímelo.
2. Abre `chrome://extensions/` (o `brave://extensions/`).
3. Activa el **Modo de desarrollador** y haz clic en **Cargar descomprimida** seleccionando la carpeta.

## Contribuir con tu idioma

¿Quieres agregar tu idioma nativo a la interfaz? Solo tienes que editar **`locales.js`** (la extensión detecta el idioma automáticamente). Lee la guía rápida en [CONTRIBUTING.md](CONTRIBUTING.md).

## Apoyar el proyecto

Si esta herramienta te ahorra horas leyendo tus novelas favoritas, puedes invitar un café en [Ko-fi](https://ko-fi.com/E7D12BJECT).

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E7D12BJECT)

## Licencia

Licencia MIT.
