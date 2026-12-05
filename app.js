/*
 * Movie — a private, browser-only film & TV library.
 *
 * Three collections share one library:
 *   liked      → the Movies (home) page
 *   watchlist  → titles you want to watch
 *   favorite   → the ones you love most
 *
 * A title can be in all three at once. Removing it from all three removes it
 * from the library.
 *
 * Everything is stored in localStorage. There is no server and no account.
 */

(function () {
  "use strict";

  /* ------------------------------------------------------------
   * Constants
   * ---------------------------------------------------------- */

  const API_BASE = "https://api.themoviedb.org/3";
  const IMAGE_BASE = "https://image.tmdb.org/t/p";

  const TOKEN_KEY = "movie.tmdbToken";
  const LIBRARY_KEY = "movie.library.v2";
  const LEGACY_LIST_KEY = "movie.toSee.v1";
  const THEME_KEY = "movie.theme";
  const LANG_KEY = "movie.language";
  const GENRES_KEY = "movie.genres.v1";

  const LANGUAGES = [
    { code: "en-US", label: "English" },
    { code: "sr", label: "Srpski" },
    { code: "es-ES", label: "Español" },
    { code: "fr-FR", label: "Français" },
    { code: "de-DE", label: "Deutsch" },
    { code: "it-IT", label: "Italiano" },
    { code: "pt-BR", label: "Português" },
    { code: "ru-RU", label: "Русский" },
    { code: "uk-UA", label: "Українська" },
    { code: "ja-JP", label: "日本語" },
    { code: "ko-KR", label: "한국어" },
    { code: "zh-CN", label: "中文" },
  ];

  const LIST_KEYS = ["liked", "watchlist", "favorite"];

  const LISTS = {
    liked: { label: "Like", icon: "heart", name: "your likes" },
    watchlist: { label: "Watch", icon: "bookmark", name: "your watchlist" },
    favorite: { label: "Fav", icon: "star", name: "your favorites" },
  };

  const PAGES = {
    liked: {
      title: "Movies",
      index: "01",
      eyebrow: "Your library",
      subtitle: "Films and series you like, all in one place.",
      icon: "heart",
      emptyTitle: "Nothing here yet",
      emptyText:
        "Search TMDB and tap Like on anything that catches your eye. You can also like something that is already in your watchlist or favorites.",
    },
    watchlist: {
      title: "Watchlist",
      index: "02",
      eyebrow: "Up next",
      subtitle: "Titles you want to watch, kept for later.",
      icon: "bookmark",
      emptyTitle: "Your watchlist is empty",
      emptyText:
        "Save something for later: tap Watch on any search result, or promote a title you already have.",
    },
    favorites: {
      title: "Favorites",
      index: "03",
      eyebrow: "Top shelf",
      subtitle: "The ones you love most — above your likes.",
      icon: "star",
      emptyTitle: "No favorites yet",
      emptyText:
        "Favorites are the best of the best. Tap Fav on a card, or open Add → My library and promote a title.",
    },
  };

  const SORTS = {
    added: "Recently added",
    title: "Title A–Z",
    rating: "Rating",
    year: "Release year",
  };

  // Page names are plural ("favorites"), while the stored flags are singular
  // ("favorite"). This keeps the two vocabularies from drifting.
  const COLLECTION_FLAG = {
    liked: "liked",
    watchlist: "watchlist",
    favorites: "favorite",
  };

  function flagFor(name) {
    return COLLECTION_FLAG[name] || name;
  }

  const icons = {
    film: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>`,
    bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg>`,
    star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 3Z"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>`,
    chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
    arrowUpRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2c0-.9 1-1.4 1.7-.9l10.1 6.8c.7.5.7 1.5 0 2L9.7 19.7c-.7.5-1.7 0-1.7-.9V5.2Z"/></svg>`,
  };

  class ApiError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }

  /* ------------------------------------------------------------
   * State
   * ---------------------------------------------------------- */

  const state = {
    token: readToken(),
    language: readLanguage(),
    theme: document.documentElement.dataset.theme || "dark",
    library: readLibrary(),
    genres: readGenres(),
    translating: false,
    manual: { type: "movie" },
    route: { name: "liked" },
    showSetup: false,
    tokenError: "",
    search: {
      source: "search",
      query: "",
      type: "all",
      mode: "trending",
      results: [],
      loading: false,
      error: "",
    },
    trending: { results: [], loading: false },
    filters: {
      liked: { type: "all", genre: "all", rating: "all", sort: "added" },
      watchlist: { type: "all", genre: "all", rating: "all", sort: "added" },
      favorites: { type: "all", genre: "all", rating: "all", sort: "added" },
    },
    modalKey: null,
    animateNext: false,
  };

  let searchTimer = null;
  let searchSeq = 0;
  let toastTimer = null;

  /* ------------------------------------------------------------
   * Storage
   * ---------------------------------------------------------- */

  function readToken() {
    try {
      return (localStorage.getItem(TOKEN_KEY) || "").trim();
    } catch {
      return "";
    }
  }

  function readLanguage() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && LANGUAGES.some((language) => language.code === saved)) {
        return saved;
      }
    } catch {}
    return "en-US";
  }

  function readGenres() {
    try {
      const raw = JSON.parse(localStorage.getItem(GENRES_KEY) || "null");
      if (raw && raw.movie && raw.tv) {
        return {
          language: raw.language || null,
          movie: raw.movie,
          tv: raw.tv,
        };
      }
    } catch {}
    return { language: null, movie: {}, tv: {} };
  }

  function cleanStoredItem(raw) {
    if (!raw || typeof raw !== "object") return null;

    const mediaType = raw.mediaType || raw.media_type;
    if (mediaType !== "movie" && mediaType !== "tv") return null;

    const id = typeof raw.id === "string" ? Number(raw.id) : raw.id;
    if (typeof id !== "number" || !Number.isFinite(id)) return null;

    const custom = Boolean(raw.custom) || id < 0;

    return {
      id,
      mediaType,
      title: String(raw.title || raw.name || "Untitled"),
      overview: String(raw.overview || ""),
      posterPath: raw.posterPath || raw.poster_path || null,
      backdropPath: raw.backdropPath || raw.backdrop_path || null,
      posterUrl: sanitizeHttpUrl(raw.posterUrl || raw.poster_url),
      backdropUrl: sanitizeHttpUrl(raw.backdropUrl || raw.backdrop_url),
      custom,
      customGenres: Array.isArray(raw.customGenres)
        ? raw.customGenres.map(String).filter(Boolean).slice(0, 8)
        : [],
      releaseDate: raw.releaseDate || raw.release_date || raw.first_air_date || "",
      voteAverage: Number(raw.voteAverage ?? raw.vote_average) || 0,
      voteCount: Number(raw.voteCount ?? raw.vote_count) || 0,
      genreIds: Array.isArray(raw.genreIds)
        ? raw.genreIds
        : Array.isArray(raw.genre_ids)
        ? raw.genre_ids
        : [],
      liked: Boolean(raw.liked),
      watchlist: Boolean(raw.watchlist),
      favorite: Boolean(raw.favorite),
      likedAt: raw.likedAt || null,
      watchlistAt: raw.watchlistAt || null,
      favoriteAt: raw.favoriteAt || null,
    };
  }

  function readLibrary() {
    try {
      const raw = JSON.parse(localStorage.getItem(LIBRARY_KEY) || "null");
      if (Array.isArray(raw)) {
        return raw
          .map(cleanStoredItem)
          .filter(
            (item) =>
              item && (item.liked || item.watchlist || item.favorite)
          );
      }
    } catch {}

    // Bring the old single "To-see" list forward as a watchlist.
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_LIST_KEY) || "[]");
      if (Array.isArray(legacy) && legacy.length) {
        const migrated = legacy
          .map((entry) =>
            cleanStoredItem({
              ...entry,
              liked: false,
              watchlist: true,
              favorite: false,
              watchlistAt: entry.addedAt || Date.now(),
            })
          )
          .filter(Boolean);

        if (migrated.length) {
          localStorage.setItem(LIBRARY_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch {}

    return [];
  }

  function saveLibrary() {
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(state.library));
    } catch {}
  }

  /* ------------------------------------------------------------
   * Helpers
   * ---------------------------------------------------------- */

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[character];
    });
  }

  function keyOf(item) {
    return item.mediaType + ":" + item.id;
  }

  function imageUrl(path, size) {
    return path ? IMAGE_BASE + "/" + size + path : "";
  }

  // Manual entries can point at any poster on the web. Only allow http(s) so a
  // stored value can never smuggle a javascript: or data: URL into an <img>.
  function sanitizeHttpUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";

    try {
      const url = new URL(raw);
      if (url.protocol === "http:" || url.protocol === "https:") {
        return url.href;
      }
    } catch {}

    return "";
  }

  function posterSrc(item, size) {
    return sanitizeHttpUrl(item.posterUrl) || imageUrl(item.posterPath, size);
  }

  function backdropSrc(item, size) {
    return sanitizeHttpUrl(item.backdropUrl) || imageUrl(item.backdropPath, size);
  }

  function yearOf(item) {
    return item.releaseDate ? String(item.releaseDate).slice(0, 4) : "—";
  }

  function ratingLabel(item) {
    return item.voteCount > 0 ? item.voteAverage.toFixed(1) : "NR";
  }

  function formatNumber(value) {
    return Number(value || 0).toLocaleString(state.language || "en-US");
  }

  function genreNames(item) {
    if (Array.isArray(item.customGenres) && item.customGenres.length) {
      return item.customGenres;
    }

    const map =
      item.mediaType === "movie" ? state.genres.movie : state.genres.tv;
    return (item.genreIds || []).map((id) => map[id]).filter(Boolean);
  }

  function collectionGenres(name) {
    const found = new Set();

    state.library
      .filter((item) => item[flagFor(name)])
      .forEach((item) => {
        genreNames(item).forEach((label) => found.add(label));
      });

    return [...found].sort((a, b) => a.localeCompare(b, state.language));
  }

  function isMedia(item) {
    return item && (item.media_type === "movie" || item.media_type === "tv");
  }

  function normalize(item) {
    const mediaType = item.mediaType || item.media_type;
    const isMovie = mediaType === "movie";
    const genreIds = Array.isArray(item.genre_ids)
      ? item.genre_ids
      : Array.isArray(item.genreIds)
      ? item.genreIds
      : Array.isArray(item.genres)
      ? item.genres.map((genre) => genre.id).filter(Number.isFinite)
      : [];

    return {
      id: item.id,
      mediaType,
      title: (isMovie ? item.title : item.name) || "Untitled",
      overview: item.overview || "",
      posterPath: item.poster_path || null,
      backdropPath: item.backdrop_path || null,
      releaseDate: (isMovie ? item.release_date : item.first_air_date) || "",
      voteAverage: Number(item.vote_average) || 0,
      voteCount: Number(item.vote_count) || 0,
      genreIds,
    };
  }

  function findInLibrary(key) {
    return state.library.find((item) => keyOf(item) === key) || null;
  }

  function findMedia(key) {
    return (
      findInLibrary(key) ||
      state.search.results.find((item) => keyOf(item) === key) ||
      state.trending.results.find((item) => keyOf(item) === key) ||
      null
    );
  }

  function withFlags(media) {
    const saved = findInLibrary(keyOf(media));
    return {
      ...media,
      liked: saved ? saved.liked : false,
      watchlist: saved ? saved.watchlist : false,
      favorite: saved ? saved.favorite : false,
    };
  }

  function mostRecent(item) {
    return Math.max(
      item.likedAt || 0,
      item.watchlistAt || 0,
      item.favoriteAt || 0
    );
  }

  function typeLabel(type) {
    return type === "movie" ? "movies" : "series";
  }

  function filterByType(items, type) {
    if (type === "all") return items;
    return items.filter((item) => item.mediaType === type);
  }

  /* ------------------------------------------------------------
   * API
   * ---------------------------------------------------------- */

  function isV4Token(token) {
    return token.startsWith("eyJ");
  }

  async function api(path, params) {
    if (!state.token) {
      throw new ApiError(401, "Add your TMDB API key first.");
    }

    const url = new URL(API_BASE + path);
    const headers = { accept: "application/json" };
    const query = { ...(params || {}) };

    if (query.language === undefined && state.language) {
      query.language = state.language;
    }

    if (isV4Token(state.token)) {
      headers.Authorization = "Bearer " + state.token;
    } else {
      url.searchParams.set("api_key", state.token);
    }

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }

    let response;
    try {
      response = await fetch(url, { headers });
    } catch {
      throw new ApiError(0, "Network error. Check your connection and try again.");
    }

    if (!response.ok) {
      let message = `TMDB request failed (${response.status}).`;

      if (response.status === 401) {
        message =
          "TMDB rejected this API key. Copy it again from Settings → API, or request a new one.";
      } else if (response.status === 429) {
        message = "Too many requests. Wait a moment and try again.";
      }

      throw new ApiError(response.status, message);
    }

    return response.json();
  }

  function handleAuthError(error) {
    if (!error || error.status !== 401) return false;

    state.showSetup = true;
    state.tokenError = error.message;
    render();
    return true;
  }

  async function ensureGenres(force) {
    if (
      !force &&
      state.genres.language === state.language &&
      Object.keys(state.genres.movie).length
    ) {
      return true;
    }

    try {
      const [movies, tv] = await Promise.all([
        api("/genre/movie/list"),
        api("/genre/tv/list"),
      ]);

      state.genres = {
        language: state.language,
        movie: Object.fromEntries(movies.genres.map((g) => [g.id, g.name])),
        tv: Object.fromEntries(tv.genres.map((g) => [g.id, g.name])),
      };

      try {
        localStorage.setItem(GENRES_KEY, JSON.stringify(state.genres));
      } catch {}
      return true;
    } catch (error) {
      handleAuthError(error);
      return false;
    }
  }

  /* ------------------------------------------------------------
   * Theme + chrome
   * ---------------------------------------------------------- */

  function applyTheme(theme, persist) {
    state.theme = theme;
    document.documentElement.dataset.theme = theme;

    const meta = document.getElementById("theme-color");
    if (meta) {
      meta.setAttribute("content", theme === "dark" ? "#060608" : "#f3f0ea");
    }

    const button = document.getElementById("theme-toggle");
    if (button) {
      button.innerHTML = theme === "dark" ? icons.sun : icons.moon;
      button.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
      );
      button.title = theme === "dark" ? "Light mode" : "Dark mode";
    }

    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {}
    }
  }

  function languageLabel(code) {
    const language = LANGUAGES.find((entry) => entry.code === code);
    return language ? language.label : code;
  }

  function languageShort(code) {
    return String(code || "en").split("-")[0].toUpperCase();
  }

  function syncLanguageSelect() {
    document.querySelectorAll("[data-language-select]").forEach((select) => {
      if (!select.options.length) {
        select.innerHTML = LANGUAGES.map(
          (language) =>
            `<option value="${escapeHtml(language.code)}">${escapeHtml(
              language.label
            )}</option>`
        ).join("");
      }

      select.value = state.language;
      select.disabled = state.translating;
      select.setAttribute("aria-busy", state.translating ? "true" : "false");

      const wrap = select.closest(".lang-select");
      if (!wrap) return;

      wrap.classList.toggle("is-loading", state.translating);
      wrap.title = `Content language: ${languageLabel(state.language)}`;

      const current = wrap.querySelector("[data-lang-current]");
      if (current) current.textContent = languageShort(state.language);
    });
  }

  // TMDB returns localized titles, overviews, posters and genres when a
  // language is requested. Re-fetch each saved title so switching language also
  // translates the library you already have, not just new search results.
  async function translateLibrary() {
    // Manually added titles belong to the user, not TMDB, so leave them be.
    const queue = state.library.filter((item) => !item.custom);
    if (!queue.length) return 0;

    let updated = 0;
    let authError = null;

    const worker = async () => {
      while (queue.length) {
        const item = queue.shift();

        try {
          const data = await api(`/${item.mediaType}/${item.id}`);
          const fresh = normalize({ ...data, mediaType: item.mediaType });

          if (fresh.title) item.title = fresh.title;
          if (fresh.overview) item.overview = fresh.overview;
          if (fresh.posterPath) item.posterPath = fresh.posterPath;
          if (fresh.backdropPath) item.backdropPath = fresh.backdropPath;
          if (fresh.releaseDate) item.releaseDate = fresh.releaseDate;
          if (fresh.voteAverage) item.voteAverage = fresh.voteAverage;
          if (fresh.voteCount) item.voteCount = fresh.voteCount;
          if (fresh.genreIds.length) item.genreIds = fresh.genreIds;

          updated++;
        } catch (error) {
          if (error && error.status === 401) {
            authError = error;
            queue.length = 0;
            return;
          }
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(4, queue.length) }, () => worker())
    );

    if (authError) throw authError;

    saveLibrary();
    return updated;
  }

  async function changeLanguage(code) {
    if (!LANGUAGES.some((language) => language.code === code)) {
      syncLanguageSelect();
      return;
    }

    if (code === state.language) {
      syncLanguageSelect();
      return;
    }

    state.language = code;
    document.documentElement.lang = code;

    try {
      localStorage.setItem(LANG_KEY, code);
    } catch {}

    searchSeq++;
    closeModal();

    // Genre labels come from TMDB and change with the language, so the saved
    // genre filter values no longer point at the same labels.
    Object.values(state.filters).forEach((filter) => {
      filter.genre = "all";
    });

    state.search.error = "";
    state.search.results = [];
    state.trending = { results: [], loading: false };
    state.translating = Boolean(
      state.token && !state.showSetup && state.library.length
    );

    syncLanguageSelect();

    if (state.translating) {
      toast(`Translating titles to ${languageLabel(code)}…`);
    }

    if (!state.token || state.showSetup) {
      state.translating = false;
      syncLanguageSelect();
      render();
      return;
    }

    await ensureGenres(true);

    if (state.showSetup) {
      state.translating = false;
      syncLanguageSelect();
      return;
    }

    let translated = 0;
    if (state.library.length) {
      try {
        translated = await translateLibrary();
      } catch (error) {
        if (!handleAuthError(error)) toast(error.message);
      }
    }

    state.translating = false;
    syncLanguageSelect();
    render();

    if (state.route.name === "add") {
      if (state.search.source === "search") {
        if (state.search.query.trim()) {
          runSearch(state.search.query);
        } else {
          loadTrending(true);
        }
      } else {
        renderAddResults();
      }
    }

    if (!state.showSetup) {
      toast(
        translated
          ? `Translated ${translated} title${translated === 1 ? "" : "s"} to ${languageLabel(
              code
            )}`
          : `Content language: ${languageLabel(code)}`
      );
    }
  }

  function renderChrome() {
    const setup = !state.token || state.showSetup;
    document.body.classList.toggle("is-setup", setup);
    syncLanguageSelect();

    document.querySelectorAll("[data-nav]").forEach((element) => {
      const name = element.getAttribute("data-nav");
      const active = name === state.route.name;
      element.classList.toggle("is-active", active);

      if (active) {
        element.setAttribute("aria-current", "page");
      } else {
        element.removeAttribute("aria-current");
      }
    });
  }

  function render() {
    renderChrome();
    renderRoute();
  }

  /* ------------------------------------------------------------
   * Routing
   * ---------------------------------------------------------- */

  function parseRoute() {
    const raw = (location.hash || "#/").replace(/^#/, "");
    const path = raw.split("?")[0].replace(/\/+$/, "") || "/";

    if (path === "/watchlist") return { name: "watchlist" };
    if (path === "/favorites") return { name: "favorites" };
    if (path === "/add") return { name: "add" };
    return { name: "liked" };
  }

  function renderRoute() {
    const app = document.getElementById("app");
    if (!app) return;

    if (!state.token || state.showSetup) {
      app.innerHTML = setupHtml();
      playEntrance(app);
      return;
    }

    if (state.route.name === "add") {
      app.innerHTML = addPageHtml();
      renderAddResults();
      playEntrance(app);
      return;
    }

    app.innerHTML = collectionHtml(state.route.name);
    playEntrance(app);
  }

  // Staggered entrance is for route changes only. Re-renders (like toggling
  // a pill) must stay instant so the page does not flash.
  function playEntrance(app) {
    if (!state.animateNext) return;
    state.animateNext = false;

    const page = app.querySelector(".page");
    if (page) page.classList.add("is-entering");
  }

  function setupHtml() {
    const changing = Boolean(state.token);

    return `
      <section class="page setup-page">
        <div class="setup-card glass">
          <div class="setup-mark">${icons.film}</div>
          <p class="eyebrow">${changing ? "Settings" : "One-time setup"}</p>
          <h1>${changing ? "Replace your API key" : "Welcome to Movie"}</h1>
          <p class="subtitle">
            Paste a TMDB API key or read access token. It is stored only in this
            browser and is never committed to GitHub.
          </p>

          <form id="token-form" class="token-form" novalidate>
            <input
              id="token-input"
              type="password"
              placeholder="API key (v3) or read token (v4)"
              autocomplete="off"
              spellcheck="false"
              aria-label="TMDB API key"
            />
            <button class="btn btn-primary" type="submit">Save &amp; continue</button>
          </form>

          <p id="token-error" class="form-error" role="alert">${escapeHtml(
            state.tokenError || ""
          )}</p>

          <p class="hint">
            Create a free key at
            <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
              themoviedb.org/settings/api
            </a>.
            Both the <strong>API Key (v3)</strong> and the
            <strong>API Read Access Token (v4)</strong> work.
          </p>

          ${
            changing
              ? `<button class="link-btn setup-cancel" id="setup-cancel" type="button">Cancel</button>`
              : ""
          }
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------
   * Collection pages
   * ---------------------------------------------------------- */

  function collectionItems(name) {
    const filter = state.filters[name];
    const genres = collectionGenres(name);

    if (filter.genre !== "all" && !genres.includes(filter.genre)) {
      filter.genre = "all";
    }

    let items = state.library.filter((item) => item[flagFor(name)]);

    if (filter.type !== "all") {
      items = items.filter((item) => item.mediaType === filter.type);
    }

    if (filter.genre !== "all") {
      items = items.filter((item) => genreNames(item).includes(filter.genre));
    }

    if (filter.rating !== "all") {
      const minimum = Number(filter.rating);
      items = items.filter((item) => item.voteAverage >= minimum);
    }

    const timestampKey = flagFor(name) + "At";

    if (filter.sort === "title") {
      items.sort((a, b) => a.title.localeCompare(b.title, state.language));
    } else if (filter.sort === "rating") {
      items.sort(
        (a, b) =>
          b.voteAverage - a.voteAverage ||
          a.title.localeCompare(b.title, state.language)
      );
    } else if (filter.sort === "year") {
      items.sort((a, b) =>
        (b.releaseDate || "").localeCompare(a.releaseDate || "")
      );
    } else {
      items.sort((a, b) => (b[timestampKey] || 0) - (a[timestampKey] || 0));
    }

    return items;
  }

  function collectionHtml(name) {
    const page = PAGES[name];
    const items = collectionItems(name);
    const total = state.library.filter((item) => item[flagFor(name)]).length;
    const filter = state.filters[name];
    const filtersActive =
      filter.type !== "all" ||
      filter.genre !== "all" ||
      filter.rating !== "all";
    const featured =
      name === "liked" && !filtersActive && items.length ? items[0] : null;

    return `
      <section class="page">
        <header class="page-head">
          <div>
            <p class="eyebrow"><span>${page.index}</span>${page.eyebrow}</p>
            <h1>${page.title}</h1>
            <p class="subtitle">${page.subtitle}</p>
          </div>
          <a class="btn btn-primary" href="#/add">
            ${icons.plus}<span>Add titles</span>
          </a>
        </header>

        ${featured ? spotlightHtml(featured) : ""}
        ${total ? toolbarHtml(name, items.length, total) : ""}

        ${
          items.length
            ? `<div class="grid">${items
                .map((item, index) => cardHtml(item, index))
                .join("")}</div>`
            : total
            ? filteredEmptyHtml(name, total)
            : emptyHtml(name)
        }
      </section>`;
  }

  function spotlightHtml(item) {
    const key = keyOf(item);
    const image =
      backdropSrc(item, "w1280") || posterSrc(item, "w780");
    const genres = genreNames(item).slice(0, 3);
    const meta = [
      item.mediaType === "movie" ? "Film" : "Series",
      yearOf(item),
      genres.join(" · "),
      `★ ${ratingLabel(item)}`,
    ]
      .filter(Boolean)
      .join(" · ");

    return `
      <section class="spotlight${
        image ? "" : " no-image"
      }" aria-labelledby="spotlight-title">
        ${
          image
            ? `<div class="spotlight-media" aria-hidden="true"><img src="${escapeHtml(
                image
              )}" alt="" /></div>`
            : ""
        }
        <div class="spotlight-content">
          <p class="spotlight-kicker">
            <span class="spotlight-dot" aria-hidden="true"></span>
            Featured in your library
          </p>
          <h2 id="spotlight-title">${escapeHtml(item.title)}</h2>
          <p class="spotlight-meta">${escapeHtml(meta)}</p>
          ${
            item.overview
              ? `<p class="spotlight-overview">${escapeHtml(item.overview)}</p>`
              : ""
          }
          <div class="spotlight-actions">
            <button class="btn btn-primary" type="button" data-open="${escapeHtml(
              key
            )}">
              ${icons.play}<span>View details</span>
            </button>
            <div class="spotlight-pills">
              ${LIST_KEYS.map((list) => pillHtml(item, list)).join("")}
            </div>
          </div>
        </div>
      </section>`;
  }

  function filteredEmptyHtml(name, total) {
    return `
      <div class="empty">
        <div class="empty-icon">${icons.search}</div>
        <h2>No matches</h2>
        <p>
          This collection has ${total} title${total === 1 ? "" : "s"}, but none
          match the current filters.
        </p>
        <button class="btn btn-ghost" type="button" data-clear-filters="${name}">
          ${icons.x}<span>Clear filters</span>
        </button>
      </div>`;
  }

  function toolbarHtml(name, shown, total) {
    const filter = state.filters[name];

    const typeButtons = [
      ["all", "All"],
      ["movie", "Movies"],
      ["tv", "Series"],
    ]
      .map(
        ([value, label]) => `
          <button
            type="button"
            data-filter-type="${name}"
            data-value="${value}"
            class="${filter.type === value ? "is-active" : ""}"
          >${label}</button>`
      )
      .join("");

    const sortOptions = Object.entries(SORTS)
      .map(
        ([value, label]) =>
          `<option value="${value}" ${
            filter.sort === value ? "selected" : ""
          }>${label}</option>`
      )
      .join("");

    const genres = collectionGenres(name);

    const genreOptions = [
      `<option value="all" ${
        filter.genre === "all" ? "selected" : ""
      }>All genres</option>`,
      ...genres.map(
        (label) =>
          `<option value="${escapeHtml(label)}" ${
            filter.genre === label ? "selected" : ""
          }>${escapeHtml(label)}</option>`
      ),
    ].join("");

    const ratingOptions = [
      ["all", "Any rating"],
      ["7", "7+ rating"],
      ["8", "8+ rating"],
      ["9", "9+ rating"],
    ]
      .map(
        ([value, label]) =>
          `<option value="${value}" ${
            filter.rating === value ? "selected" : ""
          }>${label}</option>`
      )
      .join("");

    return `
      <div class="toolbar glass">
        <div class="segmented" role="group" aria-label="Filter by type">
          ${typeButtons}
        </div>

        <label class="select-wrap">
          <span class="sr-only">Genre</span>
          <select data-genre="${name}" aria-label="Filter by genre">
            ${genreOptions}
          </select>
          ${icons.chevron}
        </label>

        <label class="select-wrap">
          <span class="sr-only">Rating</span>
          <select data-rating="${name}" aria-label="Filter by rating">
            ${ratingOptions}
          </select>
          ${icons.chevron}
        </label>

        <label class="select-wrap">
          <span class="sr-only">Sort</span>
          <select data-sort="${name}" aria-label="Sort titles">
            ${sortOptions}
          </select>
          ${icons.chevron}
        </label>

        <span class="toolbar-count">
          ${shown} of ${total} title${total === 1 ? "" : "s"}
        </span>
      </div>`;
  }

  function emptyHtml(name) {
    const page = PAGES[name];

    return `
      <div class="empty">
        <div class="empty-icon">${icons[page.icon]}</div>
        <h2>${page.emptyTitle}</h2>
        <p>${page.emptyText}</p>
        <a class="btn btn-primary" href="#/add">
          ${icons.plus}<span>Find titles</span>
        </a>
      </div>`;
  }

  /* ------------------------------------------------------------
   * Cards
   * ---------------------------------------------------------- */

  function cardHtml(media, index) {
    const item = withFlags(media);
    const key = keyOf(item);
    const poster = posterSrc(item, "w342");
    const genres = genreNames(item).slice(0, 2);
    const meta = [yearOf(item), genres.join(" · ")]
      .filter(Boolean)
      .join(" · ");

    const posterMarkup = poster
      ? `<img src="${escapeHtml(poster)}" alt="" loading="lazy" decoding="async" />`
      : `<div class="poster-fallback">${icons.film}<span>No poster</span></div>`;

    return `
      <article class="card" style="--i:${Math.min(index || 0, 16)}">
        <button
          class="poster-btn"
          type="button"
          data-open="${escapeHtml(key)}"
          aria-label="Open ${escapeHtml(item.title)} — ${ratingLabel(item)} ${
            item.mediaType === "movie" ? "Movie" : "Series"
          }"
        >
          <div class="poster">
            ${posterMarkup}
            <span class="badge badge-rating">
              ${icons.star}<span>${ratingLabel(item)}</span>
            </span>
            <span class="badge badge-kind">
              ${item.mediaType === "movie" ? "Movie" : "Series"}
            </span>
          </div>
        </button>

        <div class="card-body">
          <h3 class="card-title">
            <button type="button" data-open="${escapeHtml(key)}">
              ${escapeHtml(item.title)}
            </button>
          </h3>
          <p class="card-meta">${escapeHtml(meta)}</p>
          <div class="actions">
            ${LIST_KEYS.map((list) => pillHtml(item, list)).join("")}
          </div>
        </div>
      </article>`;
  }

  function pillHtml(item, list) {
    const on = Boolean(item[list]);
    const meta = LISTS[list];
    const action = on ? "Remove from" : "Add to";

    return `
      <button
        class="pill ${on ? "is-on" : ""}"
        type="button"
        data-toggle="${list}"
        data-key="${escapeHtml(keyOf(item))}"
        aria-pressed="${on}"
        aria-label="${action} ${meta.name}: ${escapeHtml(item.title)}"
        title="${action} ${meta.name}"
      >
        ${icons[meta.icon]}<span>${meta.label}</span>
      </button>`;
  }

  // Update every Like/Watch/Fav pill for one title in place, so toggling does
  // not rebuild the grid (and does not interrupt hover or modal state).
  function syncPills(key, media) {
    const item = media || findMedia(key);
    if (!item) return;

    const saved = findInLibrary(key);

    document.querySelectorAll("[data-toggle]").forEach((button) => {
      if (button.getAttribute("data-key") !== key) return;

      const list = button.getAttribute("data-toggle");
      if (!LISTS[list]) return;

      const on = Boolean(saved && saved[list]);
      const meta = LISTS[list];
      const action = on ? "Remove from" : "Add to";

      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute(
        "aria-label",
        `${action} ${meta.name}: ${item.title}`
      );
      button.title = `${action} ${meta.name}`;
    });
  }

  function skeletonHtml(count) {
    return `
      <div class="grid">
        ${Array.from({ length: count || 10 })
          .map(
            () => `
          <div class="card">
            <div class="poster skeleton"></div>
            <div class="sk-line w-70"></div>
            <div class="sk-line w-45"></div>
            <div class="sk-pills">
              <span class="sk-pill"></span>
              <span class="sk-pill"></span>
              <span class="sk-pill"></span>
            </div>
          </div>`
          )
          .join("")}
      </div>`;
  }

  function noticeHtml(message) {
    return `
      <div class="notice glass grid-empty">
        <strong>Something went wrong</strong>
        <p>${escapeHtml(message)}</p>
        <button class="btn btn-ghost" type="button" data-retry>
          ${icons.search}<span>Try again</span>
        </button>
      </div>`;
  }

  /* ------------------------------------------------------------
   * Add page
   * ---------------------------------------------------------- */

  function addPageHtml() {
    const search = state.search;
    const manual = search.source === "manual";

    const sourceTabs = [
      ["search", "Search TMDB", icons.search],
      ["library", "My library", icons.film],
      ["manual", "Add manually", icons.plus],
    ]
      .map(
        ([value, label, icon]) => `
          <button
            type="button"
            role="tab"
            data-source="${value}"
            aria-selected="${search.source === value}"
            class="${search.source === value ? "is-active" : ""}"
          >${icon}<span>${label}</span></button>`
      )
      .join("");

    const typeButtons = [
      ["all", "All"],
      ["movie", "Movies"],
      ["tv", "Series"],
    ]
      .map(
        ([value, label]) => `
          <button
            type="button"
            data-search-type="${value}"
            class="${search.type === value ? "is-active" : ""}"
          >${label}</button>`
      )
      .join("");

    const manualTypeButtons = [
      ["movie", "Movie"],
      ["tv", "Series"],
    ]
      .map(
        ([value, label]) => `
          <button
            type="button"
            data-manual-type="${value}"
            class="${state.manual.type === value ? "is-active" : ""}"
          >${label}</button>`
      )
      .join("");

    const listOptions = [
      ["watchlist", "Watchlist"],
      ["liked", "Movies I like"],
      ["favorite", "Favorites"],
    ]
      .map(([value, label]) => `<option value="${value}">${label}</option>`)
      .join("");

    return `
      <section class="page">
        <header class="page-head">
          <div>
            <p class="eyebrow">Discover</p>
            <h1>Add titles</h1>
            <p class="subtitle">
              Search TMDB, or type in a title yourself. Everything is added from
              right here — no need to visit TMDB.
            </p>
          </div>
        </header>

        <div class="add-panel glass">
          <div class="segmented" role="tablist" aria-label="Source">
            ${sourceTabs}
          </div>

          <div id="search-area" ${search.source === "search" ? "" : "hidden"}>
            <div class="search-box">
              ${icons.search}
              <input
                id="search-input"
                type="search"
                placeholder="Search movies and series…"
                value="${escapeHtml(search.query)}"
                autocomplete="off"
                spellcheck="false"
                aria-label="Search TMDB"
              />
              <button
                id="search-clear"
                class="search-clear"
                type="button"
                aria-label="Clear search"
                ${search.query ? "" : "hidden"}
              >${icons.x}</button>
            </div>
          </div>

          <div class="segmented" id="search-type" role="group" aria-label="Filter by type" ${
            manual ? "hidden" : ""
          }>
            ${typeButtons}
          </div>
        </div>

        <form id="manual-form" class="manual-form glass" ${manual ? "" : "hidden"} novalidate>
          <div class="manual-head">
            <div>
              <p class="eyebrow">Custom entry</p>
              <h2>Add a title yourself</h2>
              <p class="manual-intro">
                Perfect for unreleased films, screenings, or anything TMDB does
                not list yet.
              </p>
            </div>
            <div class="segmented" role="group" aria-label="Type">
              ${manualTypeButtons}
            </div>
          </div>

          <div class="manual-grid">
            <label class="field field-wide">
              <span>Title <em>required</em></span>
              <input
                id="manual-title"
                name="title"
                type="text"
                maxlength="160"
                placeholder="e.g. The Odyssey"
                autocomplete="off"
              />
            </label>

            <label class="field">
              <span>Year</span>
              <input
                id="manual-year"
                name="year"
                type="number"
                inputmode="numeric"
                min="1888"
                max="2100"
                step="1"
                placeholder="2026"
              />
            </label>

            <label class="field">
              <span>Rating</span>
              <input
                id="manual-rating"
                name="rating"
                type="number"
                inputmode="decimal"
                min="0"
                max="10"
                step="0.1"
                placeholder="8.4"
              />
            </label>

            <label class="field">
              <span>Genres</span>
              <input
                id="manual-genres"
                name="genres"
                type="text"
                maxlength="120"
                placeholder="Drama, Sci-Fi"
                autocomplete="off"
              />
            </label>

            <label class="field">
              <span>Add to</span>
              <span class="select-wrap manual-select">
                <select id="manual-list" name="list">${listOptions}</select>
                ${icons.chevron}
              </span>
            </label>

            <label class="field field-wide">
              <span>Poster URL <em>optional</em></span>
              <input
                id="manual-poster"
                name="poster"
                type="url"
                placeholder="https://example.com/poster.jpg"
                autocomplete="off"
                spellcheck="false"
              />
            </label>

            <label class="field field-full">
              <span>Overview <em>optional</em></span>
              <textarea
                id="manual-overview"
                name="overview"
                maxlength="600"
                rows="3"
                placeholder="A sentence or two about it…"
              ></textarea>
            </label>
          </div>

          <p id="manual-error" class="form-error" role="alert"></p>

          <div class="manual-actions">
            <button class="btn btn-primary" type="submit">
              ${icons.plus}<span>Add to library</span>
            </button>
            <span class="muted">Stored only in this browser.</span>
          </div>
        </form>

        <div class="results-head" id="add-results-head" ${manual ? "hidden" : ""}>
          <h2 id="add-heading">Trending this week</h2>
          <span id="add-status" class="muted"></span>
        </div>

        <div id="add-results" class="grid" aria-live="polite" ${
          manual ? "hidden" : ""
        }></div>
      </section>`;
  }

  function renderAddResults() {
    if (state.search.source === "manual") return;

    const container = document.getElementById("add-results");
    if (!container) return;

    const heading = document.getElementById("add-heading");
    const status = document.getElementById("add-status");
    const search = state.search;

    if (search.source === "library") {
      const all = state.library
        .slice()
        .sort((a, b) => mostRecent(b) - mostRecent(a));
      const items = filterByType(all, search.type);

      if (heading) heading.textContent = "Your library";
      if (status) {
        status.textContent = all.length
          ? `${items.length} of ${all.length} title${all.length === 1 ? "" : "s"}`
          : "";
      }

      if (!all.length) {
        container.innerHTML = `
          <div class="empty grid-empty">
            <div class="empty-icon">${icons.film}</div>
            <h2>Your library is empty</h2>
            <p>Switch to <strong>Search TMDB</strong> and tap Like, Watch or Fav on a title.</p>
            <button class="btn btn-primary" type="button" data-source="search">
              ${icons.search}<span>Search TMDB</span>
            </button>
          </div>`;
        return;
      }

      if (!items.length) {
        container.innerHTML = `
          <div class="empty grid-empty">
            <h2>No ${typeLabel(search.type)} in your library</h2>
            <p>Try “All” to see everything you saved.</p>
          </div>`;
        return;
      }

      container.innerHTML = items
        .map((item, index) => cardHtml(item, index))
        .join("");
      return;
    }

    if (search.loading) {
      if (heading) {
        heading.textContent =
          search.mode === "search" ? "Searching…" : "Trending this week";
      }
      if (status) status.textContent = "";
      container.innerHTML = skeletonHtml(10);
      return;
    }

    if (search.error) {
      if (heading) heading.textContent = "Something went wrong";
      if (status) status.textContent = "";
      container.innerHTML = noticeHtml(search.error);
      return;
    }

    const base =
      search.mode === "trending" ? state.trending.results : search.results;
    const items = filterByType(base, search.type);
    const query = search.query.trim();

    if (heading) {
      heading.textContent =
        search.mode === "trending"
          ? "Trending this week"
          : query
          ? `Results for “${query}”`
          : "Results";
    }

    if (status) {
      status.textContent =
        search.mode === "trending"
          ? `${items.length} title${items.length === 1 ? "" : "s"}`
          : `${items.length} result${items.length === 1 ? "" : "s"}`;
    }

    if (!base.length) {
      container.innerHTML = `
        <div class="empty grid-empty">
          <div class="empty-icon">${icons.search}</div>
          <h2>No results</h2>
          <p>Nothing matched ${
            query ? `“${escapeHtml(query)}”` : "that search"
          }. Try another title.</p>
        </div>`;
      return;
    }

    if (!items.length) {
      container.innerHTML = `
        <div class="empty grid-empty">
          <h2>No ${typeLabel(search.type)} found</h2>
          <p>Tap “All”, or try a different search.</p>
        </div>`;
      return;
    }

    container.innerHTML = items
      .map((item, index) => cardHtml(item, index))
      .join("");
  }

  function goToCollection(list) {
    const hash =
      list === "liked"
        ? "#/"
        : list === "favorite"
        ? "#/favorites"
        : "#/watchlist";

    if ((location.hash || "#/") === hash) {
      state.route = parseRoute();
      state.animateNext = true;
      closeModal();
      render();
      window.scrollTo(0, 0);
    } else {
      location.hash = hash;
    }
  }

  function addManualTitle(form) {
    const titleInput = document.getElementById("manual-title");
    const errorElement = document.getElementById("manual-error");
    const title = titleInput ? titleInput.value.trim() : "";

    if (!title) {
      if (errorElement) errorElement.textContent = "Give the title a name first.";
      if (titleInput) titleInput.focus();
      return;
    }

    const posterInput = document.getElementById("manual-poster");
    const posterRaw = posterInput ? posterInput.value.trim() : "";
    const poster = sanitizeHttpUrl(posterRaw);

    if (posterRaw && !poster) {
      if (errorElement) {
        errorElement.textContent =
          "The poster URL needs to start with http:// or https://.";
      }
      if (posterInput) posterInput.focus();
      return;
    }

    const yearValue = Number(
      document.getElementById("manual-year")
        ? document.getElementById("manual-year").value
        : 0
    );
    const year =
      Number.isInteger(yearValue) && yearValue >= 1888 && yearValue <= 2100
        ? yearValue
        : 0;

    const ratingValue = Number(
      document.getElementById("manual-rating")
        ? document.getElementById("manual-rating").value
        : 0
    );
    const rating = Number.isFinite(ratingValue)
      ? Math.min(10, Math.max(0, ratingValue))
      : 0;

    const genresInput = document.getElementById("manual-genres");
    const customGenres = [...new Set(
      String(genresInput ? genresInput.value : "")
        .split(/[,;]/)
        .map((genre) => genre.trim())
        .filter(Boolean)
    )].slice(0, 8);

    const listSelect = document.getElementById("manual-list");
    const list =
      listSelect && LISTS[listSelect.value] ? listSelect.value : "watchlist";

    const overviewInput = document.getElementById("manual-overview");
    const overview = overviewInput
      ? overviewInput.value.trim().slice(0, 600)
      : "";

    const now = Date.now();
    let id = -now;
    while (state.library.some((item) => item.id === id)) id -= 1;

    const item = {
      id,
      mediaType: state.manual.type,
      title,
      overview,
      posterPath: null,
      backdropPath: null,
      posterUrl: poster,
      backdropUrl: "",
      custom: true,
      customGenres,
      releaseDate: year ? `${year}-01-01` : "",
      voteAverage: rating,
      voteCount: rating > 0 ? 1 : 0,
      genreIds: [],
      liked: false,
      watchlist: false,
      favorite: false,
      likedAt: null,
      watchlistAt: null,
      favoriteAt: null,
    };

    item[list] = true;
    item[list + "At"] = now;

    state.library.push(item);
    saveLibrary();

    if (errorElement) errorElement.textContent = "";
    form.reset();
    state.manual.type = "movie";

    document.querySelectorAll("[data-manual-type]").forEach((button) => {
      button.classList.toggle(
        "is-active",
        button.getAttribute("data-manual-type") === "movie"
      );
    });

    toast(`Added “${title}” to ${LISTS[list].name}`);
    goToCollection(list);
  }

  function enterAdd() {
    ensureGenres().then(() => {
      if (!state.showSetup) renderAddResults();
    });

    if (
      state.search.source === "search" &&
      state.search.mode === "trending" &&
      !state.trending.results.length &&
      !state.trending.loading
    ) {
      loadTrending();
    }
  }

  async function loadTrending(force) {
    if (!force && state.trending.results.length) {
      state.search.mode = "trending";
      renderAddResults();
      return;
    }

    const sequence = ++searchSeq;
    state.search.mode = "trending";
    state.search.loading = true;
    state.search.error = "";
    renderAddResults();

    try {
      const data = await api("/trending/all/week");
      if (sequence !== searchSeq) return;
      state.trending.results = data.results.filter(isMedia).map(normalize);
    } catch (error) {
      if (sequence !== searchSeq) return;
      if (!handleAuthError(error)) state.search.error = error.message;
    } finally {
      if (sequence === searchSeq) {
        state.search.loading = false;
        renderAddResults();
      }
    }
  }

  function onSearchInput(value) {
    state.search.query = value;

    const clear = document.getElementById("search-clear");
    if (clear) clear.hidden = !value;

    clearTimeout(searchTimer);
    const trimmed = value.trim();

    if (!trimmed) {
      searchSeq++;
      state.search.mode = "trending";
      state.search.loading = false;
      state.search.error = "";
      renderAddResults();

      if (!state.trending.results.length && !state.trending.loading) {
        loadTrending();
      }
      return;
    }

    searchTimer = setTimeout(() => runSearch(trimmed), 320);
  }

  async function runSearch(query) {
    const trimmed = (query || state.search.query).trim();
    if (!trimmed) {
      onSearchInput("");
      return;
    }

    const sequence = ++searchSeq;
    state.search.query = trimmed;
    state.search.mode = "search";
    state.search.loading = true;
    state.search.error = "";
    renderAddResults();

    try {
      const data = await api("/search/multi", {
        query: trimmed,
        include_adult: "false",
      });

      if (sequence !== searchSeq) return;
      state.search.results = data.results.filter(isMedia).map(normalize);
    } catch (error) {
      if (sequence !== searchSeq) return;
      if (!handleAuthError(error)) state.search.error = error.message;
    } finally {
      if (sequence === searchSeq) {
        state.search.loading = false;
        renderAddResults();
      }
    }
  }

  /* ------------------------------------------------------------
   * Library mutations
   * ---------------------------------------------------------- */

  function toggleList(key, list) {
    const media = findMedia(key);
    if (!media) return;

    let item = findInLibrary(key);
    const existed = Boolean(item);

    if (!item) {
      item = {
        ...media,
        liked: false,
        watchlist: false,
        favorite: false,
        likedAt: null,
        watchlistAt: null,
        favoriteAt: null,
      };
      state.library.push(item);
    }

    const nowOn = !item[list];
    item[list] = nowOn;
    item[list + "At"] = nowOn ? Date.now() : null;

    const stillSaved = item.liked || item.watchlist || item.favorite;

    if (!stillSaved) {
      state.library = state.library.filter((entry) => entry !== item);
    }

    saveLibrary();

    if (!stillSaved && existed) {
      toast("Removed from your library");
    } else if (nowOn) {
      toast(`Added to ${LISTS[list].name}`);
    } else {
      toast(`Removed from ${LISTS[list].name}`);
    }

    if (state.route.name === "add") {
      if (state.search.source === "library" && !stillSaved) {
        renderAddResults();
      }
    } else if (!item[flagFor(state.route.name)]) {
      renderRoute();
    }

    syncPills(key, media);
  }

  function toast(message) {
    const element = document.getElementById("toast");
    if (!element) return;

    element.textContent = message;
    element.classList.add("is-show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      element.classList.remove("is-show");
    }, 2200);
  }

  /* ------------------------------------------------------------
   * Modal
   * ---------------------------------------------------------- */

  function openModal(key) {
    if (!findMedia(key)) return;

    state.modalKey = key;
    renderModal();
    document.body.classList.add("no-scroll");

    requestAnimationFrame(() => {
      const close = document.querySelector(".modal-close");
      if (close) close.focus();
    });
  }

  function closeModal() {
    state.modalKey = null;

    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";

    document.body.classList.remove("no-scroll");
  }

  function renderModal() {
    const root = document.getElementById("modal-root");
    if (!root) return;

    if (!state.modalKey) {
      root.innerHTML = "";
      return;
    }

    const media = findMedia(state.modalKey);
    if (!media) {
      closeModal();
      return;
    }

    const item = withFlags(media);
    const poster = posterSrc(item, "w342");
    const backdrop = backdropSrc(item, "w1280");
    const genres = genreNames(item);
    const votes =
      item.voteCount > 0
        ? `${formatNumber(item.voteCount)} vote${
            item.voteCount === 1 ? "" : "s"
          }`
        : "No votes yet";

    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="modal-hero ${backdrop ? "" : "no-image"}" ${
      backdrop ? `style="background-image:url('${escapeHtml(backdrop)}')"` : ""
    }>
            <button class="icon-btn modal-close" type="button" data-close aria-label="Close">
              ${icons.x}
            </button>
            <div class="modal-hero-text">
              <h2 id="modal-title">${escapeHtml(item.title)}</h2>
              <p>
                ${item.mediaType === "movie" ? "Movie" : "Series"} · ${yearOf(
      item
    )} · ★ ${ratingLabel(item)} · ${votes}
              </p>
            </div>
          </div>

          <div class="modal-body">
            <div class="modal-poster">
              ${
                poster
                  ? `<img src="${escapeHtml(poster)}" alt="" />`
                  : `<div class="poster-fallback">${icons.film}</div>`
              }
            </div>

            <div class="modal-info">
              <p class="modal-overview">
                ${escapeHtml(item.overview || "No overview available yet.")}
              </p>

              ${
                genres.length
                  ? `<div class="genre-chips">${genres
                      .map((genre) => `<span class="chip">${escapeHtml(genre)}</span>`)
                      .join("")}</div>`
                  : ""
              }

              <div class="modal-actions">
                ${LIST_KEYS.map((list) => pillHtml(item, list)).join("")}
              </div>

              <div class="modal-links">
                ${
                  item.custom
                    ? `<p class="modal-source">Custom entry · stored only in this browser</p>`
                    : `<a
                        class="btn btn-ghost"
                        href="https://www.themoviedb.org/${item.mediaType}/${item.id}"
                        target="_blank"
                        rel="noreferrer"
                      >View on TMDB ${icons.arrowUpRight}</a>`
                }
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------
   * Token setup
   * ---------------------------------------------------------- */

  async function saveToken(value) {
    const trimmed = String(value || "").trim();
    const errorElement = document.getElementById("token-error");

    if (!trimmed) {
      if (errorElement) errorElement.textContent = "Paste a key first.";
      return;
    }

    const previousToken = state.token;
    const button = document.querySelector('#token-form button[type="submit"]');

    state.token = trimmed;
    state.tokenError = "";

    if (button) {
      button.disabled = true;
      button.textContent = "Checking…";
    }

    try {
      await api("/configuration");
    } catch (error) {
      state.token = previousToken;
      state.tokenError = error.message;

      if (errorElement) errorElement.textContent = error.message;
      if (button) {
        button.disabled = false;
        button.textContent = "Save & continue";
      }
      return;
    }

    try {
      localStorage.setItem(TOKEN_KEY, trimmed);
    } catch {}

    const wasEmpty = state.library.length === 0;
    state.showSetup = false;
    render();

    await ensureGenres();
    renderRoute();

    if (wasEmpty) {
      if (location.hash === "#/add") {
        state.route = parseRoute();
        render();
        enterAdd();
      } else {
        location.hash = "#/add";
      }
    }

    toast("TMDB connected");
  }

  /* ------------------------------------------------------------
   * Events
   * ---------------------------------------------------------- */

  function bindScrollHeader() {
    const header = document.querySelector(".site-header");
    if (!header) return;

    const update = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  function bindPointerEffects() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let frame = 0;
    let pending = null;

    document.addEventListener(
      "pointermove",
      (event) => {
        const element = event.target;
        if (!element || !element.closest) return;

        const card = element.closest(".card");
        if (!card) return;

        const poster = card.querySelector(".poster");
        if (!poster) return;

        pending = { card, poster, x: event.clientX, y: event.clientY };
        if (frame) return;

        frame = requestAnimationFrame(() => {
          frame = 0;
          if (!pending) return;

          const { card: target, poster: face, x, y } = pending;
          pending = null;

          const rect = face.getBoundingClientRect();
          if (!rect.width || !rect.height) return;

          const px = x - rect.left;
          const py = y - rect.top;

          target.style.setProperty("--mx", px.toFixed(1) + "px");
          target.style.setProperty("--my", py.toFixed(1) + "px");
          target.style.setProperty(
            "--ry",
            ((px / rect.width - 0.5) * 7).toFixed(2) + "deg"
          );
          target.style.setProperty(
            "--rx",
            ((0.5 - py / rect.height) * 7).toFixed(2) + "deg"
          );
        });
      },
      { passive: true }
    );

    document.addEventListener(
      "pointerout",
      (event) => {
        const element = event.target;
        if (!element || !element.closest) return;

        const card = element.closest(".card");
        if (!card) return;
        if (event.relatedTarget && card.contains(event.relatedTarget)) return;

        card.style.removeProperty("--mx");
        card.style.removeProperty("--my");
        card.style.removeProperty("--rx");
        card.style.removeProperty("--ry");
      },
      { passive: true }
    );
  }

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const target = event.target;

      const source = target.closest("[data-source]");
      if (source) {
        state.search.source = source.getAttribute("data-source");
        renderRoute();

        if (state.search.source === "search") {
          if (
            state.search.mode === "trending" &&
            !state.trending.results.length &&
            !state.trending.loading
          ) {
            loadTrending();
          } else {
            renderAddResults();
          }
        } else {
          renderAddResults();
        }
        return;
      }

      const manualType = target.closest("[data-manual-type]");
      if (manualType) {
        state.manual.type = manualType.getAttribute("data-manual-type");
        document.querySelectorAll("[data-manual-type]").forEach((button) => {
          button.classList.toggle(
            "is-active",
            button.getAttribute("data-manual-type") === state.manual.type
          );
        });
        return;
      }

      const searchType = target.closest("[data-search-type]");
      if (searchType) {
        state.search.type = searchType.getAttribute("data-search-type");
        document.querySelectorAll("[data-search-type]").forEach((element) => {
          element.classList.toggle(
            "is-active",
            element === searchType
          );
        });
        renderAddResults();
        return;
      }

      const clearFilters = target.closest("[data-clear-filters]");
      if (clearFilters) {
        const name = clearFilters.getAttribute("data-clear-filters");
        const filter = state.filters[name];
        filter.type = "all";
        filter.genre = "all";
        filter.rating = "all";
        renderRoute();
        return;
      }

      const filterType = target.closest("[data-filter-type]");
      if (filterType) {
        const name = filterType.getAttribute("data-filter-type");
        state.filters[name].type = filterType.getAttribute("data-value");
        renderRoute();
        return;
      }

      const toggle = target.closest("[data-toggle]");
      if (toggle) {
        event.preventDefault();
        toggleList(
          toggle.getAttribute("data-key"),
          toggle.getAttribute("data-toggle")
        );
        return;
      }

      const opener = target.closest("[data-open]");
      if (opener) {
        event.preventDefault();
        openModal(opener.getAttribute("data-open"));
        return;
      }

      const closeButton = target.closest("[data-close]");
      if (closeButton) {
        closeModal();
        return;
      }

      if (target.classList && target.classList.contains("modal-backdrop")) {
        closeModal();
        return;
      }

      const retry = target.closest("[data-retry]");
      if (retry) {
        if (state.search.query.trim()) {
          runSearch(state.search.query);
        } else {
          loadTrending(true);
        }
        return;
      }

      if (target.closest("#search-clear")) {
        const input = document.getElementById("search-input");
        if (input) {
          input.value = "";
          input.focus();
        }
        onSearchInput("");
        return;
      }

      if (target.closest("#setup-cancel")) {
        state.showSetup = false;
        state.tokenError = "";
        render();
        return;
      }
    });

    document.addEventListener("input", (event) => {
      if (event.target && event.target.id === "search-input") {
        onSearchInput(event.target.value);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.target && event.target.id === "search-input") {
        if (event.key === "Enter") {
          event.preventDefault();
          clearTimeout(searchTimer);
          runSearch(event.target.value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.target.value = "";
          onSearchInput("");
        }
      }

      if (event.key === "Escape" && state.modalKey) {
        closeModal();
      }
    });

    document.addEventListener("change", (event) => {
      if (
        event.target.matches &&
        event.target.matches("[data-language-select]")
      ) {
        changeLanguage(event.target.value);
        return;
      }

      const sort = event.target.closest("[data-sort]");
      if (sort) {
        state.filters[sort.getAttribute("data-sort")].sort = sort.value;
        renderRoute();
        return;
      }

      const genre = event.target.closest("[data-genre]");
      if (genre) {
        state.filters[genre.getAttribute("data-genre")].genre = genre.value;
        renderRoute();
        return;
      }

      const rating = event.target.closest("[data-rating]");
      if (rating) {
        state.filters[rating.getAttribute("data-rating")].rating = rating.value;
        renderRoute();
      }
    });

    document.addEventListener("submit", (event) => {
      if (event.target.id === "manual-form") {
        event.preventDefault();
        addManualTitle(event.target);
        return;
      }

      if (event.target.id !== "token-form") return;
      event.preventDefault();

      const input = document.getElementById("token-input");
      saveToken(input ? input.value : "");
    });

    window.addEventListener("hashchange", () => {
      clearTimeout(searchTimer);
      state.route = parseRoute();
      state.animateNext = true;
      closeModal();
      render();
      window.scrollTo(0, 0);

      if (state.route.name === "add") enterAdd();
    });

    const themeButton = document.getElementById("theme-toggle");
    if (themeButton) {
      themeButton.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark", true);
      });
    }

    const tokenButton = document.getElementById("token-btn");
    if (tokenButton) {
      tokenButton.addEventListener("click", () => {
        state.showSetup = true;
        state.tokenError = "";
        render();
      });
    }

    bindScrollHeader();
    bindPointerEffects();
  }

  /* ------------------------------------------------------------
   * Boot
   * ---------------------------------------------------------- */

  function boot() {
    state.route = parseRoute();
    state.animateNext = true;
    document.documentElement.lang = state.language;
    applyTheme(state.theme, false);
    bindEvents();
    render();

    if (!state.token || state.showSetup) return;

    ensureGenres().then(() => {
      if (state.showSetup) return;

      state.animateNext = true;

      if (state.route.name === "add") {
        renderAddResults();
      } else {
        renderRoute();
      }
    });

    if (state.route.name === "add") enterAdd();
  }

  boot();
})();
