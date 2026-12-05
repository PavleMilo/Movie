# Movie — a private film & TV library

A tiny, personal movie and series library powered by TMDB. It is a static site:
plain HTML, CSS and JavaScript, with everything saved in your browser through
`localStorage`. No accounts, no database, no server-side code.

## Collections

One library, three independent flags per title:

- **Movies** (`#/`) — the films and series you like.
- **Watchlist** (`#/watchlist`) — titles you want to watch later.
- **Favorites** (`#/favorites`) — the ones you love most.

A title can be in all three at once. Removing it from the last collection removes
it from your library.

## Features

- Search movies **and** TV series through the TMDB API.
- **Add a title manually** — type in a film or series directly on the Add page,
  with an optional poster URL, year, rating, genres and overview. Nothing needs
  to be looked up on the TMDB website first.
- Add from anywhere: Search TMDB, add your own entry, or browse **My library** on
  the Add page.
- Like / Watch / Fav toggles on every card and in the detail view.
- Filter each collection by type, genre and minimum rating.
- Sort by recently added, title, rating or release year.
- **Content language picker** with 12 languages. Switching language re-fetches
  every saved TMDB title, overview, poster and genre label in the chosen language.
  Manually added titles keep the text you typed.
- Dark and light themes, saved between visits.
- Glass surfaces, poster tilt, cursor spotlight, light sweeps, staggered
  entrances and reduced-motion support.
- Your TMDB credential is stored only in your browser and is **never committed**.

## Add a title yourself

Open **Add → Add manually**. Fill in at least a title, choose **Movie** or
**Series**, then pick where it belongs: Watchlist, Movies I like or Favorites.
Year, rating, genres, poster URL and overview are optional. The entry is saved in
the same library as TMDB titles and can be moved or removed with the usual
Like / Watch / Fav buttons.

This is useful for unreleased films, festival screenings, personal notes or
anything TMDB does not list. A poster URL must start with `http://` or
`https://`; if you leave it empty, the site shows a clean fallback poster.

## One-time setup

1. Create a free account at <https://www.themoviedb.org/signup>.
2. Go to **Settings → API** and copy either:
   - the **API Key (v3)**, a 32-character key, or
   - the **API Read Access Token (v4)**, which starts with `eyJ`.
3. Open the site and paste it on the setup screen.

Both credential types work. The key is saved in your browser, so you only do this
once per browser. You can replace it later with **Change API key** in the footer.

## Run it on your computer

**Recommended:** double-click `start.cmd`. It starts a small local server and
opens <http://localhost:8000>.

You can also run it manually:

```powershell
node serve.js
```

Then open <http://localhost:8000>.

> Opening `index.html` directly (double-click) also displays the site, but some
> browsers do not keep `localStorage` for `file://` pages, so your key and library
> may disappear on reload. Use `start.cmd`, the VS Code **Live Server**
> extension, or any local web server instead.

## Deploy on GitHub Pages

1. Push this folder to a GitHub repository.
2. Open the repo's **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Pick your branch (usually `main`) and the **`/ (root)`** folder, then save.
5. Open the published URL and paste your key.

No key or secret is stored in the repository.

## How it works

- `index.html` — the app shell: header, navigation, language picker, theme
  toggle, footer.
- `styles.css` — the glass design system, dark/light themes, spotlight and motion
  layer.
- `app.js` — routing, TMDB calls, manual entries, language translation, library
  model, filters, modal and toasts.
- `serve.js` / `start.cmd` — a local web server for testing only. GitHub Pages
  serves the same files without them.

## Notes

- The library and key are per-browser. Clearing site data removes them.
- The library is stored under `movie.library.v3`; the theme under `movie.theme`;
  the content language under `movie.language`; genre labels under
  `movie.genres.v1`; the key under `movie.tmdbToken`.
- The library starts empty. Nothing is seeded or imported automatically — likes,
  watchlist items and favorites only appear after you add them.
- This product uses the TMDB API but is not endorsed or certified by TMDB.
