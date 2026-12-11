# Al Hakim — notes for Claude

- Static site, no build step. Deployed by GitHub Pages from `main` branch root: https://muhammab6767-oss.github.io/al-hakim/ (repo muhammab6767-oss/al-hakim). Deploy = commit + `git push`; Pages rebuilds in ~1–2 min.
- The user is non-technical and writes in Russian; answer in Russian. Site UI is RU/UZ (`T` dictionary in index.html; data-i18n attributes).
- Data (products, prices, photos, stock, orders) lives in Supabase project `gentrdzszsbymaljraqv` and is edited by the director in `admin.html` — not in code. `supabase-setup.sql` is the schema/RLS reference (already applied).
- Pricing: USD per piece, sold only by whole bags (`pack` pieces per bag); stock and order quantities are counted in bags. Sizes 48–56. Green design (`--blue` CSS var actually holds green).
- `config.js` holds the public anon key only. Never put service_role keys or passwords in the repo.
- Local preview: `node <serve.js> . 8765` style static server; with empty config.js keys, common.js runs a localStorage demo mode.
