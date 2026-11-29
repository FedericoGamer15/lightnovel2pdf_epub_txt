[<img src="https://images.emojiterra.com/google/android-10/512px/1f1ea-1f1f8.png" width="15"> Leer en Español](CHANGELOG.md)
[<img src="https://images.emojiterra.com/google/android-10/512px/1f1fa-1f1f8.png" width="15"> Read in English](CHANGELOG.en.md)

# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

## [6.0.0] - Edição Pro (PDF Pro + EPUB 3.0 + Motor Turbo)
### Adicionado
- **Exportação nativa para EPUB 3.0** (sem dependências externas, capa embutida, `nav.xhtml` + `toc.ncx` para Kindle/Kobo/Calibre) e **TXT limpo**.
- **PDF Pro:** Tema **Sépia**, formato **Celular / 6"**, seleção de fonte (**Serif / Sans**), tamanho ajustável, **Índice clicável**, **Marcadores PDF** e numeração de páginas.
- **Motor Duplo:** Novo modo **Turbo Fetch** com pausa configurável e fallback automático para o modo **Navegador** em sites com Cloudflare/SPA.
- **Auto-Detecção Inteligente e Perfis por Domínio.**
- **Limpador DOM (`cleaner.js`):** Remove anúncios, scripts e marcas d'água; captura títulos reais dos capítulos e evita duplicatas.
- **Editor de Metadados, Gerenciador de Capítulos e HUD flutuante com Pausar/Parar.**

### Corrigido e Otimizado
- `jspdf.min.js` removido dos content scripts globais (`<all_urls>`); exportação executada diretamente no popup.
- Correção de capas PNG/WebP, seletores resilientes (evitando IDs numéricos dinâmicos), e correção de race conditions no popup.

## [5.0.0] - Release
- Modos PDF Claro/Escuro, envio de capa local e melhorias visuais.
