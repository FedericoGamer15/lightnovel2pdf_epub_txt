[<img src="https://images.emojiterra.com/google/android-10/512px/1f1fa-1f1f8.png" width="15"> Read in English](CHANGELOG.en.md)
[<img src="https://flagmatch.com/assets/flags/emojis/google/br-9a073877.png" width="15"> Leia em português](CHANGELOG.pt.md)

# Changelog

Todos los cambios notables de este proyecto serán documentados en este archivo.

## [7.2.3] - Estudio Offline Bergamot WASM + Escudo de Nombres
### Añadido
- **Traductor Neuronal Local 100% Offline (`studio.html` / `studio.js`):** motor **Bergamot C++ WASM** (Firefox Translations) multi-worker en pestaña dedicada — ~10x–20x más rápido que ONNX, cero API keys y cero errores `429`.
- **Glosario / Escudo de Nombres con auto-detección:** escanea la primera mitad de los capítulos para proteger nombres propios (`Peter`, `May`, `Ancient One`, etc.) mediante placeholders sensibles a mayúsculas, más términos base de novelas web (`Male Lead` / `Female Lead`).
- **Métricas en vivo:** cronómetro de **Tiempo transcurrido**, **ETA restante**, selector de rango de capítulos y vista previa en vivo.
- **Portadas y nombres de archivo:** modal de confirmación de portada, miniatura en el popup y nombres de exportación con rango (`Título - Autor - 1-50 cap [ES].pdf`).

## [6.0.0] - Edición Pro (PDF Pro + EPUB 3.0 + Motor Turbo)
### Añadido
- **Exportación nativa a EPUB 3.0** (sin dependencias externas, con portada, `nav.xhtml` y `toc.ncx` para Kindle/Kobo/Apple Books/Calibre) y **TXT limpio**.
- **PDF Pro:** Tema **Sepia**, formato **Móvil / E-Reader 6"** (además de A4 y Carta), selector de fuente (**Serif / Sans**), tamaño de letra ajustable, **Índice clicable**, **Marcadores PDF (Outline)**, encabezados y numeración de páginas.
- **Motor Dual de Scrapeo:** Nuevo modo **Turbo Fetch** (`fetch + DOMParser` sin recargar la página) con pausa configurable y cambio automático a modo **Navegador** si un sitio bloquea o requiere JavaScript/SPA.
- **Auto-Detección Inteligente y Perfiles por Dominio:** Detecta selectores y metadatos con un clic y guarda la configuración por sitio web.
- **Limpiador DOM (`cleaner.js`):** Elimina anuncios, scripts, botones de compartir y marcas de agua; captura el título real de cada capítulo y evita duplicados por URL y hash de contenido.
- **Editor de Metadatos y Gestor de Capítulos:** Edita título, autor y sinopsis o elimina capítulos individuales antes de exportar.
- **HUD Flotante interactivo:** Barra de progreso en pantalla con botones de **Pausar/Seguir** y **Parar**.

### Corregido y Optimizado
- **Rendimiento:** `jspdf.min.js` ya no se inyecta en todas las pestañas del navegador; la exportación corre directamente en el popup.
- **Portadas PNG/WebP:** Conversión automática vía canvas para evitar fallos silenciosos en `jsPDF.addImage` y ajuste proporcional para evitar desbordes en la página 1.
- **Selectores resilientes:** `generateSelector` ignora IDs numéricos dinámicos (`#post-12345`) y no elimina clases legítimas como `.novel-content`.
- **Popup:** Corregida la condición de carrera en `window.close()` al abrir el asistente, la clase `.hidden` sobrescrita por estilos inline, y el manejo de `chrome.runtime.lastError`.

## [5.0.0] - Versión Final? (Release)
### Añadido
- **Modos PDF:** Exportación en "Light Mode" y "Dark Mode".
- **Subida Local:** Opción para subir imagen de portada desde el PC.
- **UI:** Mejoras visuales en el asistente.

## [4.5.0] - Navegación Fluida
- **Modo Navegación** y persistencia del asistente entre páginas.

## [4.0.0] - Metadata y Estimaciones
- Captura de portada, sinopsis y cálculo de tiempo restante.

## [3.0.0] - Internacionalización (i18n)
- Soporte Multi-idioma (Español, Inglés, Portugués).

## [2.0.0] - Optimización de Rendimiento
- Reemplazo de `setTimeout` fijos por detección dinámica y Asistente Visual.

## [1.0.0] - Prototipo Inicial
- Selección básica de elementos y generación inicial de PDF con `jsPDF`.
