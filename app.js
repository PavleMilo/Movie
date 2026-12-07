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

  // TMDB caps discover pagination at 500 pages, so "browse all" stops there.
  const TMDB_PAGE_LIMIT = 500;

  const TOKEN_KEY = "movie.tmdbToken";
  const LIBRARY_KEY = "movie.library.v3";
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

  const UI = window.MOVIE_I18N || { en: {} };

  function uiLang() {
    const base = String((state && state.language) || "en").split("-")[0];
    return UI[base] ? base : "en";
  }

  function t(key, vars) {
    const dict = UI[uiLang()] || {};
    const english = UI.en || {};
    let value = dict[key] ?? english[key] ?? key;

    if (vars) {
      value = String(value).replace(/\{(\w+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match
      );
    }

    return value;
  }

  // Counted copy needs a singular form in languages that inflect it. Keys opt in
  // with a `<key>One` entry; languages without a plural distinction simply
  // reuse the base string.
  function tCount(key, n, vars) {
    const dict = UI[uiLang()] || {};
    const oneKey = key + "One";
    return t(Number(n) === 1 && dict[oneKey] ? oneKey : key, {
      ...(vars || {}),
      n,
    });
  }

  const LISTS = {
    liked: { icon: "heart" },
    watchlist: { icon: "bookmark" },
    favorite: { icon: "star" },
  };

  function listLabel(list) {
    return t({ liked: "like", watchlist: "watch", favorite: "fav" }[list]);
  }

  function listAction(list, on) {
    const base = { liked: "like", watchlist: "watch", favorite: "fav" }[list];
    return t(base + (on ? "Remove" : "Add"));
  }

  function listToast(list, on) {
    return (
      (on ? "added" : "removed") +
      { liked: "Liked", watchlist: "Watchlist", favorite: "Favorite" }[list]
    );
  }

  const PAGES = {
    liked: {
      title: "movies",
      eyebrow: "libraryEyebrow",
      subtitle: "librarySubtitle",
      icon: "heart",
      emptyTitle: "libraryEmptyTitle",
      emptyText: "libraryEmptyText",
    },
    watchlist: {
      title: "watchlist",
      eyebrow: "watchlistEyebrow",
      subtitle: "watchlistSubtitle",
      icon: "bookmark",
      emptyTitle: "watchlistEmptyTitle",
      emptyText: "watchlistEmptyText",
    },
    favorites: {
      title: "favorites",
      eyebrow: "favoritesEyebrow",
      subtitle: "favoritesSubtitle",
      icon: "star",
      emptyTitle: "favoritesEmptyTitle",
      emptyText: "favoritesEmptyText",
    },
  };

  const SORTS = {
    added: "sortAdded",
    title: "sortTitle",
    rating: "sortRating",
    year: "sortYear",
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
    compass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9 4.9-2.1Z"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>`,
    chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
    pencil: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
    arrowUpRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>`,
    arrowUp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>`,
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
      filters: { genre: "all", year: "all", rating: "all" },
      results: [],
      loading: false,
      error: "",
      page: 0,
      totalPages: 0,
      loadingMore: false,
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
      title: String(raw.title || raw.name || t("untitled")),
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

    // Start empty on purpose. Older demo lists are never imported, so a fresh
    // visit never arrives pre-filled with likes, watchlist items or favorites.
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
      title: (isMovie ? item.title : item.name) || t("untitled"),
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

  function filterByType(items, type) {
    if (type === "all") return items;
    return items.filter((item) => item.mediaType === type);
  }

  function searchGenreOptions() {
    const byId = new Map();
    ["movie", "tv"].forEach((type) => {
      Object.entries(state.genres[type] || {}).forEach(([id, label]) => {
        if (!byId.has(id)) byId.set(id, label);
      });
    });

    const genres = [...byId.entries()].sort((a, b) =>
      a[1].localeCompare(b[1], state.language)
    );

    return [
      { value: "all", label: t("allGenres") },
      ...genres.map(([id, label]) => ({ value: id, label })),
    ];
  }

  function searchYearOptions() {
    const newest = new Date().getFullYear() + 1;
    const options = [{ value: "all", label: t("anyYear") }];

    for (let year = newest; year >= 1888; year -= 1) {
      options.push({ value: String(year), label: String(year) });
    }

    return options;
  }

  function searchRatingOptions() {
    return [
      { value: "all", label: t("anyRating") },
      { value: "9", label: "9+" },
      { value: "8", label: "8+" },
      { value: "7", label: "7+" },
      { value: "6", label: "6+" },
      { value: "5", label: "5+" },
    ];
  }

  function searchFilterActive() {
    const filters = state.search.filters;
    return (
      filters.genre !== "all" ||
      filters.year !== "all" ||
      filters.rating !== "all"
    );
  }

  function applySearchFilters(items) {
    const filters = state.search.filters;
    if (!searchFilterActive()) return items;

    const genreId = filters.genre;
    const genreLabel =
      state.genres.movie[genreId] || state.genres.tv[genreId] || "";

    return items.filter((item) => {
      if (filters.genre !== "all") {
        const map =
          item.mediaType === "movie" ? state.genres.movie : state.genres.tv;
        const names = (item.genreIds || [])
          .map((id) => map[id])
          .filter(Boolean);

        if (!genreLabel || !names.includes(genreLabel)) return false;
      }

      if (
        filters.year !== "all" &&
        !String(item.releaseDate || "").startsWith(String(filters.year))
      ) {
        return false;
      }

      if (
        filters.rating !== "all" &&
        !(Number(item.voteAverage) >= Number(filters.rating))
      ) {
        return false;
      }

      return true;
    });
  }

  function discoverFilterParams(mediaType) {
    const filters = state.search.filters;
    const params = {};

    if (filters.genre !== "all") params.with_genres = filters.genre;

    if (filters.year !== "all") {
      params[
        mediaType === "movie" ? "primary_release_year" : "first_air_date_year"
      ] = filters.year;
    }

    if (filters.rating !== "all") {
      params["vote_average.gte"] = filters.rating;
      params["vote_count.gte"] = "20";
    }

    return params;
  }

  // Merge per-type result lists round-robin so each type keeps TMDB's relevance
  // order when the type filter is "All".
  function interleaveResults(groups) {
    const merged = [];
    const longest = Math.max(0, ...groups.map((group) => group.length));

    for (let index = 0; index < longest; index += 1) {
      groups.forEach((group) => {
        if (group[index]) merged.push(group[index]);
      });
    }

    return merged;
  }

  /* ------------------------------------------------------------
   * API
   * ---------------------------------------------------------- */

  function isV4Token(token) {
    return token.startsWith("eyJ");
  }

  async function api(path, params) {
    if (!state.token) {
      throw new ApiError(401, t("tmdbKeyFirst"));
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
      throw new ApiError(0, t("networkError"));
    }

    if (!response.ok) {
      let message = t("tmdbFailed", { status: response.status });

      if (response.status === 401) {
        message = t("tmdbRejected");
      } else if (response.status === 429) {
        message = t("tooMany");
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
      meta.setAttribute("content", theme === "dark" ? "#0E0E10" : "#FAFAFA");
    }

    const button = document.getElementById("theme-toggle");
    if (button) {
      button.innerHTML = theme === "dark" ? icons.sun : icons.moon;
      button.setAttribute(
        "aria-label",
        theme === "dark" ? t("switchToLight") : t("switchToDark")
      );
      button.title = theme === "dark" ? t("lightMode") : t("darkMode");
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
    const dropdown = document.querySelector('[data-dropdown="language"]');
    if (!dropdown) return;

    const menu = dropdown.querySelector(".dropdown-menu");
    if (menu && !menu.children.length) {
      menu.innerHTML = LANGUAGES.map(
        (language) => `
          <button
            type="button"
            class="dropdown-option"
            role="option"
            data-dropdown-option="${escapeHtml(language.code)}"
            aria-selected="false"
          >${escapeHtml(language.label)}</button>`
      ).join("");
    }

    const title = t("contentLanguage");
    dropdown.setAttribute("data-dropdown-title", title);
    if (menu) menu.setAttribute("aria-label", title);

    dropdown.dataset.value = state.language;
    dropdown.classList.toggle("is-loading", state.translating);
    dropdown.classList.toggle("is-disabled", state.translating);

    const trigger = dropdown.querySelector(".dropdown-trigger");
    if (trigger) {
      trigger.setAttribute("aria-busy", state.translating ? "true" : "false");
      trigger.title = `${title}: ${languageLabel(state.language)}`;
    }

    const current = dropdown.querySelector("[data-dropdown-label]");
    if (current) current.textContent = languageShort(state.language);

    syncDropdownAria(dropdown, languageShort(state.language));

    dropdown.querySelectorAll("[data-dropdown-option]").forEach((option) => {
      const on = option.getAttribute("data-dropdown-option") === state.language;
      option.classList.toggle("is-selected", on);
      option.setAttribute("aria-selected", String(on));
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
      toast(t("translatingTo", { language: languageLabel(code) }));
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
          ? t("translatedCount", {
              n: translated,
              language: languageLabel(code),
            })
          : `${t("contentLanguage")}: ${languageLabel(code)}`
      );
    }
  }

  function applyChromeTranslations() {
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = t(element.getAttribute("data-i18n"));
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((element) => {
      element.setAttribute(
        "aria-label",
        t(element.getAttribute("data-i18n-aria"))
      );
    });

    document.title = t("appTitle");

    const dropdown = document.querySelector('[data-dropdown="language"]');
    if (dropdown) {
      const title = t("contentLanguage");
      dropdown.setAttribute("data-dropdown-title", title);
      const menu = dropdown.querySelector(".dropdown-menu");
      if (menu) menu.setAttribute("aria-label", title);
    }
  }

  function renderChrome() {
    const setup = !state.token || state.showSetup;
    document.body.classList.toggle("is-setup", setup);
    document.documentElement.lang = state.language;
    applyChromeTranslations();
    applyTheme(state.theme, false);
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
      updateBackToTop();
      return;
    }

    if (state.route.name === "add") {
      app.innerHTML = addPageHtml();
      renderAddResults();
      playEntrance(app);
      updateBackToTop();
      return;
    }

    app.innerHTML = collectionHtml(state.route.name);
    playEntrance(app);
    updateBackToTop();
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
          <p class="eyebrow">${changing ? t("settings") : t("oneTimeSetup")}</p>
          <h1>${changing ? t("replaceKey") : t("welcome")}</h1>
          <p class="subtitle">
            ${t("setupIntro")}
          </p>

          <form id="token-form" class="token-form" novalidate>
            <input
              id="token-input"
              type="password"
              placeholder="${t("tokenPlaceholder")}"
              autocomplete="off"
              spellcheck="false"
              aria-label="${t("tmdbApiKey")}"
            />
            <button class="btn btn-primary" type="submit">${t(
              "saveContinue"
            )}</button>
          </form>

          <p id="token-error" class="form-error" role="alert">${escapeHtml(
            state.tokenError || ""
          )}</p>

          <p class="hint">
            ${t("setupHintCreate")}
            <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
              themoviedb.org/settings/api
            </a>.
            ${t("setupHintBoth")}
          </p>

          ${
            changing
              ? `<button class="link-btn setup-cancel" id="setup-cancel" type="button">${t(
                  "cancel"
                )}</button>`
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
            <p class="eyebrow">${t(page.eyebrow)}</p>
            <h1>${t(page.title)}</h1>
            <p class="subtitle">${t(page.subtitle)}</p>
          </div>
          <a class="btn btn-primary" href="#/add">
            ${icons.plus}<span>${t("addTitles")}</span>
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

        ${backToTopHtml()}
      </section>`;
  }

  function spotlightHtml(item) {
    const key = keyOf(item);
    const image =
      backdropSrc(item, "w1280") || posterSrc(item, "w780");
    const genres = genreNames(item).slice(0, 3);
    const meta = [
      item.mediaType === "movie" ? t("movie") : t("seriesOne"),
      yearOf(item),
      genres.join(", "),
      `★ ${ratingLabel(item)}`,
    ]
      .filter(Boolean)
      .join(", ");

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
            ${t("featured")}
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
              ${icons.play}<span>${t("viewDetails")}</span>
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
        <h2>${t("noMatches")}</h2>
        <p>
          ${t("collectionFiltered", { total })}
        </p>
        <button class="btn btn-ghost" type="button" data-clear-filters="${name}">
          ${icons.x}<span>${t("clearFilters")}</span>
        </button>
      </div>`;
  }

  /* ------------------------------------------------------------
   * Custom dropdowns
   * ---------------------------------------------------------- */

  function dropdownHtml({
    kind,
    name = "",
    field = "",
    value = "",
    options = [],
    label = "",
    compact = false,
    icon = "",
    className = "",
  }) {
    const selected =
      options.find((option) => option.value === value) || options[0];
    const current =
      compact && kind === "language"
        ? languageShort(value || (selected && selected.value) || "en")
        : selected
        ? selected.label
        : "";

    const attrs = [
      `data-dropdown="${kind}"`,
      name ? `data-dropdown-name="${escapeHtml(name)}"` : "",
      field ? `data-dropdown-field="${escapeHtml(field)}"` : "",
      label ? `data-dropdown-title="${escapeHtml(label)}"` : "",
      compact ? "data-dropdown-compact" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const labelAttr = label ? `aria-label="${escapeHtml(label)}"` : "";
    const triggerLabel =
      label && current
        ? `aria-label="${escapeHtml(`${label}: ${current}`)}"`
        : labelAttr;

    return `
      <div class="dropdown ${className}" ${attrs} data-value="${escapeHtml(
      value || ""
    )}">
        <button
          type="button"
          class="dropdown-trigger"
          aria-haspopup="listbox"
          aria-expanded="false"
          ${triggerLabel}
        >
          ${icon ? `<span class="dropdown-icon">${icon}</span>` : ""}
          <span class="dropdown-label" data-dropdown-label>${escapeHtml(
            current
          )}</span>
          ${icons.chevron}
        </button>
        <div class="dropdown-menu" role="listbox" ${labelAttr} hidden>
          ${options
            .map(
              (option) => `
            <button
              type="button"
              class="dropdown-option ${
                option.value === value ? "is-selected" : ""
              }"
              role="option"
              data-dropdown-option="${escapeHtml(option.value)}"
              aria-selected="${option.value === value}"
            >${escapeHtml(option.label)}</button>`
            )
            .join("")}
        </div>
      </div>`;
  }

  // Keep the trigger's accessible name in step with the visible value, so the
  // two never disagree (a common screen-reader mismatch).
  function syncDropdownAria(dropdown, current) {
    const trigger = dropdown.querySelector(".dropdown-trigger");
    if (!trigger) return;

    const base = dropdown.dataset.dropdownTitle;
    if (!base) return;

    trigger.setAttribute(
      "aria-label",
      current ? `${base}: ${current}` : base
    );
  }

  function setDropdownOptions(dropdown, options, value) {
    if (!dropdown) return;

    const menu = dropdown.querySelector(".dropdown-menu");
    if (menu) {
      menu.innerHTML = options
        .map(
          (option) => `
          <button
            type="button"
            class="dropdown-option ${
              option.value === value ? "is-selected" : ""
            }"
            role="option"
            data-dropdown-option="${escapeHtml(option.value)}"
            aria-selected="${option.value === value}"
          >${escapeHtml(option.label)}</button>`
        )
        .join("");
    }

    const chosen =
      options.find((option) => option.value === value) || options[0];
    const label = dropdown.querySelector("[data-dropdown-label]");
    if (label) label.textContent = chosen ? chosen.label : "";
    dropdown.dataset.value = value || "";
    syncDropdownAria(dropdown, chosen ? chosen.label : "");
  }

  function manualGenreOptions() {
    const map = state.genres[state.manual.type] || {};
    const labels = [...new Set(Object.values(map))].sort((a, b) =>
      a.localeCompare(b, state.language)
    );

    return [
      { value: "", label: t("chooseGenre") },
      ...labels.map((label) => ({ value: label, label })),
    ];
  }

  function refreshManualGenres() {
    const dropdown = document.querySelector('[data-dropdown="genre-pick"]');
    if (dropdown) setDropdownOptions(dropdown, manualGenreOptions(), "");
  }

  function refreshSearchGenreOptions() {
    const dropdown = document.querySelector(
      '[data-dropdown="search-filter"][data-dropdown-field="genre"]'
    );
    if (dropdown) {
      setDropdownOptions(
        dropdown,
        searchGenreOptions(),
        state.search.filters.genre
      );
    }
  }

  function closeDropdowns(except) {
    document.querySelectorAll("[data-dropdown].is-open").forEach((dropdown) => {
      if (dropdown === except) return;

      dropdown.classList.remove("is-open");

      const trigger = dropdown.querySelector(".dropdown-trigger");
      if (trigger) trigger.setAttribute("aria-expanded", "false");

      const menu = dropdown.querySelector(".dropdown-menu");
      if (menu) menu.hidden = true;
    });
  }

  function chooseDropdown(dropdown, value) {
    if (!dropdown) return;

    const kind = dropdown.dataset.dropdown;
    dropdown.dataset.value = value;

    const options = [
      ...dropdown.querySelectorAll("[data-dropdown-option]"),
    ];
    const chosen = options.find(
      (option) => option.getAttribute("data-dropdown-option") === value
    );

    options.forEach((option) => {
      const on = option === chosen;
      option.classList.toggle("is-selected", on);
      option.setAttribute("aria-selected", String(on));
    });

    const labelText =
      kind === "language"
        ? languageShort(value)
        : chosen
        ? chosen.textContent
        : "";

    const label = dropdown.querySelector("[data-dropdown-label]");
    if (label) label.textContent = labelText;

    syncDropdownAria(dropdown, labelText);

    closeDropdowns();

    if (kind === "language") {
      changeLanguage(value);
      return;
    }

    if (kind === "filter") {
      const name = dropdown.dataset.dropdownName;
      const field = dropdown.dataset.dropdownField;
      if (state.filters[name] && field) {
        state.filters[name][field] = value;
        renderRoute();
      }
      return;
    }

    if (kind === "search-filter") {
      const field = dropdown.dataset.dropdownField;
      if (field && state.search.filters) {
        state.search.filters[field] = value;
        onSearchFiltersChange();
      }
    }
  }

  function toolbarHtml(name, shown, total) {
    const filter = state.filters[name];

    const typeButtons = [
      ["all", t("all")],
      ["movie", t("movies")],
      ["tv", t("series")],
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

    const sortOptions = Object.entries(SORTS).map(([value, key]) => ({
      value,
      label: t(key),
    }));

    const genres = collectionGenres(name);

    const genreOptions = [
      { value: "all", label: t("allGenres") },
      ...genres.map((label) => ({ value: label, label })),
    ];

    const ratingOptions = [
      { value: "all", label: t("anyRating") },
      { value: "7", label: "7+" },
      { value: "8", label: "8+" },
      { value: "9", label: "9+" },
    ];

    return `
      <div class="toolbar glass">
        <div class="segmented" role="group" aria-label="${t("filterType")}">
          ${typeButtons}
        </div>

        ${dropdownHtml({
          kind: "filter",
          name,
          field: "genre",
          value: filter.genre,
          options: genreOptions,
          label: t("filterGenre"),
          className: "toolbar-select",
        })}

        ${dropdownHtml({
          kind: "filter",
          name,
          field: "rating",
          value: filter.rating,
          options: ratingOptions,
          label: t("filterRating"),
          className: "toolbar-select",
        })}

        ${dropdownHtml({
          kind: "filter",
          name,
          field: "sort",
          value: filter.sort,
          options: sortOptions,
          label: t("sortTitles"),
          className: "toolbar-select",
        })}

        <span class="toolbar-count">
          ${t("shownOf", { shown, total })}
        </span>
      </div>`;
  }

  function emptyHtml(name) {
    const page = PAGES[name];

    return `
      <div class="empty">
        <div class="empty-icon">${icons[page.icon]}</div>
        <h2>${t(page.emptyTitle)}</h2>
        <p>${t(page.emptyText)}</p>
        <a class="btn btn-primary" href="#/add">
          ${icons.plus}<span>${t("findTitles")}</span>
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
    const meta = [yearOf(item), genres.join(", ")]
      .filter(Boolean)
      .join(", ");

    const posterMarkup = poster
      ? `<img src="${escapeHtml(poster)}" alt="" loading="lazy" decoding="async" />`
      : `<div class="poster-fallback">${icons.film}<span>${t(
          "noPoster"
        )}</span></div>`;

    const typeName =
      item.mediaType === "movie" ? t("movie") : t("seriesOne");

    return `
      <article class="card" style="--i:${Math.min(index || 0, 16)}">
        <button
          class="poster-btn"
          type="button"
          data-open="${escapeHtml(key)}"
          aria-label="${escapeHtml(
            t("openTitle", {
              title: item.title,
              rating: ratingLabel(item),
              type: typeName,
            })
          )}"
        >
          <div class="poster">
            ${posterMarkup}
            <span class="badge badge-rating">
              ${icons.star}<span>${ratingLabel(item)}</span>
            </span>
            <span class="badge badge-kind">
              ${typeName}
            </span>
          </div>
        </button>

        <div class="card-body">
          <h2 class="card-title">
            <button type="button" data-open="${escapeHtml(key)}" title="${escapeHtml(
              item.title
            )}">
              ${escapeHtml(item.title)}
            </button>
          </h2>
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
    const action = listAction(list, on);

    return `
      <button
        class="pill ${on ? "is-on" : ""}"
        type="button"
        data-toggle="${list}"
        data-key="${escapeHtml(keyOf(item))}"
        aria-pressed="${on}"
        aria-label="${escapeHtml(`${action}: ${item.title}`)}"
        title="${escapeHtml(action)}"
      >
        ${icons[meta.icon]}<span>${listLabel(list)}</span>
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
      const action = listAction(list, on);

      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute(
        "aria-label",
        `${action}: ${item.title}`
      );
      button.title = action;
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
        <strong>${t("somethingWrong")}</strong>
        <p>${escapeHtml(message)}</p>
        <button class="btn btn-ghost" type="button" data-retry>
          ${icons.search}<span>${t("tryAgain")}</span>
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
      ["search", t("searchTmdb"), icons.search],
      ["library", t("myLibrary"), icons.film],
      ["manual", t("addManually"), icons.plus],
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
      ["all", t("all")],
      ["movie", t("movies")],
      ["tv", t("series")],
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
      ["movie", t("movie")],
      ["tv", t("seriesOne")],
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
      { value: "watchlist", label: t("watchlist") },
      { value: "liked", label: t("moviesILike") },
      { value: "favorite", label: t("favorites") },
    ];

    return `
      <section class="page">
        <header class="page-head">
          <div>
            <p class="eyebrow">${t("discover")}</p>
            <h1>${t("addTitles")}</h1>
            <p class="subtitle">
              ${t("addPageSubtitle")}
            </p>
          </div>
        </header>

        <div class="add-panel glass">
          <div class="segmented" role="tablist" aria-label="${t("source")}">
            ${sourceTabs}
          </div>

          <div id="search-area" ${search.source === "search" ? "" : "hidden"}>
            <div class="search-box">
              ${icons.search}
              <input
                id="search-input"
                type="search"
                placeholder="${t("searchPlaceholder")}"
                value="${escapeHtml(search.query)}"
                autocomplete="off"
                spellcheck="false"
                aria-label="${t("searchTmdb")}"
              />
              <button
                id="search-clear"
                class="search-clear"
                type="button"
                aria-label="${t("clearSearch")}"
                ${search.query ? "" : "hidden"}
              >${icons.x}</button>
            </div>
          </div>

          <div class="search-tools" ${manual ? "hidden" : ""}>
            <div class="segmented" id="search-type" role="group" aria-label="${t(
              "filterType"
            )}">
              ${typeButtons}
            </div>
            <button
              id="browse-all"
              class="btn btn-ghost browse-btn"
              type="button"
              data-browse
              aria-pressed="${search.mode === "browse"}"
              title="${
                search.mode === "browse"
                  ? t("backToTrendingTitle")
                  : t("browseFullTitle")
              }"
              ${search.source === "search" ? "" : "hidden"}
            >
              ${icons.compass}<span>${
                search.mode === "browse"
                  ? t("trendingInstead")
                  : t("browseAll")
              }</span>
            </button>
          </div>

          <div
            class="search-filters"
            role="group"
            aria-label="${t("searchFilters")}"
            ${search.source === "search" ? "" : "hidden"}
          >
            ${dropdownHtml({
              kind: "search-filter",
              field: "genre",
              value: search.filters.genre,
              options: searchGenreOptions(),
              label: t("filterGenre"),
              className: "toolbar-select",
            })}
            ${dropdownHtml({
              kind: "search-filter",
              field: "year",
              value: search.filters.year,
              options: searchYearOptions(),
              label: t("filterYear"),
              className: "toolbar-select",
            })}
            ${dropdownHtml({
              kind: "search-filter",
              field: "rating",
              value: search.filters.rating,
              options: searchRatingOptions(),
              label: t("filterRating"),
              className: "toolbar-select",
            })}
          </div>
        </div>

        <form id="manual-form" class="manual-form glass" ${manual ? "" : "hidden"} novalidate>
          <div class="manual-head">
            <div>
              <p class="eyebrow">${t("customEntry")}</p>
              <h2>${t("addTitleYourself")}</h2>
              <p class="manual-intro">
                ${t("manualIntro")}
              </p>
            </div>
            <div class="segmented" role="group" aria-label="${t("type")}">
              ${manualTypeButtons}
            </div>
          </div>

          <div class="manual-grid">
            <label class="field field-wide">
              <span>${t("fieldTitle")} <em>${t("required")}</em></span>
              <input
                id="manual-title"
                name="title"
                type="text"
                maxlength="160"
                placeholder="${t("fieldTitle")}…"
                autocomplete="off"
              />
            </label>

            <label class="field">
              <span>${t("year")}</span>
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
              <span>${t("rating")}</span>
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

            <div class="field genre-field" data-genre-field>
              <span>${t("genres")} <em>${t("optional")}</em></span>
              <div class="genre-control">
                <div class="genre-picker">
                  ${dropdownHtml({
                    kind: "genre-pick",
                    value: "",
                    options: manualGenreOptions(),
                    label: t("genreLabel"),
                    className: "genre-dropdown",
                  })}
                </div>
                <input
                  id="manual-genres"
                  name="genres"
                  class="genre-custom"
                  type="text"
                  maxlength="120"
                  placeholder="${t("genresPlaceholder")}"
                  autocomplete="off"
                  aria-label="${t("genresAria")}"
                />
                <button
                  type="button"
                  class="genre-mode"
                  data-genre-mode
                  aria-label="${t("typeCustomGenre")}"
                  title="${t("typeCustomGenre")}"
                >${icons.pencil}</button>
              </div>
            </div>

            <div class="field">
              <span>${t("addTo")}</span>
              ${dropdownHtml({
                kind: "list",
                value: "watchlist",
                options: listOptions,
                label: t("addTo"),
                className: "manual-select",
              })}
            </div>

            <label class="field field-wide">
              <span>${t("posterUrl")} <em>${t("optional")}</em></span>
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
              <span>${t("overview")} <em>${t("optional")}</em></span>
              <textarea
                id="manual-overview"
                name="overview"
                maxlength="600"
                rows="3"
                placeholder="${t("overviewPlaceholder")}"
              ></textarea>
            </label>
          </div>

          <p id="manual-error" class="form-error" role="alert"></p>

          <div class="manual-actions">
            <button class="btn btn-primary" type="submit">
              ${icons.plus}<span>${t("addToLibrary")}</span>
            </button>
            <span class="muted">${t("storedBrowser")}</span>
          </div>
        </form>

        <div class="results-head" id="add-results-head" ${manual ? "hidden" : ""}>
          <h2 id="add-heading">${t("trendingThisWeek")}</h2>
          <span id="add-status" class="muted"></span>
        </div>

        <div id="add-results" class="grid" aria-live="polite" ${
          manual ? "hidden" : ""
        }></div>

        ${backToTopHtml()}
      </section>`;
  }

  function backToTopHtml() {
    return `
      <button
        id="back-to-top"
        class="back-to-top"
        type="button"
        data-back-to-top
        tabindex="-1"
        aria-hidden="true"
      >
        ${icons.arrowUp}<span>${t("backToTop")}</span>
      </button>`;
  }

  function renderAddResults() {
    if (state.search.source === "manual") return;

    const container = document.getElementById("add-results");
    if (!container) return;

    const heading = document.getElementById("add-heading");
    const status = document.getElementById("add-status");
    const search = state.search;

    syncBrowseButton();

    if (search.source === "library") {
      const all = state.library
        .slice()
        .sort((a, b) => mostRecent(b) - mostRecent(a));
      const items = filterByType(all, search.type);

      if (heading) heading.textContent = t("yourLibrary");
      if (status) {
        status.textContent = all.length
          ? t("shownOf", { shown: items.length, total: all.length })
          : "";
      }

      if (!all.length) {
        container.innerHTML = `
          <div class="empty grid-empty">
            <div class="empty-icon">${icons.film}</div>
            <h2>${t("libraryEmptyHeading")}</h2>
            <p>${t("libraryEmptyHelp")}</p>
            <button class="btn btn-primary" type="button" data-source="search">
              ${icons.search}<span>${t("searchTmdb")}</span>
            </button>
          </div>`;
        return;
      }

      if (!items.length) {
        container.innerHTML = `
          <div class="empty grid-empty">
            <h2>${t("noTypeInLibrary")}</h2>
            <p>${t("tryAllLibrary")}</p>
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
          search.mode === "search"
            ? t("searching")
            : search.mode === "browse"
            ? browseHeading(search.type)
            : t("trendingThisWeek");
      }
      if (status) status.textContent = "";
      container.innerHTML = skeletonHtml(10);
      return;
    }

    if (search.error) {
      if (heading) heading.textContent = t("somethingWrong");
      if (status) status.textContent = "";
      container.innerHTML = noticeHtml(search.error);
      return;
    }

    const base =
      search.mode === "trending" ? state.trending.results : search.results;
    const items = applySearchFilters(filterByType(base, search.type));
    const query = search.query.trim();
    const browsing = search.mode === "browse";
    const paged = search.mode === "search" || browsing;

    if (heading) {
      heading.textContent = browsing
        ? browseHeading(search.type)
        : search.mode === "trending"
        ? t("trendingThisWeek")
        : query
        ? t("resultsFor", { query })
        : t("results");
    }

    if (status) {
      if (browsing) {
        status.textContent = search.page
          ? t("pageOf", { page: search.page, total: search.totalPages })
          : "";
      } else if (search.mode === "trending") {
        status.textContent = tCount("titleCount", items.length);
      } else {
        status.textContent =
          paged && search.page
            ? tCount("resultCountPage", items.length, { page: search.page })
            : tCount("resultCount", items.length);
      }
    }

    if (!base.length) {
      const filtered = searchFilterActive();
      container.innerHTML = `
        <div class="empty grid-empty">
          <div class="empty-icon">${icons.search}</div>
          <h2>${
            filtered
              ? t("noFilterMatches")
              : browsing
              ? t("nothingToBrowse")
              : t("noResults")
          }</h2>
          <p>${
            filtered
              ? t("clearFiltersHelp")
              : browsing
              ? t("browseEmptyHelp")
              : query
              ? t("nothingMatched", { query: escapeHtml(query) })
              : t("noResults")
          }</p>
          ${
            filtered
              ? `<button class="btn btn-ghost" type="button" data-clear-search-filters>
                  ${icons.x}<span>${t("clearFilters")}</span>
                </button>`
              : ""
          }
        </div>`;
      return;
    }

    if (!items.length) {
      const pagedSearch = search.mode === "search";
      const filtered = searchFilterActive();
      container.innerHTML =
        `
        <div class="empty grid-empty">
          <h2>${
            filtered
              ? t("noFilterMatches")
              : pagedSearch
              ? t("noTypeOnPage")
              : t("noTypeFound")
          }</h2>
          <p>${
            filtered
              ? t("clearFiltersHelp")
              : pagedSearch
              ? t("narrowPageHelp")
              : t("narrowHelp")
          }</p>
          ${
            filtered
              ? `<button class="btn btn-ghost" type="button" data-clear-search-filters>
                  ${icons.x}<span>${t("clearFilters")}</span>
                </button>`
              : ""
          }
        </div>` + (pagedSearch ? loadMoreHtml() : "");
      return;
    }

    container.innerHTML =
      items.map((item, index) => cardHtml(item, index)).join("") +
      loadMoreHtml();
  }

  function browseHeading(type) {
    if (type === "movie") return t("browseMoviesTitle");
    if (type === "tv") return t("browseSeriesTitle");
    return t("browseAllTitle");
  }

  function syncBrowseButton() {
    const button = document.getElementById("browse-all");
    if (!button) return;

    const browsing = state.search.mode === "browse";
    button.classList.toggle("is-active", browsing);
    button.setAttribute("aria-pressed", String(browsing));
    button.title = browsing
      ? t("backToTrendingTitle")
      : t("browseFullTitle");

    const label = button.querySelector("span");
    if (label) {
      label.textContent = browsing ? t("trendingInstead") : t("browseAll");
    }
  }

  function loadMoreHtml() {
    const search = state.search;
    const paged = search.mode === "browse" || search.mode === "search";

    if (!paged || !search.results.length || !search.totalPages) return "";

    if (search.page >= search.totalPages) {
      return `
        <p class="results-end grid-empty">${
          search.mode === "browse" ? t("endBrowse") : t("endSearch")
        }</p>`;
    }

    return `
      <div class="results-more grid-empty">
        <button class="btn btn-ghost" type="button" data-load-more ${
          search.loadingMore ? "disabled" : ""
        }>
          <span>${search.loadingMore ? t("loading") : t("loadMore")}</span>
        </button>
        <span class="muted">${t("pageOf", {
          page: search.page,
          total: search.totalPages,
        })}</span>
      </div>`;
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
      if (errorElement) errorElement.textContent = t("giveName");
      if (titleInput) titleInput.focus();
      return;
    }

    const posterInput = document.getElementById("manual-poster");
    const posterRaw = posterInput ? posterInput.value.trim() : "";
    const poster = sanitizeHttpUrl(posterRaw);

    if (posterRaw && !poster) {
      if (errorElement) {
        errorElement.textContent = t("posterHttp");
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

    const genreField = document.querySelector("[data-genre-field]");
    const typing = genreField
      ? genreField.classList.contains("is-typing")
      : true;
    let customGenres = [];

    if (typing) {
      const genresInput = document.getElementById("manual-genres");
      customGenres = [
        ...new Set(
          String(genresInput ? genresInput.value : "")
            .split(/[,;]/)
            .map((genre) => genre.trim())
            .filter(Boolean)
        ),
      ].slice(0, 8);
    } else {
      const picker = document.querySelector('[data-dropdown="genre-pick"]');
      if (picker && picker.dataset.value) {
        customGenres = [picker.dataset.value];
      }
    }

    const listDropdown = document.querySelector('[data-dropdown="list"]');
    const listValue = listDropdown ? listDropdown.dataset.value : "";
    const list = LISTS[listValue] ? listValue : "watchlist";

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

    toast(
      t("addedTitleToList", {
        title,
        list: t(
          { liked: "like", watchlist: "watchlist", favorite: "favorites" }[list]
        ),
      })
    );
    goToCollection(list);
  }

  function enterAdd() {
    ensureGenres().then(() => {
      if (state.showSetup) return;
      refreshSearchGenreOptions();
      if (state.search.source === "manual") {
        renderRoute();
      } else {
        renderAddResults();
      }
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
    state.search.page = 0;
    state.search.totalPages = 0;
    state.search.loadingMore = false;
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

  function onSearchFiltersChange() {
    const search = state.search;

    if (search.mode === "browse") {
      loadBrowse(true);
      return;
    }

    if (search.mode === "search" && search.query.trim()) {
      runSearch(search.query);
      return;
    }

    renderAddResults();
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

  async function runSearch(query, options) {
    const more = Boolean(options && options.more);

    if (more && (state.search.loading || state.search.loadingMore)) return;

    const trimmed = more
      ? state.search.query.trim()
      : (query || state.search.query).trim();

    if (!trimmed) {
      onSearchInput("");
      return;
    }

    const page = more ? state.search.page + 1 : 1;
    if (more && page > state.search.totalPages) return;

    const sequence = more ? searchSeq : ++searchSeq;
    state.search.query = trimmed;
    state.search.mode = "search";
    state.search.error = "";

    if (more) {
      state.search.loadingMore = true;
    } else {
      state.search.loading = true;
      state.search.page = 0;
      state.search.totalPages = 0;
      state.search.results = [];
    }

    renderAddResults();

    try {
      const type = state.search.type;
      const year = state.search.filters.year;
      const requests = [];

      // Search each media type directly so the release-year filter can be sent
      // to TMDB (the /search/multi endpoint has no year parameter).
      if (type !== "tv") {
        const params = {
          query: trimmed,
          include_adult: "false",
          page,
        };
        if (year !== "all") params.year = year;
        requests.push({
          mediaType: "movie",
          request: api("/search/movie", params),
        });
      }

      if (type !== "movie") {
        const params = {
          query: trimmed,
          include_adult: "false",
          page,
        };
        if (year !== "all") params.first_air_date_year = year;
        requests.push({
          mediaType: "tv",
          request: api("/search/tv", params),
        });
      }

      const pages = await Promise.all(requests.map((entry) => entry.request));
      if (sequence !== searchSeq) return;

      const groups = pages.map((data, index) =>
        (data.results || [])
          .map((item) =>
            normalize({
              ...item,
              mediaType: requests[index].mediaType,
            })
          )
          .filter((item) => item.id)
      );
      const fresh = interleaveResults(groups);
      const seen = new Set(state.search.results.map(keyOf));
      state.search.results = more
        ? state.search.results.concat(
            fresh.filter((item) => !seen.has(keyOf(item)))
          )
        : fresh;
      state.search.page = page;
      state.search.totalPages = Math.max(
        1,
        Math.min(
          TMDB_PAGE_LIMIT,
          ...pages.map((data) => Number(data.total_pages) || 1)
        )
      );
    } catch (error) {
      if (sequence !== searchSeq) return;
      if (!handleAuthError(error)) state.search.error = error.message;
    } finally {
      if (sequence === searchSeq) {
        state.search.loading = false;
        state.search.loadingMore = false;
        renderAddResults();
      }
    }
  }

  // "Browse all" pages through TMDB's discover feed. With the type filter on
  // "All", fetch movies and series for the same page and merge them.
  async function loadBrowse(reset) {
    const more = !reset;

    if (more && (state.search.loading || state.search.loadingMore)) return;

    const page = more ? state.search.page + 1 : 1;
    if (more && page > state.search.totalPages) return;

    const sequence = reset ? ++searchSeq : searchSeq;
    const type = state.search.type;

    state.search.source = "search";
    state.search.mode = "browse";
    state.search.query = "";
    state.search.error = "";

    if (more) {
      state.search.loadingMore = true;
    } else {
      state.search.loading = true;
      state.search.page = 0;
      state.search.totalPages = 0;
      state.search.results = [];
    }

    renderAddResults();

    try {
      const requests = [];

      if (type !== "tv") {
        requests.push({
          mediaType: "movie",
          request: api("/discover/movie", {
            sort_by: "popularity.desc",
            include_adult: "false",
            page,
            ...discoverFilterParams("movie"),
          }),
        });
      }

      if (type !== "movie") {
        requests.push({
          mediaType: "tv",
          request: api("/discover/tv", {
            sort_by: "popularity.desc",
            include_adult: "false",
            page,
            ...discoverFilterParams("tv"),
          }),
        });
      }

      const pages = await Promise.all(requests.map((entry) => entry.request));
      if (sequence !== searchSeq) return;

      const fresh = pages.flatMap((data, index) =>
        (data.results || []).map((item) =>
          normalize({ ...item, mediaType: requests[index].mediaType })
        )
      );
      const seen = new Set(state.search.results.map(keyOf));

      if (more) {
        state.search.results = state.search.results.concat(
          fresh.filter((item) => !seen.has(keyOf(item)))
        );
      } else {
        state.search.results = fresh;
      }

      state.search.page = page;
      state.search.totalPages = Math.max(
        1,
        Math.min(
          TMDB_PAGE_LIMIT,
          ...pages.map((data) => Number(data.total_pages) || 1)
        )
      );
    } catch (error) {
      if (sequence !== searchSeq) return;
      if (!handleAuthError(error)) state.search.error = error.message;
    } finally {
      if (sequence === searchSeq) {
        state.search.loading = false;
        state.search.loadingMore = false;
        renderAddResults();
      }
    }
  }

  /* ------------------------------------------------------------
   * Library mutations
   * ---------------------------------------------------------- */

  function toggleList(key, list, sourceCard) {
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
      toast(t("removedFromLibrary"));
    } else {
      toast(t(listToast(list, nowOn)));
    }

    if (state.route.name === "add") {
      if (state.search.source === "library" && !stillSaved) {
        renderAddResults();
      }
    } else if (!item[flagFor(state.route.name)]) {
      renderRoute();
    }

    syncPills(key, media);

    if (nowOn) playSaveTransition(sourceCard, list);
  }

  // A small, quiet "saved" beat when a title is added from a card. It is only
  // a preview effect; the library state has already been written above.
  function playSaveTransition(card, list) {
    const navName = list === "favorite" ? "favorites" : list;

    document.querySelectorAll(`[data-nav="${navName}"]`).forEach((element) => {
      element.classList.remove("is-receiving");
      void element.offsetWidth;
      element.classList.add("is-receiving");
      setTimeout(() => element.classList.remove("is-receiving"), 950);
    });

    if (!card || !card.isConnected) return;

    const poster = card.querySelector(".poster");
    if (!poster) return;

    const messages = {
      liked: t("savedLiked"),
      watchlist: t("savedWatchlist"),
      favorite: t("savedFavorite"),
    };

    const layer = document.createElement("span");
    layer.className = "save-layer";
    layer.innerHTML = `<span class="save-layer-inner">${icons.check}<span>${
      messages[list] || t("saved")
    }</span></span>`;

    poster.appendChild(layer);
    card.classList.add("is-saving");

    setTimeout(() => {
      layer.classList.add("is-out");
      card.classList.remove("is-saving");
      setTimeout(() => layer.remove(), 320);
    }, 760);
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
        ? t("votes", { n: formatNumber(item.voteCount) })
        : t("noVotes");

    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="modal-hero ${backdrop ? "" : "no-image"}">
            ${
              backdrop
                ? `<div class="modal-hero-media"><img src="${escapeHtml(
                    backdrop
                  )}" alt="" /></div>`
                : ""
            }
            <button class="icon-btn modal-close" type="button" data-close aria-label="${t(
              "close"
            )}">
              ${icons.x}
            </button>
            <div class="modal-hero-text">
              <h2 id="modal-title">${escapeHtml(item.title)}</h2>
              <p>
                ${
                  item.mediaType === "movie" ? t("movie") : t("seriesOne")
                }, ${yearOf(item)}, ★ ${ratingLabel(item)}, ${votes}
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
                ${escapeHtml(item.overview || t("noOverview"))}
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
                    ? `<p class="modal-source">${t("customStored")}</p>`
                    : `<a
                        class="btn btn-ghost"
                        href="https://www.themoviedb.org/${item.mediaType}/${item.id}"
                        target="_blank"
                        rel="noreferrer"
                      >${t("viewOnTmdb")} ${icons.arrowUpRight}</a>`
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
      if (errorElement) errorElement.textContent = t("pasteKeyFirst");
      return;
    }

    const previousToken = state.token;
    const button = document.querySelector('#token-form button[type="submit"]');

    state.token = trimmed;
    state.tokenError = "";

    if (button) {
      button.disabled = true;
      button.textContent = t("checking");
    }

    try {
      await api("/configuration");
    } catch (error) {
      state.token = previousToken;
      state.tokenError = error.message;

      if (errorElement) errorElement.textContent = error.message;
      if (button) {
        button.disabled = false;
        button.textContent = t("saveContinue");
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

    toast(t("tmdbConnected"));
  }

  /* ------------------------------------------------------------
   * Events
   * ---------------------------------------------------------- */

  const BACK_TO_TOP_AT = 480;

  function updateBackToTop() {
    const button = document.getElementById("back-to-top");
    if (!button) return;

    const show = window.scrollY > BACK_TO_TOP_AT;
    button.classList.toggle("is-visible", show);
    button.tabIndex = show ? 0 : -1;

    if (show) {
      button.removeAttribute("aria-hidden");
    } else {
      button.setAttribute("aria-hidden", "true");
    }
  }

  function bindScrollHeader() {
    const header = document.querySelector(".site-header");
    if (!header) return;

    const update = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
      updateBackToTop();
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
  }

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const target = event.target;

      if (target.closest("[data-back-to-top]")) {
        const reduce = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        return;
      }

      const dropdownTrigger = target.closest(".dropdown-trigger");
      if (dropdownTrigger) {
        const dropdown = dropdownTrigger.closest("[data-dropdown]");
        if (dropdown && !dropdown.classList.contains("is-disabled")) {
          event.preventDefault();
          const open = dropdown.classList.contains("is-open");
          closeDropdowns();
          if (!open) {
            dropdown.classList.add("is-open");
            dropdownTrigger.setAttribute("aria-expanded", "true");
            const menu = dropdown.querySelector(".dropdown-menu");
            if (menu) menu.hidden = false;
          }
        }
        return;
      }

      const dropdownOption = target.closest("[data-dropdown-option]");
      if (dropdownOption) {
        event.preventDefault();
        chooseDropdown(
          dropdownOption.closest("[data-dropdown]"),
          dropdownOption.getAttribute("data-dropdown-option")
        );
        return;
      }

      if (!target.closest("[data-dropdown]")) closeDropdowns();

      const genreMode = target.closest("[data-genre-mode]");
      if (genreMode) {
        const field = genreMode.closest("[data-genre-field]");
        const typing = field.classList.toggle("is-typing");
        genreMode.innerHTML = typing ? icons.list : icons.pencil;
        genreMode.setAttribute(
          "aria-label",
          typing ? t("chooseGenreList") : t("typeCustomGenre")
        );
        genreMode.title = genreMode.getAttribute("aria-label");

        if (typing) {
          const picker = field.querySelector('[data-dropdown="genre-pick"]');
          const input = field.querySelector("#manual-genres");
          if (picker && input && picker.dataset.value && !input.value) {
            input.value = picker.dataset.value;
          }
          if (input) input.focus();
        }
        return;
      }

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
        refreshManualGenres();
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

        if (
          state.search.mode === "browse" &&
          state.search.source === "search"
        ) {
          loadBrowse(true);
        } else if (
          state.search.mode === "search" &&
          state.search.source === "search" &&
          state.search.query.trim()
        ) {
          runSearch(state.search.query);
        } else {
          renderAddResults();
        }
        return;
      }

      const clearSearchFilters = target.closest("[data-clear-search-filters]");
      if (clearSearchFilters) {
        state.search.filters = { genre: "all", year: "all", rating: "all" };
        renderRoute();
        onSearchFiltersChange();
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
          toggle.getAttribute("data-toggle"),
          toggle.closest(".card")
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
        if (state.search.mode === "browse") {
          loadBrowse(true);
        } else if (state.search.query.trim()) {
          runSearch(state.search.query);
        } else {
          loadTrending(true);
        }
        return;
      }

      const loadMore = target.closest("[data-load-more]");
      if (loadMore) {
        if (state.search.mode === "browse") {
          loadBrowse(false);
        } else if (state.search.mode === "search") {
          runSearch(state.search.query, { more: true });
        }
        return;
      }

      const browse = target.closest("[data-browse]");
      if (browse) {
        if (state.search.mode === "browse") {
          loadTrending(true);
        } else {
          const input = document.getElementById("search-input");
          if (input) input.value = "";
          const clear = document.getElementById("search-clear");
          if (clear) clear.hidden = true;
          loadBrowse(true);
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

      if (event.key === "Escape") {
        closeDropdowns();
      }

      if (event.key === "Escape" && state.modalKey) {
        closeModal();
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
