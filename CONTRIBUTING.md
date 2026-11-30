# Contributing a New Language to Novel Scraper Pro

Adding your native language to **Novel Scraper Pro** takes less than 3 minutes and only requires editing **one single file** (`locales.js`) — the popup and Studio automatically detect every language defined in `TRANSLATIONS`!

## Step-by-Step Guide

1. **Fork** this repository on GitHub.
2. Open [`locales.js`](locales.js).
3. Copy the entire `en: { ... }` block and paste it at the bottom of `TRANSLATIONS` using your 2-letter ISO language code (for example `fr`, `de`, `it`, `ru`, `ja`, `ko`, `zh`):
   ```javascript
   fr: {
       lang_code: "FR",
       app_title: "Novel Scraper Pro",
       version_badge: "v7.5",
       btn_autodetect: "Auto-détecter la page",
       // ... translate the remaining strings
   }
   ```
4. Keep every key name identical (only translate the values on the right side).
5. Open a **Pull Request** titled `i18n: add <Language Name> translation`.

### Optional: Translate the README
You can also add a `README.<lang>.md` file (e.g. `README.ja.md`) and link it in the top language switcher bar of `README.md`.

Thank you for helping readers around the world enjoy web novels offline!
