# Personal website

A plain HTML/CSS/JS site with no build step and no frameworks.
The only outside code is on the home page: d3-geo and topojson-client, plus world-atlas country shapes, all loaded from jsDelivr for the flight-log globe.

| Page | File |
| --- | --- |
| Home (astronaut intro, world clocks, flight-log globe, rocket-to-the-Moon lab log, departures board) | `index.html` |
| Research | `research.html` |
| Publications (with type filters) | `publications.html` |
| News | `news.html` |
| Contact | `contact.html` |
| Side quests (competitions outside the lab; photos go in `quests/`) | `side-quests.html` |

- `style.css` holds the colors, fonts and layout. Change the variables at the top to restyle the site. The look is "mission control": Vanderbilt gold (`--accent-1`) as the only accent, Unbounded for headings, IBM Plex Sans for text and IBM Plex Mono for labels, cut-corner HUD panels, and faint scanlines.
- `script.js` runs the animations (starfield, astronaut visor, orbits, flight-log globe, rocket flight, scroll fades, headings that decode letter by letter, the typed tagline ending, the split-flap departures board and the Nashville/Tehran/Ahvaz clocks), the light/dark toggle, the mobile menu, the publication filters and the copy-email button.
- `favicon.svg` is the browser-tab icon.
- `og.png` is the 1200×630 gold preview image (made by rendering an HTML card in headless Chrome; bump `og.png?v=` in each page's `<head>` after replacing it) shown when the site is shared on LinkedIn, Slack or email. Each page's `<head>` also has its description and preview tags, and `index.html` has schema.org data that helps Google show your name, photo and profiles.
- `sitemap.xml` and `robots.txt` help search engines find every page. Update `lastmod` in `sitemap.xml` when you change content.
- `plane.png` is the paper-plane sketch, cut out with a transparent background, that flies Ahvaz → Tehran → Nashville in the flight log. The cities, dates and scroll timing are in `script.js` under "Flight log" (`CITIES`, `LEGS`, `ZOOM`); the side-panel text is in `index.html`.
- `cv.pdf` is the CV behind every "CV" button. It is a copy of `CV_ML/Sajad_CV_2026-12-08.pdf` (2-page, December 2026) with the phone number removed.

The menu and footer are repeated at the top and bottom of every page. If you add or rename a page, update them in all six files.

## Editing

The text comes from the December 2026 CV, with extra detail the 2-page CV leaves out. To update it, edit the page directly.
If you mark something as unfinished with `class="todo"`, it shows a dotted amber underline.

- **Photo (the astronaut's face):** `photo.jpg` is a 640×640 headshot (December 2026) with the room background removed, using macOS's on-device person segmentation. It sits on a starry navy backdrop with a soft blue rim light. To change it, replace `photo.jpg` with another square headshot, then bump the `photo.jpg?v=` number in `index.html`. Keep the eyes a little above the middle, because the raised visor covers the top of the window. The face appears when visitors scroll and the gold visor lifts.
- **Co-first authorship:** on equal-contribution entries your name is listed first, with `*` and an "equal contribution" note.
- **CV:** replace `cv.pdf` with the new version. Remove your phone number first, since the file is public.
- **Email:** `Sajad.Ahmadinabi@vanderbilt.edu` appears in `index.html` and `contact.html`.
- **Links:** Google Scholar and GitHub are linked on the home and contact pages. Add LinkedIn or ORCID there if you want them.
- **Rocket lab log:** edit the six `<li>` items in the mission log in `index.html` (one per lab; the last, Touchdown, is the open next position). Each `data-at` value (0 to 0.985) sets how far along the flight that lab lights up.
- **Tagline endings:** edit the `data-words` list (separated by `|`) on the `.rotator` span in `index.html`.
- **Departures board:** the four rows at the bottom of `index.html` (planet, destination, "on board" text, status).
- **Publications:** copy an `<li class="pub">` block per paper and set `data-type` to `journal`, `conference`, `inprep` or `poster` (several allowed, separated by spaces, e.g. `inprep poster`). Add a one-line `<p class="pub-desc">` summary if useful.

## Preview

Open `index.html` in any browser.

## Publishing

This folder is the GitHub repository `sajadahmadi14/sajadahmadi14.github.io`.
GitHub Pages serves the `main` branch, so any change you push goes live at
https://sajadahmadi14.github.io within a minute or two.

When you change `style.css` or `script.js`, bump the `?v=36` number on the `<link>` and `<script>` tags in every page
(for example to `?v=36`). Otherwise browsers may keep showing the old files for up to 10 minutes.
