# ইস্যু (IssueMag)

Redesign of the IssueMag e-magazine site. Every push to `main` publishes it to GitHub Pages.

Live: https://muhammad0saeed.github.io/issuemag/ · All files: https://github.com/muhammad0saeed/issuemag/archive/refs/heads/main.zip

- `site/`: the website (serve this folder as the web root, e.g. `python -m http.server 5198 --directory site`)
- `site/assets/ads.json`: ads · `site/assets/articles/extras.json`: key points and sources for articles
- `site/assets/infographics.json`: infographics · `site/assets/blog.json`: editor's picks on the blog page
- `_tools/render-ads.mjs`: redraws the demo ads
- `_tools/make-pages.py`: book pages for a new issue, from its EPUB
- `_tools/build-pages.cjs`: GitHub Pages version (sub-folder paths)

PDFs are served from issuemag.bd. Reading counts and notifications need the main server and do not work on GitHub Pages.
