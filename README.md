# The Full Circle: Instagram audit 2026

Static website. Open `index.html` in a browser, or publish the folder with GitHub Pages.

## Publish on GitHub Pages
1. Create a new repository on GitHub (for example `tfc-instagram-audit`).
2. Upload every file in this folder to the repository root (Add file > Upload files), then commit.
3. Go to Settings > Pages, set Source to "Deploy from a branch", pick `main` and `/ (root)`, and save.
4. The site goes live at `https://<your-username>.github.io/tfc-instagram-audit/` within a minute or two.

## Files
- `index.html`: the page
- `data.js`: the Instagram Insights data (1 Jan to 10 Dec 2026)
- `calcs.js`, `charts.js`, `runtime.js`: calculations and charts
- `d3.min.js`: chart library

The page has a `noindex` tag, so search engines won't list it, but anyone with the link can open it.
